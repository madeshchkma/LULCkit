"""Hugging Face Spaces Gradio app backed directly by lulckit."""

from __future__ import annotations

import atexit
import os
import shutil
import sys
import tempfile
import threading
import time
from pathlib import Path
from typing import Any

try:
    import spaces  # Hugging Face ZeroGPU runtime

    _gpu = getattr(spaces, "GPU", None)
except ImportError:
    _gpu = None

if _gpu is None:
    def _gpu(fn: Any) -> Any:
        return fn

# Fallback to local repo src/ when running from a checkout without pip install -e .
_REPO_SRC = Path(__file__).resolve().parent.parent / "src"
if _REPO_SRC.is_dir() and str(_REPO_SRC) not in sys.path:
    sys.path.insert(0, str(_REPO_SRC))

from lulckit.bands import (  # noqa: E402
    export_band_subset,
    export_band_view,
    export_spectral_index,
    export_visual_rgb_cog,
)
from lulckit.cartography import resolve_composite_bands  # noqa: E402
from lulckit.cli import (  # noqa: E402
    _execute_map,
    _parse_band_list,
    _parse_class_colors,
    _parse_class_labels,
)
from lulckit.diff import compute_lulc_diff  # noqa: E402
from lulckit.inspect import inspect_tiff  # noqa: E402
from lulckit.zonal import compute_zonal_stats  # noqa: E402


_TEMP_PREFIX = "lulckit_"
_TEMP_TTL_SECONDS = float(os.environ.get("LULCKIT_SPACE_TEMP_TTL_SECONDS", "3600"))
_TEMP_LOCK = threading.Lock()
_TRACKED_DIRS: dict[Path, float] = {}


def prune_stale_temp_dirs(
    max_age_seconds: float | None = None,
    base_dir: Path | None = None,
) -> int:
    """Remove expired ``lulckit_*`` temporary directories older than ``max_age_seconds``."""
    ttl = _TEMP_TTL_SECONDS if max_age_seconds is None else float(max_age_seconds)
    cutoff = time.time() - max(0.0, ttl)
    root = base_dir if base_dir is not None else Path(tempfile.gettempdir())
    pruned = 0

    with _TEMP_LOCK:
        candidates: set[Path] = set()
        if root.is_dir():
            for entry in root.iterdir():
                if entry.is_dir() and entry.name.startswith(_TEMP_PREFIX):
                    candidates.add(entry)
        if base_dir is None:
            candidates.update(_TRACKED_DIRS.keys())

        for d in candidates:
            try:
                mtime = d.stat().st_mtime if d.exists() else _TRACKED_DIRS.get(d, 0.0)
            except OSError:
                mtime = _TRACKED_DIRS.get(d, 0.0)
            if mtime <= cutoff:
                shutil.rmtree(d, ignore_errors=True)
                _TRACKED_DIRS.pop(d, None)
                pruned += 1
    return pruned


def _create_request_workdir(tag: str, base_dir: Path | None = None) -> Path:
    prune_stale_temp_dirs(base_dir=base_dir)
    root = str(base_dir) if base_dir is not None else None
    work_dir = Path(tempfile.mkdtemp(prefix=f"{_TEMP_PREFIX}{tag}_", dir=root))
    with _TEMP_LOCK:
        _TRACKED_DIRS[work_dir] = time.time()
    return work_dir


def _remove_workdir(work_dir: Path) -> None:
    shutil.rmtree(work_dir, ignore_errors=True)
    with _TEMP_LOCK:
        _TRACKED_DIRS.pop(work_dir, None)


def _cleanup_tracked_temp_dirs() -> None:
    with _TEMP_LOCK:
        dirs = list(_TRACKED_DIRS.keys())
        _TRACKED_DIRS.clear()
    for d in dirs:
        shutil.rmtree(d, ignore_errors=True)


atexit.register(_cleanup_tracked_temp_dirs)


def _normalize_file_path(file_input: Any) -> Path:
    if file_input is None:
        raise ValueError("Please upload a .tif, .tiff, .vrt, or .jp2 raster file.")
    if isinstance(file_input, (str, Path)):
        p = Path(file_input)
    else:
        p = Path(getattr(file_input, "name", None) or str(file_input))
    if not p.is_file():
        raise FileNotFoundError(f"Uploaded file not found: {p}")
    return p


