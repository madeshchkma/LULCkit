"""Offline smoke tests validating QGIS & RustGIS plugins, CLI parity, and build scripts."""

from __future__ import annotations

import configparser
import importlib.util
import json
import sys
import types
import zipfile
from pathlib import Path
from typing import Any

import pytest
import typer.main

from lulckit.cartography import ARROW_STYLES, COMPOSITES, PAGE_SIZES, PALETTES, SCALEBAR_STYLES
from lulckit.cli import app
from lulckit.geo import SPECTRAL_INDICES
from lulckit.models.router import MODEL_REGISTRY

ROOT = Path(__file__).resolve().parent.parent


def _load_module(name: str, path: Path) -> Any:
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


def _cli_option_strings(subcommand: str) -> set[str]:
    root_cmd = typer.main.get_command(app)
    sub = root_cmd.commands[subcommand]  # type: ignore[attr-defined]
    opts: set[str] = set()
    for param in sub.params:
        opts.update(param.opts)
        opts.update(param.secondary_opts)
    return opts


def _install_qgis_stubs(monkeypatch: pytest.MonkeyPatch) -> None:
    class _DummyBase:
        FlagAdvanced = 1

        def __init__(self, *args: Any, **kwargs: Any) -> None:
            self._name = args[0] if args else kwargs.get("name", "")
            self.args = args
            self.kwargs = kwargs

        def flags(self) -> int:
            return 0

        def setFlags(self, _f: Any) -> None:
            pass

    class _ParamNumber(_DummyBase):
        Type = types.SimpleNamespace(Integer=0)

    qgis_mod = types.ModuleType("qgis")
    qgis_core = types.ModuleType("qgis.core")
    qgis_core.QgsProcessing = types.SimpleNamespace(SourceType=types.SimpleNamespace(TypeVectorPolygon=2))
    qgis_core.QgsProcessingAlgorithm = _DummyBase
    qgis_core.QgsProcessingContext = types.SimpleNamespace(LayerDetails=_DummyBase)
    qgis_core.QgsProcessingException = RuntimeError
    qgis_core.QgsProcessingParameterDefinition = _DummyBase
    qgis_core.QgsProcessingParameterNumber = _ParamNumber
    for cname in (
        "QgsProcessingParameterBoolean",
        "QgsProcessingParameterEnum",
        "QgsProcessingParameterFeatureSource",
        "QgsProcessingParameterFileDestination",
        "QgsProcessingParameterFolderDestination",
        "QgsProcessingParameterRasterDestination",
        "QgsProcessingParameterRasterLayer",
        "QgsProcessingParameterString",
    ):
        setattr(qgis_core, cname, _DummyBase)
    qgis_core.QgsProcessingUtils = _DummyBase
    qgis_core.QgsCoordinateReferenceSystem = _DummyBase
    qgis_core.QgsCoordinateTransform = _DummyBase
    qgis_core.QgsWkbTypes = types.SimpleNamespace(GeometryType=types.SimpleNamespace(PolygonGeometry=2))
    qgis_core.Qgis = types.SimpleNamespace(GeometryType=types.SimpleNamespace(Polygon=2))

    pyqt = types.ModuleType("qgis.PyQt")
    qtcore = types.ModuleType("qgis.PyQt.QtCore")
    qtcore.QCoreApplication = types.SimpleNamespace(translate=lambda _ctx, s: s)
    qtgui = types.ModuleType("qgis.PyQt.QtGui")
    qtgui.QIcon = lambda p="": p

    qgis_mod.core = qgis_core
    qgis_mod.PyQt = pyqt
    pyqt.QtCore = qtcore
    pyqt.QtGui = qtgui

    for name, mod in {
        "qgis": qgis_mod,
        "qgis.core": qgis_core,
        "qgis.PyQt": pyqt,
        "qgis.PyQt.QtCore": qtcore,
        "qgis.PyQt.QtGui": qtgui,
    }.items():
        monkeypatch.setitem(sys.modules, name, mod)


