"""Offline unit and CLI integration tests for lulc diff, lulc stats, and --config recipes."""

from __future__ import annotations

import csv
import json
from pathlib import Path

import numpy as np
import pytest
import rasterio
from affine import Affine
from pyproj import Transformer
from typer.testing import CliRunner

from lulckit.cli import app
from lulckit.diff import compute_lulc_diff
from lulckit.models.base import NODATA_VALUE
from lulckit.zonal import compute_zonal_stats


def _write_cat_tif(
    path: Path,
    arr: np.ndarray,
    *,
    crs: str = "EPSG:32645",
    transform: Affine | None = None,
    nodata: int | None = NODATA_VALUE,
    tags: dict[str, str] | None = None,
) -> Path:
    h, w = arr.shape
    tr = transform or (Affine.translation(500000.0, 2780000.0) @ Affine.scale(10.0, -10.0))
    meta: dict = {
        "driver": "GTiff",
        "height": h,
        "width": w,
        "count": 1,
        "dtype": str(arr.dtype),
        "crs": crs,
        "transform": tr,
    }
    if nodata is not None:
        meta["nodata"] = nodata
    with rasterio.open(path, "w", **meta) as dst:
        dst.write(arr, 1)
        if tags:
            dst.update_tags(**tags)
    return path


def test_lulc_diff_aligned_and_mismatched_grids(tmp_path: Path) -> None:
    """Verify lulc diff transition matrices, areas, change GeoTIFF, preview, HTML, and grid alignment."""
    before_arr = np.full((20, 20), 1, dtype=np.uint8)
    before_arr[10:, :] = 2
    before_arr[:2, :2] = NODATA_VALUE  # 4 nodata pixels

    after_arr = before_arr.copy()
    after_arr[0:5, 10:20] = 2  # 50 pixels changed: 1 -> 2
    after_arr[15:20, 0:4] = 3  # 20 pixels changed: 2 -> 3

    tr10 = Affine.translation(500000.0, 2780000.0) @ Affine.scale(10.0, -10.0)
    b_tif = _write_cat_tif(tmp_path / "t1.tif", before_arr, transform=tr10)
    a_tif = _write_cat_tif(tmp_path / "t2.tif", after_arr, transform=tr10)

    runner = CliRunner()
    out_aligned = tmp_path / "diff_aligned"
    res = runner.invoke(
        app,
        [
            "diff",
            str(b_tif),
            str(a_tif),
            "-o",
            str(out_aligned),
            "--name",
            "t1_t2",
            "--class-labels",
            "1:Forest,2:Cropland,3:Built-up",
            "--dpi",
            "80",
            "--html",
        ],
    )
    assert res.exit_code == 0, res.output

    change_tif = out_aligned / "t1_t2_change.tif"
    matrix_csv = out_aligned / "t1_t2_diff_matrix.csv"
    report_json = out_aligned / "t1_t2_diff_report.json"
    preview_png = out_aligned / "t1_t2_change_preview.png"
    html_map = out_aligned / "t1_t2_change_map.html"
    assert change_tif.is_file() and matrix_csv.is_file() and report_json.is_file()
    assert preview_png.is_file() and html_map.is_file()

    rep = json.loads(report_json.read_text(encoding="utf-8"))
    assert rep["aligned_after"] is False
    assert rep["summary"]["valid_overlap_pixels"] == 396
    assert rep["summary"]["nodata_pixels"] == 4
    assert rep["summary"]["changed_pixels"] == 70
    assert rep["summary"]["unchanged_pixels"] == 326
    assert rep["summary"]["valid_area_ha"] == pytest.approx(3.96, rel=1e-6)  # 396 * 100 m2 = 3.96 ha
    assert rep["summary"]["changed_area_ha"] == pytest.approx(0.70, rel=1e-6)

    by_pair = {(r["from_class_id"], r["to_class_id"]): r for r in rep["transitions"]}
    assert by_pair[(1, 2)]["pixels"] == 50
    assert by_pair[(1, 2)]["area_ha"] == pytest.approx(0.50, rel=1e-6)
    assert by_pair[(1, 2)]["from_class_name"] == "Forest"
    assert by_pair[(2, 3)]["pixels"] == 20
    assert by_pair[(1, 1)]["pixels"] == 146
    assert by_pair[(2, 2)]["pixels"] == 180

    with rasterio.open(change_tif) as src_c:
        c_arr = src_c.read(1)
        assert int(np.count_nonzero(c_arr == 1)) == 70
        assert int(np.count_nonzero(c_arr == 0)) == 326
        assert int(np.count_nonzero(c_arr == NODATA_VALUE)) == 4

    with matrix_csv.open("r", encoding="utf-8") as fh:
        csv_rows = list(csv.DictReader(fh))
    assert sum(int(r["pixels"]) for r in csv_rows) == 396

    # Mismatched grid: 20m resolution covering right half of before_tif (x: 500100..500200)
    after_20m = np.full((10, 5), 1, dtype=np.uint8)
    after_20m[5:, :] = 3  # bottom half changed from class 2 -> class 3
    tr20 = Affine.translation(500100.0, 2780000.0) @ Affine.scale(20.0, -20.0)
    a20_tif = _write_cat_tif(tmp_path / "t2_20m.tif", after_20m, transform=tr20)

    rep_mis = compute_lulc_diff(
        b_tif,
        a20_tif,
        tmp_path / "diff_mis",
        preview=False,
        window_size=10,
    )
    assert rep_mis["aligned_after"] is True
    assert rep_mis["summary"]["valid_overlap_pixels"] == 200  # 20 rows x 10 cols
    assert rep_mis["summary"]["changed_pixels"] == 100
    assert rep_mis["summary"]["valid_area_ha"] == pytest.approx(2.00, rel=1e-6)