def run_inspect_space(file_input: Any) -> tuple[str, dict[str, Any]]:
    """Inspect uploaded GeoTIFF and return formatted summary + full JSON profile."""
    tiff_path = _normalize_file_path(file_input)
    work_dir = _create_request_workdir("inspect")
    try:
        profile = inspect_tiff(tiff_path)
    finally:
        _remove_workdir(work_dir)
    payload = profile.to_dict()
    epsg = f"EPSG:{profile.crs_epsg} ({profile.crs_name})" if profile.crs_epsg else (profile.crs_name or "Unreferenced")
    gsd = f"{profile.gsd_meters[0]:.3f} × {profile.gsd_meters[1]:.3f} m/px" if profile.gsd_meters else "N/A"
    area = (
        f"{profile.valid_area_m2 / 10_000.0:,.2f} ha ({profile.valid_area_m2 / 1_000_000.0:,.4f} km²)"
        if profile.valid_area_m2 is not None
        else "N/A"
    )
    summary = (
        f"### {profile.file_name}\n"
        f"- **Dimensions:** `{profile.width:,} × {profile.height:,} px` (`{profile.band_count}` band(s), `{profile.file_size_bytes / 1_048_576:.2f} MB`)\n"
        f"- **CRS:** `{epsg}`\n"
        f"- **GSD / Valid Area:** `{gsd}` · `{area}`\n"
        f"- **Detected Profile:** `{profile.detected_profile}` -> recommended model: `{profile.recommended_model}`"
    )
    return summary, payload


def run_map_space(
    file_input: Any,
    *,
    model: str = "auto",
    hf_model: str = "",
    rgb_bands: str = "",
    tta: bool = False,
    sieve_size: int = 0,
    title: str = "",
    palette: str = "arcgis-crop",
    class_labels: str = "",
    class_colors: str = "",
    nodata_value: str = "",
    page_size: str = "a4",
    orientation: str = "auto",
    arrow_style: str = "compass",
    scalebar_style: str = "arcgis",
    show_grid: bool = True,
    export_html: bool = True,
    export_vector: bool = False,
) -> tuple[str | None, str | None, str | None, str | None, str | None, list[list[Any]], dict[str, Any]]:
    """Run LULCkit full map pipeline and return preview, files, table rows, and JSON report."""
    tiff_path = _normalize_file_path(file_input)
    work_dir = _create_request_workdir("space")

    try:
        nd_val: int | None = int(nodata_value.strip()) if nodata_value and nodata_value.strip() else None
        labels_map = _parse_class_labels(class_labels.strip() or None)
        colors_map = _parse_class_colors(class_colors.strip() or None)
        rgb_list = _parse_band_list(rgb_bands.strip() or None, 3, "rgb_bands")

        report = _execute_map(
            tiff_path,
            output_dir=work_dir,
            title=title.strip() or None,
            model=model.strip() or "auto",
            hf_model=hf_model.strip() or None,
            device="auto",
            rgb_list=rgb_list,
            palette=palette.strip() or "default",
            labels_map=labels_map,
            colors_map=colors_map,
            nodata_value=nd_val,
            arrow_style=arrow_style,
            scalebar_style=scalebar_style,
            grid=bool(show_grid),
            page_size=page_size,
            orientation=orientation,
            map_format="png",
            dpi=200,
            html=bool(export_html),
            vector=bool(export_vector),
            tta=bool(tta),
            sieve_size=max(0, int(sieve_size or 0)),
            print_summary=False,
        )
    except Exception:
        _remove_workdir(work_dir)
        raise

    out_files = report.get("output_files", {})
    rows = [
        [
            c["id"],
            c["name"],
            c["hex"],
            c["pixels"],
            c["percent"],
            c["area_ha"],
            c["area_km2"],
        ]
        for c in report.get("lulc", {}).get("classes", [])
    ]
    return (
        out_files.get("preview_png"),
        out_files.get("lulc_geotiff"),
        out_files.get("summary_csv"),
        out_files.get("report_json"),
        out_files.get("interactive_html"),
        rows,
        report,
    )