def test_qgis_plugin_metadata_algorithms_and_cli_flag_parity(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """Verify QGIS metadata, algorithm parameter definitions, and CLI flag parity in runner.py."""
    meta_path = ROOT / "qgis_plugin" / "lulckit_qgis" / "metadata.txt"
    cfg = configparser.ConfigParser()
    cfg.read(meta_path, encoding="utf-8")
    assert cfg.has_section("general")
    for key in ("name", "qgisMinimumVersion", "version", "description", "author", "hasProcessingProvider"):
        assert cfg.get("general", key).strip()

    runner_mod = _load_module("lulckit_qgis.runner", ROOT / "qgis_plugin" / "lulckit_qgis" / "runner.py")

    dummy_tif = tmp_path / "in.tif"
    dummy_gj = tmp_path / "aoi.geojson"
    out_dir = tmp_path / "out"

    cli_cases = [
        ("inspect", runner_mod.build_inspect_args(dummy_tif, out_dir / "rep.json")),
        ("clip", runner_mod.build_clip_args(dummy_tif, dummy_gj, out_dir / "clip.tif", crop=False, nodata=-9999.0)),
        (
            "bands",
            runner_mod.build_bands_args(
                dummy_tif,
                output_path=out_dir / "ndvi.tif",
                mode="index",
                index_name="ndvi",
                palette="RdYlGn",
                title="NDVI",
                preview_out=out_dir / "ndvi.png",
                grid=False,
            ),
        ),
        (
            "bands",
            runner_mod.build_bands_args(
                dummy_tif, output_path=out_dir / "cir.png", mode="composite", composite="false-color-nir"
            ),
        ),
        (
            "bands",
            runner_mod.build_bands_args(dummy_tif, output_path=out_dir / "rgb.png", mode="rgb", rgb_bands="4,3,2"),
        ),
        (
            "bands",
            runner_mod.build_bands_args(dummy_tif, output_path=out_dir / "b1.png", mode="band", single_band=1),
        ),
        (
            "map",
            runner_mod.build_map_args(
                dummy_tif,
                output_dir=out_dir,
                name="smoke",
                model="categorical",
                palette="arcgis-crop",
                title="Smoke",
                class_labels="1:Crop",
                class_colors="1:#38A800",
                nodata_value=0,
                grid=False,
                vector=True,
                html=True,
                boundary_geojson=dummy_gj,
                boundary_label="AOI",
                device="cpu",
            ),
        ),
    ]
    for subcmd, argv in cli_cases:
        assert argv[0] == subcmd
        valid_opts = _cli_option_strings(subcmd)
        emitted_flags = [
            tok
            for tok in argv[1:]
            if tok.startswith("--") or (tok.startswith("-") and len(tok) == 2 and tok[1].isalpha())
        ]
        for flag in emitted_flags:
            assert flag in valid_opts, f"Unknown flag {flag!r} emitted for `lulc {subcmd}`"

    _install_qgis_stubs(monkeypatch)
    pkg_stub = types.ModuleType("lulckit_qgis")
    pkg_stub.__path__ = [str(ROOT / "qgis_plugin" / "lulckit_qgis")]
    monkeypatch.setitem(sys.modules, "lulckit_qgis", pkg_stub)
    alg_mod = _load_module("lulckit_qgis.algorithms", ROOT / "qgis_plugin" / "lulckit_qgis" / "algorithms.py")

    assert set(alg_mod.MODEL_OPTIONS) <= ({"auto"} | set(MODEL_REGISTRY.keys()))
    assert set(alg_mod.INDEX_OPTIONS) <= set(SPECTRAL_INDICES.keys())
    assert set(alg_mod.COMPOSITE_OPTIONS) <= set(COMPOSITES.keys())
    assert set(alg_mod.ARROW_OPTIONS) <= set(ARROW_STYLES.keys())
    assert set(alg_mod.SCALEBAR_OPTIONS) <= set(SCALEBAR_STYLES.keys())
    assert set(alg_mod.PAGE_SIZE_OPTIONS) <= ({"auto"} | set(PAGE_SIZES.keys()))
    for pal in alg_mod.PALETTE_OPTIONS:
        assert pal in PALETTES or pal in ("viridis", "RdYlGn")

    for alg_cls in (
        alg_mod.LulckitInspectAlgorithm,
        alg_mod.LulckitMapAlgorithm,
        alg_mod.LulckitBandsAlgorithm,
        alg_mod.LulckitClipAlgorithm,
    ):
        added: list[str] = []
        alg = alg_cls()
        alg.addParameter = lambda p, _advanced=False, _a=added: _a.append(p._name)
        alg.initAlgorithm()
        assert len(added) >= 2


def test_rustgis_plugin_manifest_schema_and_parity() -> None:
    """Verify RustGIS plugin.json structure, parameter kinds, and option parity with core."""
    manifest = json.loads((ROOT / "rustgis_plugin" / "plugin.json").read_text(encoding="utf-8"))
    assert manifest["id"] == "lulckit"
    assert manifest["runtime"] == "process"
    assert "entry" not in manifest
    assert isinstance(manifest["commands"], list) and len(manifest["commands"]) >= 4
    assert isinstance(manifest["tools"], list) and len(manifest["tools"]) >= 4

    tools_by_id = {t["id"]: t for t in manifest["tools"]}
    for tool_id, tool in tools_by_id.items():
        for param in tool.get("params", []):
            assert param.get("kind") != "boolean", f"{tool_id}.{param.get('name')} uses invalid kind 'boolean'"

    map_params = {p["name"]: p for p in tools_by_id["lulc-map"]["params"]}
    assert set(map_params["model"]["choices"]) <= ({"auto"} | set(MODEL_REGISTRY.keys()))
    assert set(map_params["arrowStyle"]["choices"]) <= set(ARROW_STYLES.keys())
    assert set(map_params["scalebarStyle"]["choices"]) <= set(SCALEBAR_STYLES.keys())
    assert set(map_params["pageSize"]["choices"]) <= ({"auto"} | set(PAGE_SIZES.keys()))

    bands_params = {p["name"]: p for p in tools_by_id["spectral-index"]["params"]}
    assert set(bands_params["indexName"]["choices"]) == set(SPECTRAL_INDICES.keys())
    assert set(bands_params["composite"]["choices"]) <= set(COMPOSITES.keys())


def test_plugin_build_scripts_to_tmp_path(tmp_path: Path) -> None:
    """Verify build_qgis_plugin.py and build_rustgis_plugin.py build clean archives into tmp_path."""
    qgis_builder = _load_module("build_qgis_plugin_script", ROOT / "scripts" / "build_qgis_plugin.py")
    qgis_zip = qgis_builder.build_plugin_zip(tmp_path / "lulckit_qgis_test.zip")
    assert qgis_zip.is_file()
    with zipfile.ZipFile(qgis_zip, "r") as zf:
        names = set(zf.namelist())
        for req in (
            "lulckit_qgis/__init__.py",
            "lulckit_qgis/metadata.txt",
            "lulckit_qgis/algorithms.py",
            "lulckit_qgis/runner.py",
            "lulckit_qgis/plugin.py",
            "lulckit_qgis/provider.py",
        ):
            assert req in names

    rg_builder = _load_module("build_rustgis_plugin_script", ROOT / "scripts" / "build_rustgis_plugin.py")
    manifest = json.loads((ROOT / "rustgis_plugin" / "plugin.json").read_text(encoding="utf-8"))
    pkg_path, json_path, sha256 = rg_builder.build_rustgis_package(
        output_dir=tmp_path / "rg_out",
        tag=f"v{manifest['version']}",
    )
    assert pkg_path.is_file() and json_path.is_file() and len(sha256) == 64
    with zipfile.ZipFile(pkg_path, "r") as zf:
        rg_names = set(zf.namelist())
        assert rg_builder.check_local(manifest, rg_names, tag=f"v{manifest['version']}") == []
