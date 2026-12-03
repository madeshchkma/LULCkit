"""Multi-temporal LULC change detection, transition matrix, and change-map export."""

from __future__ import annotations

import csv
import json
import warnings
from pathlib import Path
from typing import Any

import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.errors import NotGeoreferencedWarning
from rasterio.warp import reproject
from rasterio.windows import Window
from rich.console import Console
from rich.table import Table

from lulckit import __version__
from lulckit.bands import _build_raster_overviews
from lulckit.cartography import (
    draw_north_arrow,
    draw_scale_bar,
    export_interactive_html,
    resolve_page_figsize,
)
from lulckit.geo import compute_row_pixel_areas_m2
from lulckit.inspect import TiffProfile, inspect_tiff
from lulckit.models.base import NODATA_VALUE, BaseLULCModel, ClassSpec
from lulckit.tiling import write_gdal_category_aux_xml


_DEFAULT_CLASS_PALETTE: tuple[tuple[int, int, int], ...] = (
    (37, 99, 235),
    (21, 128, 61),
    (234, 179, 8),
    (220, 38, 38),
    (124, 58, 237),
    (8, 145, 178),
    (234, 88, 12),
    (100, 116, 139),
)
_TRANSITION_PALETTE: tuple[tuple[int, int, int], ...] = (
    (220, 38, 38),
    (245, 158, 11),
    (2, 132, 199),
    (124, 58, 237),
    (5, 150, 105),
    (219, 39, 119),
)
_TRANSITION_OTHER_RGB: tuple[int, int, int] = (71, 85, 105)


def _read_embedded_colormap(src: Any, band_idx: int) -> dict[int, tuple[int, int, int]]:
    try:
        cmap = src.colormap(band_idx)
    except Exception:
        return {}
    out: dict[int, tuple[int, int, int]] = {}
    for cid, rgba in cmap.items():
        if int(cid) >= NODATA_VALUE:
            continue
        r, g, b = int(rgba[0]), int(rgba[1]), int(rgba[2])
        if (r, g, b) != (0, 0, 0):
            out[int(cid)] = (r, g, b)
    return out