def test_lulc_stats_zonal_multipolygon_streaming(tmp_path: Path) -> None:
    """Verify lulc stats computes accurate per-zone windowed class areas and flat CSV/JSON."""
    arr = np.full((20, 20), 1, dtype=np.uint8)
    arr[:, 10:] = 2
    arr[0:2, 0:2] = NODATA_VALUE  # 4 nodata pixels inside West zone
    tr = Affine.translation(500000.0, 2780000.0) @ Affine.scale(10.0, -10.0)
    lulc_tif = _write_cat_tif(tmp_path / "lulc.tif", arr, transform=tr)

    # Convert UTM boxes into WGS84 GeoJSON polygons (West half, East half, Outside)
    tf = Transformer.from_crs("EPSG:32645", "EPSG:4326", always_xy=True)

    def _box_coords(x0: float, y0: float, x1: float, y1: float) -> list[list[list[float]]]:
        pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]
        return [[list(tf.transform(x, y)) for x, y in pts]]

    zones_gj = tmp_path / "zones.geojson"
    zones_gj.write_text(
        json.dumps(
            {
                "type": "FeatureCollection",
                "features": [
                    {
                        "type": "Feature",
                        "id": "Z_WEST",
                        "properties": {"name": "WestZone"},
                        "geometry": {"type": "Polygon", "coordinates": _box_coords(500000.0, 2779800.0, 500100.0, 2780000.0)},
                    },
                    {
                        "type": "Feature",
                        "id": "Z_EAST",
                        "properties": {"name": "EastZone"},
                        "geometry": {"type": "Polygon", "coordinates": _box_coords(500100.0, 2779800.0, 500200.0, 2780000.0)},
                    },
                    {
                        "type": "Feature",
                        "id": "Z_OUT",
                        "properties": {"name": "OutsideZone"},
                        "geometry": {"type": "Polygon", "coordinates": _box_coords(501000.0, 2781000.0, 501100.0, 2781100.0)},
                    },
                ],
            }
        ),
        encoding="utf-8",
    )

    csv_out = tmp_path / "zonal.csv"
    json_out = tmp_path / "zonal.json"
    runner = CliRunner()
    res = runner.invoke(
        app,
        [
            "stats",
            str(lulc_tif),
            str(zones_gj),
            "-o",
            str(csv_out),
            "--zone-field",
            "name",
            "--json-out",
            str(json_out),
            "--class-labels",
            "1:Forest,2:Cropland",
        ],
    )
    assert res.exit_code == 0, res.output
    assert csv_out.is_file() and json_out.is_file()

    with csv_out.open("r", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        assert reader.fieldnames == [
            "zone_id",
            "zone_name",
            "class_id",
            "class_name",
            "pixels",
            "percent",
            "area_ha",
            "area_km2",
        ]
        rows = list(reader)

    by_zone_cls = {(r["zone_name"], int(r["class_id"])): r for r in rows}
    assert int(by_zone_cls[("WestZone", 1)]["pixels"]) == 196
    assert float(by_zone_cls[("WestZone", 1)]["area_ha"]) == pytest.approx(1.96, rel=1e-6)
    assert by_zone_cls[("WestZone", 1)]["class_name"] == "Forest"
    assert int(by_zone_cls[("EastZone", 2)]["pixels"]) == 200
    assert float(by_zone_cls[("EastZone", 2)]["area_ha"]) == pytest.approx(2.00, rel=1e-6)

    data = json.loads(json_out.read_text(encoding="utf-8"))
    assert data["zone_count"] == 3
    z_map = {z["zone_name"]: z for z in data["zones"]}
    assert z_map["WestZone"]["area_ha"] == pytest.approx(1.96, rel=1e-6)
    assert z_map["EastZone"]["area_ha"] == pytest.approx(2.00, rel=1e-6)
    assert z_map["OutsideZone"]["valid_pixels"] == 0

    # Fallback zone_<idx> naming + forced multi-window sub-tiling
    fallback_summary = compute_zonal_stats(
        lulc_tif,
        zones_gj,
        tmp_path / "zonal_fallback.csv",
        window_size=8,
    )
    assert [z["zone_name"] for z in fallback_summary["zones"]] == ["zone_1", "zone_2", "zone_3"]
    assert fallback_summary["zones"][0]["valid_pixels"] == 196
    assert fallback_summary["zones"][1]["valid_pixels"] == 200


def test_config_recipe_precedence_and_wizard_export(tmp_path: Path) -> None:
    """Verify --config recipe.toml loading, CLI flag override precedence, YAML error, and wizard export."""
    arr = np.zeros((16, 16), dtype=np.uint8)
    arr[4:12, 4:12] = 1
    cat_tif = _write_cat_tif(tmp_path / "cat.tif", arr, nodata=None)

    recipe_toml = tmp_path / "recipe.toml"
    recipe_toml.write_text(
        """
model = "categorical"
palette = "arcgis-crop"
title = "Recipe Title"
page_size = "a5"
dpi = 90
qml = true
sld = true
vector = true
min_area_pixels = 4

[class_labels]
0 = "Non Crop"
1 = "Boro Rice"

[class_colors]
0 = "#FFFFFF"
1 = "#38A800"
""",
        encoding="utf-8",
    )

    runner = CliRunner()
    out1 = tmp_path / "out_recipe"
    r1 = runner.invoke(
        app,
        ["map", str(cat_tif), "-o", str(out1), "--config", str(recipe_toml)],
    )
    assert r1.exit_code == 0, r1.output
    assert (out1 / "cat_lulc.qml").is_file()
    assert (out1 / "cat_lulc.sld").is_file()
    assert (out1 / "cat_lulc.geojson").is_file()
    assert (out1 / "cat_preview.png").is_file()
    from PIL import Image

    with Image.open(out1 / "cat_preview.png") as im1:
        # a5 @ 90 dpi (~5.83 x 8.27 in) -> ~525 x 744 px
        assert 500 <= im1.width <= 550 and 720 <= im1.height <= 770
    rep1 = json.loads((out1 / "cat_report.json").read_text(encoding="utf-8"))
    by_id1 = {c["id"]: c for c in rep1["lulc"]["classes"]}
    assert by_id1[1]["name"] == "Boro Rice"
    assert by_id1[1]["hex"] == "#38A800"

    # CLI flags explicitly override recipe values while keeping non-overridden recipe options
    out2 = tmp_path / "out_override"
    r2 = runner.invoke(
        app,
        [
            "map",
            str(cat_tif),
            "-o",
            str(out2),
            "--config",
            str(recipe_toml),
            "--palette",
            "vivid",
            "--class-labels",
            "0:Bg,1:OverrideClass",
            "--class-colors",
            "0:#FFFFFF,1:#FF0000",
            "--page-size",
            "letter",
            "--dpi",
            "80",
        ],
    )
    assert r2.exit_code == 0, r2.output
    assert (out2 / "cat_lulc.qml").is_file()  # still inherited from recipe
    with Image.open(out2 / "cat_preview.png") as im2:
        # letter @ 80 dpi (8.5 x 11.0 in) -> ~680 x 880 px
        assert 660 <= im2.width <= 700 and 860 <= im2.height <= 900
    rep2 = json.loads((out2 / "cat_report.json").read_text(encoding="utf-8"))
    by_id2 = {c["id"]: c for c in rep2["lulc"]["classes"]}
    assert by_id2[1]["name"] == "OverrideClass"
    assert by_id2[1]["hex"] == "#FF0000"

    # YAML recipe handling: succeeds if PyYAML is installed, otherwise clean exit code 2
    recipe_yaml = tmp_path / "recipe.yaml"
    recipe_yaml.write_text("palette: vivid\n", encoding="utf-8")
    r_yaml = runner.invoke(
        app,
        ["map", str(cat_tif), "-o", str(tmp_path / "out_yaml"), "--config", str(recipe_yaml), "--no-preview"],
    )
    try:
        import yaml  # noqa: F401

        assert r_yaml.exit_code == 0, r_yaml.output
    except ImportError:
        assert r_yaml.exit_code == 2

    # Wizard final prompt saves reusable .toml recipe
    wiz_out = tmp_path / "wiz_recipe_out"
    wiz_recipe = tmp_path / "saved_wizard_recipe.toml"
    wiz_inputs = "\n".join(
        [
            "categorical",
            "arcgis-crop",
            "Wizard Recipe Title",
            "a5",
            "landscape",
            "classic",
            "alternating",
            "n",
            str(wiz_out),
            "y",
            str(wiz_recipe),
        ]
    ) + "\n"
    r_wiz = runner.invoke(app, ["wizard", str(cat_tif)], input=wiz_inputs)
    assert r_wiz.exit_code == 0, r_wiz.output
    assert wiz_recipe.is_file()

    # Saved wizard recipe works directly with `lulc map --config`
    recipe_txt = wiz_recipe.read_text(encoding="utf-8")
    assert 'palette = "arcgis-crop"' in recipe_txt
    assert 'page_size = "a5"' in recipe_txt
    assert 'orientation = "landscape"' in recipe_txt

    out3 = tmp_path / "out_roundtrip"
    r3 = runner.invoke(
        app,
        ["map", str(cat_tif), "-o", str(out3), "--config", str(wiz_recipe), "--dpi", "80"],
    )
    assert r3.exit_code == 0, r3.output
    with Image.open(out3 / "cat_preview.png") as im3:
        assert im3.width > im3.height  # landscape A5 from wizard recipe
    rep3 = json.loads((out3 / "cat_report.json").read_text(encoding="utf-8"))
    by_id3 = {c["id"]: c for c in rep3["lulc"]["classes"]}
    assert by_id3[1]["hex"] == "#38A800"  # arcgis-crop palette from wizard recipe