def run_bands_space(
    file_input: Any,
    *,
    mode: str = "Spectral Index",
    index_name: str = "ndvi",
    composite_name: str = "false-color-nir",
    rgb_bands: str = "1,2,3",
    single_band: int = 1,
    cmap_name: str = "viridis",
    title: str = "",
    page_size: str = "a4",
) -> tuple[str | None, str, str]:
    """Run LULCkit bands/index/COG export in a temporary folder."""
    tiff_path = _normalize_file_path(file_input)
    profile = inspect_tiff(tiff_path)
    work_dir = _create_request_workdir("bands")
    stem = tiff_path.stem
    out_tif = work_dir / f"{stem}_band_out.tif"
    out_png = work_dir / f"{stem}_band_preview.png"

    try:
        if mode == "Spectral Index":
            stats = export_spectral_index(
                input_path=tiff_path,
                profile=profile,
                index_name=index_name,
                output_tif=out_tif,
                output_preview=out_png,
                cmap_name=cmap_name if cmap_name != "auto" else None,
                title=title.strip() or None,
                page_size=page_size,
                dpi=200,
            )
            msg = (
                f"Computed **{index_name.upper()}**: `min={stats['min']}`, `max={stats['max']}`, "
                f"`mean={stats['mean']}`, `std={stats['std']}` ({stats['valid_pixels']:,} valid pixels)"
            )
            return str(out_png), str(out_tif), msg

        if mode == "Multi-Band Subset COG":
            raw_tok = rgb_bands.strip()
            chosen = [int(t.strip()) for t in raw_tok.split(",") if t.strip()] if raw_tok else None
            info = export_band_subset(tiff_path, profile, chosen, out_tif, cog=True)
            msg = (
                f"Exported **{info['band_count']}-band COG** (`bands={info['bands']}`, "
                f"`dtype={info['dtype']}`) with `CENTRAL_WAVELENGTH_UM` metadata."
            )
            return None, str(out_tif), msg

        if mode == "Visual 8-bit RGB COG":
            raw_tok = rgb_bands.strip()
            if raw_tok:
                chosen = _parse_band_list(raw_tok, 3, "rgb_bands") or [1, 2, 3]
            else:
                chosen, _ = resolve_composite_bands(profile, composite_name)
            info = export_visual_rgb_cog(tiff_path, profile, chosen, out_tif, cog=True)
            export_band_view(
                input_path=tiff_path,
                profile=profile,
                band_indices=chosen,
                output_preview=out_png,
                title=title.strip() or f"{profile.file_name} — Visual RGB {chosen}",
                page_size=page_size,
                dpi=200,
            )
            msg = f"Exported **8-bit visual RGBA COG** (`bands={info['bands']}`)."
            return str(out_png), str(out_tif), msg

        if mode == "Optical Composite":
            chosen, tag = resolve_composite_bands(profile, composite_name)
        elif mode == "Custom 3-Band RGB":
            chosen = _parse_band_list(rgb_bands, 3, "rgb_bands") or [1, 2, 3]
            tag = f"RGB {chosen}"
        else:
            chosen = [int(single_band)]
            tag = f"Band {single_band}"

        export_band_view(
            input_path=tiff_path,
            profile=profile,
            band_indices=chosen,
            output_tif=out_tif,
            output_preview=out_png,
            cmap_name=cmap_name if cmap_name != "auto" else "viridis",
            title=title.strip() or f"{profile.file_name} — {tag}",
            page_size=page_size,
            dpi=200,
        )
        return str(out_png), str(out_tif), f"Exported **{tag}** (`bands={chosen}`) successfully."
    except Exception:
        _remove_workdir(work_dir)
        raise


@_gpu
def _gradio_run_map(
    f: Any,
    m: str,
    hf_m: str,
    rgb_b: str,
    tta_on: bool,
    sieve_px: float | int | None,
    t: str,
    p: str,
    l: str,
    c: str,
    n: str,
    ps: str,
    o: str,
    a: str,
    s: str,
    g: bool,
    h: bool,
    v: bool,
) -> tuple[str | None, str | None, str | None, str | None, str | None, list[list[Any]], dict[str, Any]]:
    return run_map_space(
        f,
        model=m,
        hf_model=hf_m,
        rgb_bands=rgb_b,
        tta=bool(tta_on),
        sieve_size=int(sieve_px or 0),
        title=t,
        palette=p,
        class_labels=l,
        class_colors=c,
        nodata_value=n,
        page_size=ps,
        orientation=o,
        arrow_style=a,
        scalebar_style=s,
        show_grid=g,
        export_html=h,
        export_vector=v,
    )