def _render_diff_publication_figure(
    *,
    before_path: Path,
    after_path: Path,
    prof_before: TiffProfile,
    before_band: int,
    after_band: int,
    grids_match: bool,
    after_nodata: float | int | None,
    transitions: list[dict[str, Any]],
    class_net_change: list[dict[str, Any]],
    merged_names: dict[int, str],
    valid_total: int,
    changed_total: int,
    persistence_pct: float,
    change_pct: float,
    total_valid_ha: float | None,
    changed_ha: float | None,
    output_path: Path,
    map_title: str,
    arrow_style: str,
    arrow_pos: str,
    scalebar_style: str,
    dpi: int,
    page_size: str,
    orientation: str,
) -> None:
    """Render a 3-panel publication change-detection figure with legend & gain/loss bars."""
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.gridspec import GridSpec
    from matplotlib.patches import FancyBboxPatch, Rectangle
    from matplotlib.ticker import FuncFormatter

    max_dim = 1024
    scale = min(1.0, max_dim / float(max(prof_before.width, prof_before.height, 1)))
    out_w = max(1, int(round(prof_before.width * scale)))
    out_h = max(1, int(round(prof_before.height * scale)))

    cmap_colors: dict[int, tuple[int, int, int]] = {}
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", NotGeoreferencedWarning)
        with rasterio.open(before_path) as src_b, rasterio.open(after_path) as src_a:
            cmap_colors.update(_read_embedded_colormap(src_a, after_band))
            cmap_colors.update(_read_embedded_colormap(src_b, before_band))

            b_arr = src_b.read(before_band, out_shape=(out_h, out_w), resampling=Resampling.nearest).astype(np.int32)
            b_mask = src_b.read_masks(before_band, out_shape=(out_h, out_w), resampling=Resampling.nearest) > 0
            b_ok = b_mask & (b_arr != NODATA_VALUE) & (b_arr >= 0)

            if grids_match:
                a_arr = src_a.read(after_band, out_shape=(out_h, out_w), resampling=Resampling.nearest).astype(np.int32)
                a_mask = src_a.read_masks(after_band, out_shape=(out_h, out_w), resampling=Resampling.nearest) > 0
                a_ok = a_mask & (a_arr != NODATA_VALUE) & (a_arr >= 0)
            else:
                preview_transform = src_b.transform * src_b.transform.scale(
                    src_b.width / float(out_w),
                    src_b.height / float(out_h),
                )
                a_arr = np.full((out_h, out_w), NODATA_VALUE, dtype=np.int32)
                reproject(
                    source=rasterio.band(src_a, after_band),
                    destination=a_arr,
                    src_transform=src_a.transform,
                    src_crs=src_a.crs,
                    src_nodata=after_nodata,
                    dst_transform=preview_transform,
                    dst_crs=src_b.crs,
                    dst_nodata=NODATA_VALUE,
                    resampling=Resampling.nearest,
                )
                a_ok = (a_arr != NODATA_VALUE) & (a_arr >= 0)

    seen_ids = sorted(
        {
            *(int(v) for v in np.unique(b_arr[b_ok]).tolist()),
            *(int(v) for v in np.unique(a_arr[a_ok]).tolist()),
            *(int(c["class_id"]) for c in class_net_change),
        }
    )
    class_rgb: dict[int, tuple[int, int, int]] = {}
    for idx, cid in enumerate(seen_ids):
        class_rgb[cid] = cmap_colors.get(cid, _DEFAULT_CLASS_PALETTE[idx % len(_DEFAULT_CLASS_PALETTE)])

    img_a = np.full((out_h, out_w, 4), (248, 250, 252, 0), dtype=np.uint8)
    img_b = np.full((out_h, out_w, 4), (248, 250, 252, 0), dtype=np.uint8)
    img_c = np.full((out_h, out_w, 4), (248, 250, 252, 0), dtype=np.uint8)

    for cid, rgb in class_rgb.items():
        m_a = b_ok & (b_arr == cid)
        if np.any(m_a):
            img_a[m_a] = (*rgb, 255)
        m_b = a_ok & (a_arr == cid)
        if np.any(m_b):
            img_b[m_b] = (*rgb, 255)

    overlap = b_ok & a_ok
    persist = overlap & (b_arr == a_arr)
    for cid, rgb in class_rgb.items():
        m_p = persist & (b_arr == cid)
        if np.any(m_p):
            img_c[m_p] = (
                int(round(rgb[0] * 0.22 + 241 * 0.78)),
                int(round(rgb[1] * 0.22 + 245 * 0.78)),
                int(round(rgb[2] * 0.22 + 249 * 0.78)),
                255,
            )

    top_changed = [t for t in transitions if t["changed"]][:6]
    trans_rgb: dict[tuple[int, int], tuple[int, int, int]] = {
        (int(t["from_class_id"]), int(t["to_class_id"])): _TRANSITION_PALETTE[idx]
        for idx, t in enumerate(top_changed)
    }
    changed_mask = overlap & (b_arr != a_arr)
    if np.any(changed_mask):
        img_c[changed_mask] = (*_TRANSITION_OTHER_RGB, 255)
        for (fid, tid), rgb in trans_rgb.items():
            m_t = changed_mask & (b_arr == fid) & (a_arr == tid)
            if np.any(m_t):
                img_c[m_t] = (*rgb, 255)

    if prof_before.is_georeferenced and prof_before.bounds_native:
        left, bottom, right, top = prof_before.bounds_native
    else:
        left, bottom, right, top = 0.0, 0.0, float(prof_before.width), float(prof_before.height)
    dx = max(right - left, 1e-9)
    dy = max(top - bottom, 1e-9)

    fig_w, fig_h = resolve_page_figsize(
        page_size=page_size,
        orientation="landscape" if orientation == "auto" else orientation,
        raster_aspect=1.50,
        default_landscape=True,
    )
    font_scale = max(0.76, min(1.15, fig_w / 11.69))

    fig = plt.figure(figsize=(fig_w, fig_h), dpi=dpi, facecolor="white")
    gs_top = GridSpec(
        1,
        3,
        figure=fig,
        left=0.075,
        right=0.975,
        top=0.845,
        bottom=0.39,
        wspace=0.14,
    )
    gs_bot = GridSpec(
        1,
        2,
        figure=fig,
        width_ratios=[1.42, 1.0],
        left=0.03,
        right=0.975,
        top=0.325,
        bottom=0.065,
        wspace=0.28,
    )

    # Header Title, Metadata Subtitle & KPI Pill
    fig.text(
        0.03,
        0.962,
        map_title,
        fontsize=14.5 * font_scale,
        fontweight="bold",
        color="#0f172a",
        ha="left",
        va="top",
    )
    crs_lbl = f"EPSG:{prof_before.crs_epsg}" if prof_before.crs_epsg else ("Projected" if prof_before.crs_is_projected else "Local Grid")
    gsd_lbl = f"{prof_before.gsd_meters[0]:.1f} m/px" if prof_before.gsd_meters else "Unprojected"
    ov_lbl = (
        f"Overlap: {total_valid_ha:,.1f} ha ({valid_total:,} px)"
        if total_valid_ha is not None
        else f"Overlap: {valid_total:,} px"
    )
    fig.text(
        0.03,
        0.922,
        f"{crs_lbl}  ·  {gsd_lbl}  ·  {ov_lbl}",
        fontsize=9.2 * font_scale,
        color="#475569",
        ha="left",
        va="top",
    )
    kpi_txt = (
        f"Changed: {change_pct:.2f}% ({changed_ha:,.1f} ha)"
        if changed_ha is not None
        else f"Changed: {change_pct:.2f}% ({changed_total:,} px)"
    )
    fig.text(
        0.975,
        0.946,
        kpi_txt,
        fontsize=9.5 * font_scale,
        fontweight="bold",
        color="#b91c1c",
        ha="right",
        va="center",
        bbox={"boxstyle": "round,pad=0.45", "facecolor": "#fef2f2", "edgecolor": "#fca5a5", "linewidth": 1.0},
    )

    axes = [fig.add_subplot(gs_top[0, c]) for c in range(3)]
    panel_meta = [
        (img_a, f"A · Before (t1): {before_path.stem[:24]}"),
        (img_b, f"B · After (t2): {after_path.stem[:24]}"),
        (img_c, f"C · Transitions ({change_pct:.1f}% Changed)"),
    ]
    is_proj_geo = bool(prof_before.is_georeferenced and prof_before.crs_is_projected)
    is_geog = bool(prof_before.is_georeferenced and prof_before.crs_is_geographic)

    for idx, (ax, (img, p_title)) in enumerate(zip(axes, panel_meta)):
        ax.set_facecolor("#f8fafc")
        ax.imshow(img, extent=[left, right, bottom, top], aspect="equal", origin="upper", interpolation="nearest")
        ax.set_xlim(left - 0.02 * dx, right + 0.02 * dx)
        ax.set_ylim(bottom - 0.14 * dy, top + 0.03 * dy)
        ax.set_title(p_title, fontsize=10.2 * font_scale, fontweight="bold", color="#0f172a", pad=7)

        if prof_before.is_georeferenced:
            if is_proj_geo:
                ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:,.0f}"))
                ax.yaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:,.0f}"))
                ax.set_xlabel("Easting (m)", fontsize=8.0 * font_scale, color="#475569", labelpad=3)
                if idx == 0:
                    ax.set_ylabel("Northing (m)", fontsize=8.2 * font_scale, color="#475569", labelpad=4)
            elif is_geog:
                ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:.2f}°"))
                ax.yaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:.2f}°"))
                ax.set_xlabel("Longitude (°)", fontsize=8.0 * font_scale, color="#475569", labelpad=3)
                if idx == 0:
                    ax.set_ylabel("Latitude (°)", fontsize=8.2 * font_scale, color="#475569", labelpad=4)
        else:
            ax.set_xlabel("Column (px)", fontsize=8.0 * font_scale, color="#475569", labelpad=3)
            if idx == 0:
                ax.set_ylabel("Row (px)", fontsize=8.2 * font_scale, color="#475569", labelpad=4)

        ax.locator_params(axis="x", nbins=4)
        ax.locator_params(axis="y", nbins=5)
        ax.tick_params(
            labelsize=7.5 * font_scale,
            labelleft=(idx == 0),
            left=(idx == 0),
            bottom=True,
            top=False,
            right=False,
            colors="#334155",
        )
        ax.grid(True, linestyle="--", linewidth=0.45, alpha=0.30, color="#64748b")
        for spine in ax.spines.values():
            spine.set_edgecolor("#334155")
            spine.set_linewidth(1.0)

    draw_north_arrow(
        axes[2],
        style=arrow_style,
        pos=arrow_pos,
        box_w_frac=0.17,
        box_h_frac=0.17,
        font_scale=0.80 * font_scale,
    )
    draw_scale_bar(
        axes[2],
        prof_before,
        (left, bottom, right, top),
        style=scalebar_style,
        y_bar=bottom - 0.105 * dy,
        center_x=left + 0.50 * dx,
        bar_height=0.020 * dy,
        font_scale=0.72 * font_scale,
    )

    # Bottom-Left Card: 2-Column Legend (LULC Classes + Top Transitions)
    ax_leg = fig.add_subplot(gs_bot[0, 0])
    ax_leg.set_xlim(0, 1)
    ax_leg.set_ylim(0, 1)
    ax_leg.axis("off")
    ax_leg.add_patch(
        FancyBboxPatch(
            (0.0, 0.0),
            1.0,
            1.0,
            boxstyle="round,pad=0.0,rounding_size=0.025",
            facecolor="#f8fafc",
            edgecolor="#cbd5e1",
            linewidth=1.0,
            clip_on=False,
        )
    )
    ax_leg.text(0.025, 0.91, "Land Cover Classes & Major Transitions", fontsize=10.2 * font_scale, fontweight="bold", color="#0f172a", va="top")
    ax_leg.text(0.025, 0.79, "LULC CLASSES (PANELS A & B)", fontsize=7.8 * font_scale, fontweight="bold", color="#475569", va="top")
    ax_leg.text(0.365, 0.79, "SPATIAL TRANSITIONS (PANEL C)", fontsize=7.8 * font_scale, fontweight="bold", color="#475569", va="top")

    for i, cid in enumerate(seen_ids[:8]):
        ry = 0.67 - i * 0.082
        c_hex = "#{:02x}{:02x}{:02x}".format(*class_rgb[cid])
        ax_leg.add_patch(Rectangle((0.025, ry - 0.022), 0.026, 0.048, facecolor=c_hex, edgecolor="#334155", linewidth=0.7))
        cname = merged_names.get(cid, f"Class {cid}")
        ax_leg.text(0.062, ry + 0.002, f"{cid}: {cname[:20]}", fontsize=8.3 * font_scale, color="#1e293b", va="center")

    trans_rows: list[tuple[str, str, str]] = []
    for t in top_changed:
        rgb = trans_rgb[(int(t["from_class_id"]), int(t["to_class_id"]))]
        hex_c = "#{:02x}{:02x}{:02x}".format(*rgb)
        stat_s = f"{t['percent']:.1f}% ({t['area_ha']:,.1f} ha)" if t["area_ha"] is not None else f"{t['percent']:.1f}% ({t['pixels']:,} px)"
        trans_rows.append((hex_c, f"{t['from_class_name']} → {t['to_class_name']}", stat_s))
    all_changed = [t for t in transitions if t["changed"]]
    if len(all_changed) > len(top_changed):
        rest = all_changed[len(top_changed) :]
        r_pct = sum(float(r["percent"]) for r in rest)
        r_ha = sum(float(r["area_ha"] or 0.0) for r in rest)
        r_stat = f"{r_pct:.1f}% ({r_ha:,.1f} ha)" if total_valid_ha is not None else f"{r_pct:.1f}%"
        trans_rows.append(("#{:02x}{:02x}{:02x}".format(*_TRANSITION_OTHER_RGB), "Other transitions", r_stat))
    p_ha = (total_valid_ha - (changed_ha or 0.0)) if total_valid_ha is not None else None
    p_stat = f"{persistence_pct:.1f}% ({p_ha:,.1f} ha)" if p_ha is not None else f"{persistence_pct:.1f}%"
    trans_rows.append(("#d7dee6", "No Change / Persistence", p_stat))

    for i, (hex_c, label_s, stat_s) in enumerate(trans_rows[:8]):
        ry = 0.67 - i * 0.082
        ax_leg.add_patch(Rectangle((0.365, ry - 0.022), 0.026, 0.048, facecolor=hex_c, edgecolor="#334155", linewidth=0.7))
        ax_leg.text(0.402, ry + 0.002, label_s[:30], fontsize=8.1 * font_scale, fontweight="semibold", color="#0f172a", va="center")
        ax_leg.text(0.975, ry + 0.002, stat_s, fontsize=7.8 * font_scale, color="#475569", ha="right", va="center")

    # Bottom-Right Card: Net Class Change (Gain / Loss Diverging Horizontal Bar Chart)
    ax_bar = fig.add_subplot(gs_bot[0, 1])
    use_ha = any(r["net_area_ha"] is not None for r in class_net_change)
    unit_lbl = "Hectares" if use_ha else "Pixels"
    ax_bar.set_title(f"Net Class Change ({unit_lbl} · Gain vs. Loss)", fontsize=9.8 * font_scale, fontweight="bold", color="#0f172a", pad=7)
    bar_rows = list(reversed(class_net_change[:8]))
    if bar_rows:
        y_pos = np.arange(len(bar_rows), dtype=float)
        vals = [float(r["net_area_ha"] if use_ha else r["net_pixels"]) for r in bar_rows]
        max_abs = max([abs(v) for v in vals] + [1.0])
        colors_b = ["#16a34a" if v >= 0 else "#dc2626" for v in vals]
        ax_bar.barh(y_pos, vals, height=0.56, color=colors_b, edgecolor="#1e293b", linewidth=0.5, zorder=3)
        ax_bar.axvline(0.0, color="#334155", linewidth=1.2, zorder=4)
        ax_bar.set_yticks(y_pos)
        ax_bar.set_yticklabels([f"{r['class_id']}: {r['class_name'][:13]}" for r in bar_rows], fontsize=8.0 * font_scale, color="#1e293b")
        ax_bar.set_xlim(-max_abs * 1.42, max_abs * 1.42)
        ax_bar.grid(axis="x", linestyle="--", linewidth=0.5, alpha=0.4, color="#94a3b8", zorder=1)
        for yp, v in zip(y_pos, vals):
            v_str = f"{v:+,.1f} ha" if use_ha else f"{int(round(v)):+,} px"
            offset = max_abs * 0.045
            ax_bar.text(
                v + offset if v >= 0 else v - offset,
                yp,
                v_str,
                va="center",
                ha="left" if v >= 0 else "right",
                fontsize=7.6 * font_scale,
                fontweight="bold",
                color="#15803d" if v > 0 else ("#b91c1c" if v < 0 else "#64748b"),
            )
    ax_bar.tick_params(axis="x", labelsize=7.5 * font_scale, colors="#475569")
    for spine_name in ("top", "right"):
        ax_bar.spines[spine_name].set_visible(False)
    for spine_name in ("bottom", "left"):
        ax_bar.spines[spine_name].set_edgecolor("#cbd5e1")

    fig.text(
        0.03,
        0.015,
        f"LULCkit v{__version__} · Nearest-Neighbor Grid Alignment · {prof_before.width:,} × {prof_before.height:,} px",
        fontsize=7.8 * font_scale,
        color="#64748b",
        ha="left",
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    save_kwargs: dict[str, Any] = {"facecolor": "white"}
    if output_path.suffix.lower() in {".png", ".jpg", ".jpeg", ".tif", ".tiff"}:
        save_kwargs["dpi"] = dpi
    fig.savefig(output_path, **save_kwargs)
    plt.close(fig)


class _ChangeMapModel(BaseLULCModel):
    """Static 2-class model metadata for binary persistence vs. change rasters."""

    name = "change-detection"
    description = "Multi-temporal LULC persistence vs. change map"
    expected_bands = 1
    optimal_gsd_m = "any"
    has_confidence = False
    classes = [
        ClassSpec(id=0, name="No Change / Persistence", color=(215, 222, 230)),
        ClassSpec(id=1, name="Changed", color=(220, 38, 38)),
    ]

    def predict_batch(self, tiles: np.ndarray) -> tuple[np.ndarray, np.ndarray]:  # pragma: no cover
        raise NotImplementedError("ChangeMapModel is metadata-only.")


def _extract_class_names(profile: TiffProfile, overrides: dict[int, str] | None = None) -> dict[int, str]:
    names: dict[int, str] = {}
    raw_json = profile.tags.get("lulc_classes_json")
    if raw_json:
        try:
            items = json.loads(raw_json)
            if isinstance(items, list):
                for item in items:
                    if isinstance(item, dict) and "id" in item and "name" in item:
                        names[int(item["id"])] = str(item["name"])
        except Exception:
            pass
    if overrides:
        names.update(overrides)
    return names


def compute_lulc_diff(
    before_path: str | Path,
    after_path: str | Path,
    output_dir: str | Path,
    *,
    name: str | None = None,
    class_labels: dict[int, str] | None = None,
    title: str | None = None,
    page_size: str = "a4",
    orientation: str = "auto",
    arrow_style: str = "compass",
    arrow_pos: str = "top-right",
    scalebar_style: str = "arcgis",
    map_format: str = "png",
    dpi: int = 300,
    preview: bool = True,
    html: bool = False,
    window_size: int = 1024,
) -> dict[str, Any]:
    """Compute O(1)-RAM multi-temporal LULC transition matrix and change GeoTIFF."""
    before_p = Path(before_path)
    after_p = Path(after_path)
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    prof_before = inspect_tiff(before_p)
    prof_after = inspect_tiff(after_p)

    for label, prof in (("before", prof_before), ("after", prof_after)):
        if not prof.non_alpha_bands:
            raise ValueError(f"{label} raster has no non-alpha band: {prof.file_name}")
        binfo = prof.bands[prof.non_alpha_bands[0] - 1]
        if "int" not in binfo.dtype:
            raise ValueError(
                f"lulc diff requires classified integer GeoTIFFs; {label} band has dtype '{binfo.dtype}'."
            )

    before_band = prof_before.non_alpha_bands[0]
    after_band = prof_after.non_alpha_bands[0]
    stem = name.strip() if name and name.strip() else f"{before_p.stem}_vs_{after_p.stem}"
    map_title = title.strip() if title and title.strip() else f"LULC Change: {before_p.stem} -> {after_p.stem}"

    merged_names = _extract_class_names(prof_before)
    merged_names.update(_extract_class_names(prof_after))
    if class_labels:
        merged_names.update(class_labels)

    change_tif_path = out_dir / f"{stem}_change.tif"
    matrix_csv_path = out_dir / f"{stem}_diff_matrix.csv"
    report_json_path = out_dir / f"{stem}_diff_report.json"
    preview_path = (out_dir / f"{stem}_change_preview.{map_format}") if preview else None
    html_path = (out_dir / f"{stem}_change_map.html") if html else None

    change_model = _ChangeMapModel()
    colormap = {c.id: (c.color[0], c.color[1], c.color[2], 255) for c in change_model.classes}
    colormap[NODATA_VALUE] = (0, 0, 0, 0)

    trans_pixels: dict[tuple[int, int], int] = {}
    trans_area_m2: dict[tuple[int, int], float] = {}
    valid_total = 0
    nodata_total = 0
    unchanged_total = 0
    changed_total = 0
    unchanged_area_m2 = 0.0
    changed_area_m2 = 0.0

    with warnings.catch_warnings():
        warnings.simplefilter("ignore", NotGeoreferencedWarning)
        with rasterio.open(before_p) as src_before, rasterio.open(after_p) as src_after:
            width, height = src_before.width, src_before.height
            grids_match = (
                src_before.crs == src_after.crs
                and src_before.transform == src_after.transform
                and src_before.width == src_after.width
                and src_before.height == src_after.height
            )
            if not grids_match and (src_before.crs is None or src_after.crs is None):
                raise ValueError(
                    "Cannot align rasters with differing grids/extents when one or both lack a CRS."
                )

            row_areas_m2 = (
                compute_row_pixel_areas_m2(src_before.crs, src_before.transform, height, width)
                if src_before.crs is not None
                else None
            )
            is_projected = bool(src_before.crs is not None and src_before.crs.is_projected)
            after_nodata = src_after.nodatavals[after_band - 1]

            out_meta: dict[str, Any] = {
                "driver": "GTiff",
                "height": height,
                "width": width,
                "count": 1,
                "dtype": "uint8",
                "nodata": NODATA_VALUE,
                "compress": "deflate",
                "tiled": width >= 256 and height >= 256,
            }
            if out_meta["tiled"]:
                out_meta.update({"blockxsize": 256, "blockysize": 256})
            if src_before.crs is not None:
                out_meta["crs"] = src_before.crs
                out_meta["transform"] = src_before.transform

            with rasterio.open(change_tif_path, "w", **out_meta) as dst_change:
                dst_change.write_colormap(1, colormap)
                dst_change.set_band_description(1, "LULC_Change")
                dst_change.update_tags(
                    before_file=before_p.name,
                    after_file=after_p.name,
                    aligned_after=str(not grids_match).lower(),
                    created_by=f"lulckit/{__version__}",
                )

                step = max(64, int(window_size))
                for row_off in range(0, height, step):
                    h = min(step, height - row_off)
                    for col_off in range(0, width, step):
                        w = min(step, width - col_off)
                        win = Window(col_off, row_off, w, h)

                        b_raw = src_before.read(before_band, window=win)
                        b_valid = (src_before.read_masks(before_band, window=win) > 0) & (
                            b_raw != NODATA_VALUE
                        )

                        if grids_match:
                            a_raw = src_after.read(after_band, window=win)
                            a_valid = (src_after.read_masks(after_band, window=win) > 0) & (
                                a_raw != NODATA_VALUE
                            )
                        else:
                            a_raw = np.full((h, w), NODATA_VALUE, dtype=np.int32)
                            reproject(
                                source=rasterio.band(src_after, after_band),
                                destination=a_raw,
                                src_transform=src_after.transform,
                                src_crs=src_after.crs,
                                src_nodata=after_nodata,
                                dst_transform=src_before.window_transform(win),
                                dst_crs=src_before.crs,
                                dst_nodata=NODATA_VALUE,
                                resampling=Resampling.nearest,
                            )
                            a_valid = a_raw != NODATA_VALUE

                        valid = b_valid & a_valid
                        is_changed = b_raw != a_raw
                        change_tile = np.full((h, w), NODATA_VALUE, dtype=np.uint8)
                        change_tile[valid & (~is_changed)] = 0
                        change_tile[valid & is_changed] = 1
                        dst_change.write(change_tile, 1, window=win)

                        v_cnt = int(np.count_nonzero(valid))
                        valid_total += v_cnt
                        nodata_total += int(valid.size - v_cnt)
                        if v_cnt == 0:
                            continue

                        chg_cnt = int(np.count_nonzero(valid & is_changed))
                        unchanged_total += v_cnt - chg_cnt
                        changed_total += chg_cnt

                        b_vals = b_raw[valid].astype(np.int64)
                        a_vals = a_raw[valid].astype(np.int64)
                        packed = (b_vals << 32) | (a_vals & 0xFFFFFFFF)
                        uniq_codes, inv, counts = np.unique(
                            packed, return_inverse=True, return_counts=True
                        )

                        if row_areas_m2 is not None:
                            if is_projected:
                                pair_areas = counts.astype(np.float64) * float(row_areas_m2[0])
                            elif row_areas_m2.ndim == 2:
                                win_areas = row_areas_m2[
                                    row_off : row_off + h, col_off : col_off + w
                                ][valid]
                                pair_areas = np.bincount(inv, weights=win_areas)
                            else:
                                win_areas = np.broadcast_to(
                                    row_areas_m2[row_off : row_off + h, None], (h, w)
                                )[valid]
                                pair_areas = np.bincount(inv, weights=win_areas)
                        else:
                            pair_areas = None

                        for idx_u, code in enumerate(uniq_codes.tolist()):
                            from_id = int(code >> 32)
                            raw_to = int(code & 0xFFFFFFFF)
                            to_id = raw_to - 0x100000000 if raw_to >= 0x80000000 else raw_to
                            pair = (from_id, to_id)
                            trans_pixels[pair] = trans_pixels.get(pair, 0) + int(counts[idx_u])
                            if pair_areas is not None:
                                area_val = float(pair_areas[idx_u])
                                trans_area_m2[pair] = trans_area_m2.get(pair, 0.0) + area_val
                                if from_id == to_id:
                                    unchanged_area_m2 += area_val
                                else:
                                    changed_area_m2 += area_val

                _build_raster_overviews(dst_change, width, height, Resampling.nearest)

    write_gdal_category_aux_xml(change_tif_path, change_model.classes, band_desc="LULC_Change")

    has_area = prof_before.is_georeferenced and valid_total > 0 and bool(trans_area_m2)
    transitions: list[dict[str, Any]] = []
    class_ids_seen = sorted({cid for pair in trans_pixels for cid in pair})
    before_px_by_cls: dict[int, int] = {cid: 0 for cid in class_ids_seen}
    after_px_by_cls: dict[int, int] = {cid: 0 for cid in class_ids_seen}
    persist_px_by_cls: dict[int, int] = {cid: 0 for cid in class_ids_seen}
    before_m2_by_cls: dict[int, float] = {cid: 0.0 for cid in class_ids_seen}
    after_m2_by_cls: dict[int, float] = {cid: 0.0 for cid in class_ids_seen}

    for (from_id, to_id), px in sorted(trans_pixels.items(), key=lambda kv: (-kv[1], kv[0])):
        before_px_by_cls[from_id] += px
        after_px_by_cls[to_id] += px
        if from_id == to_id:
            persist_px_by_cls[from_id] += px

        pct = round((px / valid_total) * 100.0, 4) if valid_total > 0 else 0.0
        if has_area:
            a_m2 = round(float(trans_area_m2.get((from_id, to_id), 0.0)), 2)
            a_ha = round(a_m2 / 10_000.0, 4)
            a_km2 = round(a_m2 / 1_000_000.0, 6)
            before_m2_by_cls[from_id] += float(trans_area_m2.get((from_id, to_id), 0.0))
            after_m2_by_cls[to_id] += float(trans_area_m2.get((from_id, to_id), 0.0))
        else:
            a_m2 = a_ha = a_km2 = None

        transitions.append(
            {
                "from_class_id": from_id,
                "from_class_name": merged_names.get(from_id, f"Class {from_id}"),
                "to_class_id": to_id,
                "to_class_name": merged_names.get(to_id, f"Class {to_id}"),
                "changed": from_id != to_id,
                "pixels": px,
                "percent": pct,
                "area_m2": a_m2,
                "area_ha": a_ha,
                "area_km2": a_km2,
            }
        )

    class_net_change: list[dict[str, Any]] = []
    for cid in class_ids_seen:
        b_px = before_px_by_cls[cid]
        a_px = after_px_by_cls[cid]
        p_px = persist_px_by_cls[cid]
        loss_px = b_px - p_px
        gain_px = a_px - p_px
        net_px = a_px - b_px
        if has_area:
            b_ha = round(before_m2_by_cls[cid] / 10_000.0, 4)
            a_ha = round(after_m2_by_cls[cid] / 10_000.0, 4)
            net_ha = round((after_m2_by_cls[cid] - before_m2_by_cls[cid]) / 10_000.0, 4)
        else:
            b_ha = a_ha = net_ha = None
        class_net_change.append(
            {
                "class_id": cid,
                "class_name": merged_names.get(cid, f"Class {cid}"),
                "before_pixels": b_px,
                "after_pixels": a_px,
                "persistence_pixels": p_px,
                "loss_pixels": loss_px,
                "gain_pixels": gain_px,
                "net_pixels": net_px,
                "before_area_ha": b_ha,
                "after_area_ha": a_ha,
                "net_area_ha": net_ha,
            }
        )

    csv_fields = [
        "from_class_id",
        "from_class_name",
        "to_class_id",
        "to_class_name",
        "changed",
        "pixels",
        "percent",
        "area_m2",
        "area_ha",
        "area_km2",
    ]
    with matrix_csv_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=csv_fields)
        writer.writeheader()
        for row in transitions:
            writer.writerow(
                {
                    **row,
                    "area_m2": "" if row["area_m2"] is None else row["area_m2"],
                    "area_ha": "" if row["area_ha"] is None else row["area_ha"],
                    "area_km2": "" if row["area_km2"] is None else row["area_km2"],
                }
            )

    output_files: dict[str, str | None] = {
        "change_geotiff": str(change_tif_path),
        "diff_matrix_csv": str(matrix_csv_path),
        "diff_report_json": str(report_json_path),
        "change_preview": None,
        "change_html": None,
    }

    change_pct = round((changed_total / valid_total) * 100.0, 4) if valid_total > 0 else 0.0
    persistence_pct = round((unchanged_total / valid_total) * 100.0, 4) if valid_total > 0 else 0.0
    total_valid_ha = round((unchanged_area_m2 + changed_area_m2) / 10_000.0, 4) if has_area else None
    changed_ha = round(changed_area_m2 / 10_000.0, 4) if has_area else None
    unchanged_ha = round(unchanged_area_m2 / 10_000.0, 4) if has_area else None

    if preview_path is not None or html_path is not None:
        render_classes = [
            {
                "id": 0,
                "name": change_model.classes[0].name,
                "hex": change_model.classes[0].hex,
                "pixels": unchanged_total,
                "percent": persistence_pct,
                "area_ha": unchanged_ha,
            },
            {
                "id": 1,
                "name": change_model.classes[1].name,
                "hex": change_model.classes[1].hex,
                "pixels": changed_total,
                "percent": change_pct,
                "area_ha": changed_ha,
            },
        ]
        render_report = {
            "inference": {"display_name": stem},
            "geospatial": {
                "crs_epsg": prof_before.crs_epsg,
                "gsd_meters": prof_before.gsd_meters,
            },
            "lulc": {"classes": render_classes},
        }
        if preview_path is not None:
            _render_diff_publication_figure(
                before_path=before_p,
                after_path=after_p,
                prof_before=prof_before,
                before_band=before_band,
                after_band=after_band,
                grids_match=grids_match,
                after_nodata=after_nodata,
                transitions=transitions,
                class_net_change=class_net_change,
                merged_names=merged_names,
                valid_total=valid_total,
                changed_total=changed_total,
                persistence_pct=persistence_pct,
                change_pct=change_pct,
                total_valid_ha=total_valid_ha,
                changed_ha=changed_ha,
                output_path=preview_path,
                map_title=map_title,
                arrow_style=arrow_style,
                arrow_pos=arrow_pos,
                scalebar_style=scalebar_style,
                dpi=dpi,
                page_size=page_size,
                orientation=orientation,
            )
            output_files["change_preview"] = str(preview_path)
        if html_path is not None:
            written_html = export_interactive_html(
                lulc_tif_path=change_tif_path,
                profile=prof_before,
                model=change_model,
                report=render_report,
                output_path=html_path,
                title=map_title,
            )
            if written_html is not None:
                output_files["change_html"] = str(written_html)

    report = {
        "tool": {"name": "lulckit", "version": __version__},
        "before_file": str(before_p),
        "after_file": str(after_p),
        "aligned_after": not grids_match,
        "geospatial": {
            "is_georeferenced": prof_before.is_georeferenced,
            "crs_epsg": prof_before.crs_epsg,
            "gsd_meters": prof_before.gsd_meters,
            "width": prof_before.width,
            "height": prof_before.height,
        },
        "summary": {
            "valid_overlap_pixels": valid_total,
            "nodata_pixels": nodata_total,
            "unchanged_pixels": unchanged_total,
            "changed_pixels": changed_total,
            "persistence_percent": persistence_pct,
            "change_percent": change_pct,
            "valid_area_ha": total_valid_ha,
            "unchanged_area_ha": unchanged_ha,
            "changed_area_ha": changed_ha,
        },
        "transitions": transitions,
        "class_net_change": class_net_change,
        "output_files": {k: v for k, v in output_files.items() if v is not None},
    }
    report_json_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


