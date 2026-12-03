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
from lulckit.cartography import export_interactive_html, render_print_map
from lulckit.geo import compute_row_pixel_areas_m2
from lulckit.inspect import TiffProfile, inspect_tiff
from lulckit.models.base import NODATA_VALUE, BaseLULCModel, ClassSpec
from lulckit.tiling import write_gdal_category_aux_xml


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
            render_print_map(
                input_path=before_p,
                lulc_tif_path=change_tif_path,
                profile=prof_before,
                model=change_model,
                report=render_report,
                rgb_bands=[1, 1, 1],
                output_path=preview_path,
                layout="print",
                title=map_title,
                arrow_style=arrow_style,
                arrow_pos=arrow_pos,
                scalebar_style=scalebar_style,
                legend_areas=True,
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