def _gradio_run_bands(
    f: Any,
    md: str,
    idx: str,
    cmp_: str,
    rgb: str,
    sb: float | int | None,
    cm: str,
    t: str,
    ps: str,
) -> tuple[str | None, str, str]:
    return run_bands_space(
        f,
        mode=md,
        index_name=idx,
        composite_name=cmp_,
        rgb_bands=rgb,
        single_band=int(sb or 1),
        cmap_name=cm,
        title=t,
        page_size=ps,
    )


def run_diff_space(
    before_input: Any,
    after_input: Any,
    *,
    class_labels: str = "",
    title: str = "",
    page_size: str = "a4",
    orientation: str = "auto",
    export_html: bool = True,
) -> tuple[str | None, str | None, str | None, str | None, str | None, list[list[Any]], str, dict[str, Any]]:
    """Run multi-temporal LULC change detection in an isolated temporary folder."""
    before_p = _normalize_file_path(before_input)
    after_p = _normalize_file_path(after_input)
    work_dir = _create_request_workdir("diff")

    try:
        labels_map = _parse_class_labels(class_labels.strip() or None)
        report = compute_lulc_diff(
            before_p,
            after_p,
            work_dir,
            class_labels=labels_map,
            title=title.strip() or None,
            page_size=page_size,
            orientation=orientation,
            dpi=200,
            preview=True,
            html=bool(export_html),
        )
    except Exception:
        _remove_workdir(work_dir)
        raise

    out_files = report.get("output_files", {})
    sm = report["summary"]
    ha_part = (
        f" · **Changed Area:** `{sm['changed_area_ha']:,.2f} / {sm['valid_area_ha']:,.2f} ha`"
        if sm.get("valid_area_ha") is not None
        else ""
    )
    summary_md = (
        f"**Overlap:** `{sm['valid_overlap_pixels']:,} px` · "
        f"**Changed:** `{sm['changed_pixels']:,} px ({sm['change_percent']:.2f}%)` · "
        f"**Persistence:** `{sm['persistence_percent']:.2f}%`{ha_part}"
        + (" *(auto-aligned After grid to Before)*" if report.get("aligned_after") else "")
    )
    rows = [
        [
            r["from_class_id"],
            r["from_class_name"],
            r["to_class_id"],
            r["to_class_name"],
            "Yes" if r["changed"] else "No",
            r["pixels"],
            r["percent"],
            r["area_ha"],
            r["area_km2"],
        ]
        for r in report.get("transitions", [])
    ]
    return (
        out_files.get("change_preview"),
        out_files.get("change_geotiff"),
        out_files.get("diff_matrix_csv"),
        out_files.get("diff_report_json"),
        out_files.get("change_html"),
        rows,
        summary_md,
        report,
    )


def run_stats_space(
    lulc_input: Any,
    zones_input: Any,
    *,
    zone_field: str = "",
    class_labels: str = "",
) -> tuple[str | None, str | None, list[list[Any]], str, dict[str, Any]]:
    """Run O(1)-RAM zonal statistics by polygon GeoJSON in an isolated temporary folder."""
    lulc_p = _normalize_file_path(lulc_input)
    zones_p = _normalize_file_path(zones_input)
    work_dir = _create_request_workdir("zonal")
    out_csv = work_dir / f"{lulc_p.stem}_zonal.csv"
    out_json = work_dir / f"{lulc_p.stem}_zonal.json"

    try:
        labels_map = _parse_class_labels(class_labels.strip() or None)
        summary = compute_zonal_stats(
            lulc_p,
            zones_p,
            out_csv,
            zone_field=zone_field.strip() or None,
            json_out=out_json,
            class_labels=labels_map,
        )
    except Exception:
        _remove_workdir(work_dir)
        raise

    rows = [
        [
            r["zone_id"],
            r["zone_name"],
            r["class_id"],
            r["class_name"],
            r["pixels"],
            r["percent"],
            r["area_ha"],
            r["area_km2"],
        ]
        for r in summary.get("rows", [])
    ]
    total_px = sum(z.get("valid_pixels", 0) for z in summary.get("zones", []))
    summary_md = (
        f"**Zones Processed:** `{summary['zone_count']}` · "
        f"**Total Valid Pixels:** `{total_px:,}` · "
        f"**Rows:** `{len(rows)}`"
    )
    out_files = summary.get("output_files", {})
    return (
        out_files.get("zonal_csv"),
        out_files.get("zonal_json"),
        rows,
        summary_md,
        summary,
    )