def render_rich_diff_summary(report: dict[str, Any], console: Console) -> None:
    """Render concise Rich transition matrix and net class change summary."""
    sm = report["summary"]
    ha_str = (
        f" | Changed Area: {sm['changed_area_ha']:,.2f} / {sm['valid_area_ha']:,.2f} ha"
        if sm["valid_area_ha"] is not None
        else ""
    )
    console.print(
        f"[bold green]Change Detection Complete[/bold green] — "
        f"Overlap: {sm['valid_overlap_pixels']:,} px | Changed: {sm['changed_pixels']:,} px "
        f"({sm['change_percent']:.2f}%){ha_str}"
    )

    t_table = Table(title="LULC Transition Matrix")
    t_table.add_column("From", style="cyan")
    t_table.add_column("To", style="magenta")
    t_table.add_column("Changed")
    t_table.add_column("Pixels", justify="right")
    t_table.add_column("Share %", justify="right")
    t_table.add_column("Area (ha)", justify="right")
    for row in report["transitions"][:25]:
        t_table.add_row(
            f"{row['from_class_id']}: {row['from_class_name']}",
            f"{row['to_class_id']}: {row['to_class_name']}",
            "yes" if row["changed"] else "no",
            f"{row['pixels']:,}",
            f"{row['percent']:.2f}%",
            f"{row['area_ha']:,.2f}" if row["area_ha"] is not None else "-",
        )
    console.print(t_table)