def _gradio_run_diff(
    before_f: Any,
    after_f: Any,
    labels: str,
    title: str,
    ps: str,
    ori: str,
    html_on: bool,
) -> tuple[str | None, str | None, str | None, str | None, str | None, list[list[Any]], str, dict[str, Any]]:
    return run_diff_space(
        before_f,
        after_f,
        class_labels=labels,
        title=title,
        page_size=ps,
        orientation=ori,
        export_html=bool(html_on),
    )


def _gradio_run_stats(
    lulc_f: Any,
    zones_f: Any,
    z_field: str,
    labels: str,
) -> tuple[str | None, str | None, list[list[Any]], str, dict[str, Any]]:
    return run_stats_space(
        lulc_f,
        zones_f,
        zone_field=z_field,
        class_labels=labels,
    )


def build_app() -> Any:
    """Construct the Gradio Blocks UI (imports gradio lazily for headless testing)."""
    import gradio as gr

    raster_exts = [".tif", ".tiff", ".vrt", ".jp2"]
    with gr.Blocks(title="LULCkit Studio", theme=gr.themes.Soft()) as demo:
        gr.Markdown(
            "# LULCkit Studio\n"
            "Upload any optical (RGB / Sentinel-2 / Landsat) or pre-classified categorical `.tif` / `.tiff` / `.jp2` "
            "to generate Cloud-Optimized LULC GeoTIFFs, publication print maps, spectral indices, and area analytics."
        )

        with gr.Tab("LULC Map Generator"):
            with gr.Row():
                with gr.Column(scale=1):
                    map_file = gr.File(label="Upload GeoTIFF / JP2 / VRT", file_types=raster_exts)
                    map_model = gr.Dropdown(["auto", "categorical", "rgb-fast", "rgb-oem", "s2-dw"], value="auto", label="Model")
                    with gr.Accordion("Hugging Face Model & Quality Options", open=False):
                        map_hf_model = gr.Textbox(
                            label="Custom Hugging Face Model ID (optional)",
                            placeholder="e.g. nvidia/segformer-b2-finetuned-ade-512-512",
                        )
                        map_rgb_bands = gr.Textbox(
                            label="Custom RGB Bands (1-based, optional)",
                            placeholder="e.g. 4,3,2",
                        )
                        with gr.Row():
                            map_tta = gr.Checkbox(value=False, label="4-Way TTA (sharper edges)")
                            map_sieve = gr.Number(value=0, precision=0, label="Speckle Sieve (min px, 0=off)")
                    map_title = gr.Textbox(label="Map Title (optional)", placeholder="Boro Area Mapping for Bogura - 2026")
                    map_palette = gr.Dropdown(
                        [
                            "arcgis-crop",
                            "default",
                            "esa-worldcover",
                            "esri-lulc",
                            "dynamic-world",
                            "nlcd",
                            "corine",
                            "qgis-spectral",
                            "arcgis-topo",
                            "urban-heat",
                            "hydrology",
                            "ag-phenology",
                            "vivid",
                            "earth",
                            "pastel",
                            "colorblind",
                        ],
                        value="arcgis-crop",
                        label="Palette",
                    )
                    map_labels = gr.Textbox(label="Class Labels (id:Name,...)", placeholder="0:Non Boro,1:Early Boro,2:Late Boro")
                    map_colors = gr.Textbox(label="Class Colors (id:#RRGGBB,...)", placeholder="0:#FFFFFF,1:#38A800,2:#E60000")
                    map_nodata = gr.Textbox(label="Extra Nodata Integer (optional)")
                    with gr.Row():
                        map_page = gr.Dropdown(["a4", "a5", "a3", "letter", "legal", "square"], value="a4", label="Page Size")
                        map_ori = gr.Dropdown(["auto", "landscape", "portrait"], value="auto", label="Orientation")
                    with gr.Row():
                        map_arrow = gr.Dropdown(["compass", "classic", "fancy", "minimal", "none"], value="compass", label="North Arrow")
                        map_scale = gr.Dropdown(["arcgis", "alternating", "simple", "none"], value="arcgis", label="Scale Bar")
                    with gr.Row():
                        map_grid = gr.Checkbox(value=True, label="X/Y Coordinate Axes")
                        map_html = gr.Checkbox(value=True, label="Export MapLibre HTML")
                        map_vec = gr.Checkbox(value=False, label="Export Vector GeoJSON")
                    map_btn = gr.Button("Generate LULC Map", variant="primary")

                with gr.Column(scale=2):
                    out_preview = gr.Image(label="Publication Map Preview", type="filepath")
                    with gr.Row():
                        out_tif = gr.File(label="LULC GeoTIFF (COG)")
                        out_csv = gr.File(label="Summary CSV")
                        out_json_file = gr.File(label="Report JSON")
                        out_html = gr.File(label="Interactive HTML Map")
                    out_table = gr.Dataframe(
                        headers=["ID", "Class Name", "Hex", "Pixels", "Share (%)", "Area (ha)", "Area (km²)"],
                        label="Class Area Breakdown",
                    )
                    out_report = gr.JSON(label="Metadata & Inference Report")

            map_btn.click(
                fn=_gradio_run_map,
                inputs=[
                    map_file, map_model, map_hf_model, map_rgb_bands, map_tta, map_sieve,
                    map_title, map_palette, map_labels, map_colors, map_nodata,
                    map_page, map_ori, map_arrow, map_scale, map_grid, map_html, map_vec,
                ],
                outputs=[out_preview, out_tif, out_csv, out_json_file, out_html, out_table, out_report],
            )

        with gr.Tab("Bands & Spectral Indices"):
            with gr.Row():
                with gr.Column(scale=1):
                    b_file = gr.File(label="Upload Optical GeoTIFF / JP2", file_types=raster_exts)
                    b_mode = gr.Radio(
                        [
                            "Spectral Index",
                            "Optical Composite",
                            "Custom 3-Band RGB",
                            "Single Band",
                            "Multi-Band Subset COG",
                            "Visual 8-bit RGB COG",
                        ],
                        value="Spectral Index",
                        label="Operation",
                    )
                    b_index = gr.Dropdown(["ndvi", "ndwi", "mndwi", "ndbi", "savi", "evi", "nbr"], value="ndvi", label="Spectral Index")
                    b_comp = gr.Dropdown(["true-color", "false-color-nir", "agriculture", "swir"], value="false-color-nir", label="Optical Composite")
                    b_rgb = gr.Textbox(value="1,2,3", label="Bands (3 for RGB, or comma-separated for Multi-Band Subset)")
                    b_single = gr.Number(value=1, precision=0, label="Single Band Index (1-based)")
                    b_cmap = gr.Dropdown(
                        [
                            "auto",
                            "RdYlGn",
                            "Blues",
                            "RdBu",
                            "viridis",
                            "plasma",
                            "inferno",
                            "magma",
                            "turbo",
                            "terrain",
                            "Spectral",
                            "BrBG",
                            "YlOrRd",
                            "gray",
                        ],
                        value="auto",
                        label="Colormap",
                    )
                    b_title = gr.Textbox(label="Map Title (optional)")
                    b_page = gr.Dropdown(["a4", "a5", "a3", "letter", "square"], value="a4", label="Page Size")
                    b_btn = gr.Button("Process Bands", variant="primary")
                with gr.Column(scale=2):
                    b_preview = gr.Image(label="Rendered Output", type="filepath")
                    b_tif = gr.File(label="Output GeoTIFF (COG)")
                    b_msg = gr.Markdown()

            b_btn.click(
                fn=_gradio_run_bands,
                inputs=[b_file, b_mode, b_index, b_comp, b_rgb, b_single, b_cmap, b_title, b_page],
                outputs=[b_preview, b_tif, b_msg],
            )

        with gr.Tab("Change Detection (Diff)"):
            with gr.Row():
                with gr.Column(scale=1):
                    d_before = gr.File(label="Before Classified GeoTIFF (t1)", file_types=raster_exts)
                    d_after = gr.File(label="After Classified GeoTIFF (t2)", file_types=raster_exts)
                    d_labels = gr.Textbox(
                        label="Class Labels (id:Name,... optional)",
                        placeholder="1:Forest,2:Cropland,3:Built-up",
                    )
                    d_title = gr.Textbox(label="Map Title (optional)", placeholder="LULC Change 2020 -> 2025")
                    with gr.Row():
                        d_page = gr.Dropdown(["a4", "a5", "a3", "letter", "square"], value="a4", label="Page Size")
                        d_ori = gr.Dropdown(["auto", "landscape", "portrait"], value="auto", label="Orientation")
                    d_html_on = gr.Checkbox(value=True, label="Export Interactive MapLibre HTML")
                    d_btn = gr.Button("Run Change Detection", variant="primary")
                with gr.Column(scale=2):
                    d_md = gr.Markdown()
                    d_preview = gr.Image(label="Change Map Preview", type="filepath")
                    with gr.Row():
                        d_tif = gr.File(label="Change GeoTIFF")
                        d_csv = gr.File(label="Transition Matrix CSV")
                        d_json_f = gr.File(label="Diff Report JSON")
                        d_html_f = gr.File(label="Interactive HTML")
                    d_table = gr.Dataframe(
                        headers=[
                            "From ID",
                            "From Class",
                            "To ID",
                            "To Class",
                            "Changed",
                            "Pixels",
                            "Share (%)",
                            "Area (ha)",
                            "Area (km²)",
                        ],
                        label="LULC Transition Matrix",
                    )
                    d_json = gr.JSON(label="Full Diff Report")

            d_btn.click(
                fn=_gradio_run_diff,
                inputs=[d_before, d_after, d_labels, d_title, d_page, d_ori, d_html_on],
                outputs=[d_preview, d_tif, d_csv, d_json_f, d_html_f, d_table, d_md, d_json],
            )

        with gr.Tab("Zonal Stats (Polygon)"):
            with gr.Row():
                with gr.Column(scale=1):
                    z_lulc = gr.File(label="Classified LULC GeoTIFF", file_types=raster_exts)
                    z_zones = gr.File(label="Zones GeoJSON (.geojson / .json)", file_types=[".geojson", ".json"])
                    z_field = gr.Textbox(label="Zone Name Property Field (optional)", placeholder="e.g. name or DISTRICT")
                    z_labels = gr.Textbox(
                        label="Class Labels (id:Name,... optional)",
                        placeholder="1:Forest,2:Cropland,3:Built-up",
                    )
                    z_btn = gr.Button("Compute Zonal Statistics", variant="primary")
                with gr.Column(scale=2):
                    z_md = gr.Markdown()
                    with gr.Row():
                        z_csv = gr.File(label="Zonal Stats CSV")
                        z_json_f = gr.File(label="Zonal Stats JSON")
                    z_table = gr.Dataframe(
                        headers=[
                            "Zone ID",
                            "Zone Name",
                            "Class ID",
                            "Class Name",
                            "Pixels",
                            "Share (%)",
                            "Area (ha)",
                            "Area (km²)",
                        ],
                        label="Per-Polygon Class Breakdown",
                    )
                    z_json = gr.JSON(label="Zonal Summary JSON")

            z_btn.click(
                fn=_gradio_run_stats,
                inputs=[z_lulc, z_zones, z_field, z_labels],
                outputs=[z_csv, z_json_f, z_table, z_md, z_json],
            )

        with gr.Tab("TIFF Inspector"):
            ins_file = gr.File(label="Upload TIFF / GeoTIFF / JP2 / VRT", file_types=raster_exts)
            ins_btn = gr.Button("Inspect Metadata & Bands", variant="primary")
            ins_md = gr.Markdown()
            ins_json = gr.JSON(label="Full Geospatial JSON Profile")
            ins_btn.click(fn=run_inspect_space, inputs=[ins_file], outputs=[ins_md, ins_json])

    return demo


if __name__ == "__main__":
    build_app().launch()
