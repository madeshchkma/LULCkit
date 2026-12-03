"""Streaming O(1)-RAM zonal statistics by polygon GeoJSON over classified LULC GeoTIFFs."""

from __future__ import annotations

import csv
import json
import warnings
from pathlib import Path
from typing import Any

import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.errors import NotGeoreferencedWarning, WindowError
from rasterio.features import geometry_mask
from rasterio.windows import Window, from_bounds
from rich.console import Console
from rich.table import Table
from shapely.geometry import shape
from shapely.ops import transform as shapely_transform

from lulckit import __version__
from lulckit.geo import compute_row_pixel_areas_m2
from lulckit.inspect import TiffProfile, inspect_tiff
from lulckit.models.base import NODATA_VALUE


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


def _load_zone_features(
    zones_path: Path,
    target_crs_wkt: str | None,
    zone_field: str | None,
) -> list[tuple[str, str, Any]]:
    if not zones_path.is_file():
        raise FileNotFoundError(f"Zones GeoJSON file not found: {zones_path}")

    raw = json.loads(zones_path.read_text(encoding="utf-8"))
    raw_features: list[dict[str, Any]] = []
    if raw.get("type") == "FeatureCollection":
        raw_features = [f for f in raw.get("features", []) if isinstance(f, dict) and f.get("geometry")]
    elif raw.get("type") == "Feature":
        if raw.get("geometry"):
            raw_features = [raw]
    elif "coordinates" in raw or "geometries" in raw:
        raw_features = [{"type": "Feature", "properties": {}, "geometry": raw}]

    if not raw_features:
        raise ValueError(f"No polygon geometries found in {zones_path}")

    transformer: Transformer | None = None
    if target_crs_wkt:
        src_crs = "EPSG:4326"
        crs_obj = raw.get("crs")
        if isinstance(crs_obj, dict):
            name = crs_obj.get("properties", {}).get("name")
            if name:
                src_crs = str(name)
        transformer = Transformer.from_crs(src_crs, target_crs_wkt, always_xy=True)

    zones: list[tuple[str, str, Any]] = []
    for idx, feat in enumerate(raw_features, start=1):
        geom = shape(feat["geometry"])
        if geom.is_empty:
            continue
        if transformer is not None:
            geom = shapely_transform(transformer.transform, geom)
        if geom.is_empty:
            continue

        props = feat.get("properties") if isinstance(feat.get("properties"), dict) else {}
        raw_id = feat.get("id")
        zone_id = str(raw_id) if raw_id is not None and str(raw_id).strip() else str(idx)
        raw_name = props.get(zone_field) if zone_field else None
        zone_name = str(raw_name).strip() if raw_name is not None and str(raw_name).strip() else f"zone_{idx}"
        zones.append((zone_id, zone_name, geom))

    if not zones:
        raise ValueError(f"All geometries in {zones_path} were empty after loading.")
    return zones


def compute_zonal_stats(
    lulc_path: str | Path,
    zones_path: str | Path,
    output_csv: str | Path,
    *,
    zone_field: str | None = None,
    json_out: str | Path | None = None,
    class_labels: dict[int, str] | None = None,
    window_size: int = 2048,
) -> dict[str, Any]:
    """Compute O(1)-RAM windowed per-polygon LULC pixel counts and ground areas."""
    raster_p = Path(lulc_path)
    zones_p = Path(zones_path)
    csv_p = Path(output_csv)
    csv_p.parent.mkdir(parents=True, exist_ok=True)
    json_p = Path(json_out) if json_out is not None else None
    if json_p is not None:
        json_p.parent.mkdir(parents=True, exist_ok=True)

    profile = inspect_tiff(raster_p)
    if not profile.non_alpha_bands:
        raise ValueError(f"Input raster has no non-alpha band: {profile.file_name}")
    target_band = profile.non_alpha_bands[0]
    binfo = profile.bands[target_band - 1]
    if "int" not in binfo.dtype:
        raise ValueError(
            f"lulc stats requires a classified integer GeoTIFF, got dtype '{binfo.dtype}'."
        )

    class_names = _extract_class_names(profile, class_labels)
    zones = _load_zone_features(
        zones_p,
        profile.crs_wkt if profile.is_georeferenced else None,
        zone_field,
    )

    zone_summaries: list[dict[str, Any]] = []
    flat_rows: list[dict[str, Any]] = []

    with warnings.catch_warnings():
        warnings.simplefilter("ignore", NotGeoreferencedWarning)
        with rasterio.open(raster_p) as src:
            row_areas_m2 = (
                compute_row_pixel_areas_m2(src.crs, src.transform, src.height, src.width)
                if src.crs is not None
                else None
            )
            is_projected = bool(src.crs is not None and src.crs.is_projected)
            has_area = row_areas_m2 is not None and profile.is_georeferenced
            full_win = Window(0, 0, src.width, src.height)
            step = max(64, int(window_size))

            for zone_id, zone_name, geom in zones:
                cls_pixels: dict[int, int] = {}
                cls_area_m2: dict[int, float] = {}
                valid_zone_px = 0

                try:
                    bbox_win = from_bounds(*geom.bounds, transform=src.transform).round_offsets().round_lengths()
                    clipped = bbox_win.intersection(full_win)
                except WindowError:
                    clipped = None

                if clipped is not None and clipped.width > 0 and clipped.height > 0:
                    c_col0 = int(clipped.col_off)
                    c_row0 = int(clipped.row_off)
                    c_col1 = c_col0 + int(clipped.width)
                    c_row1 = c_row0 + int(clipped.height)

                    for row_off in range(c_row0, c_row1, step):
                        sh = min(step, c_row1 - row_off)
                        for col_off in range(c_col0, c_col1, step):
                            sw = min(step, c_col1 - col_off)
                            sub_win = Window(col_off, row_off, sw, sh)
                            sub_tr = src.window_transform(sub_win)

                            inside = geometry_mask(
                                [geom],
                                out_shape=(sh, sw),
                                transform=sub_tr,
                                invert=True,
                                all_touched=False,
                            )
                            if not np.any(inside):
                                continue

                            band_arr = src.read(target_band, window=sub_win)
                            rmask = src.read_masks(target_band, window=sub_win) > 0
                            valid = inside & rmask & (band_arr != NODATA_VALUE)
                            v_cnt = int(np.count_nonzero(valid))
                            if v_cnt == 0:
                                continue

                            valid_zone_px += v_cnt
                            vals = band_arr[valid]
                            uniq_ids, inv, counts = np.unique(
                                vals, return_inverse=True, return_counts=True
                            )

                            if row_areas_m2 is not None:
                                if is_projected:
                                    cls_areas = counts.astype(np.float64) * float(row_areas_m2[0])
                                elif row_areas_m2.ndim == 2:
                                    win_areas = row_areas_m2[
                                        row_off : row_off + sh, col_off : col_off + sw
                                    ][valid]
                                    cls_areas = np.bincount(inv, weights=win_areas)
                                else:
                                    win_areas = np.broadcast_to(
                                        row_areas_m2[row_off : row_off + sh, None], (sh, sw)
                                    )[valid]
                                    cls_areas = np.bincount(inv, weights=win_areas)
                            else:
                                cls_areas = None

                            for idx_c, cid_val in enumerate(uniq_ids.tolist()):
                                cid = int(cid_val)
                                cls_pixels[cid] = cls_pixels.get(cid, 0) + int(counts[idx_c])
                                if cls_areas is not None:
                                    cls_area_m2[cid] = cls_area_m2.get(cid, 0.0) + float(cls_areas[idx_c])

                zone_classes: list[dict[str, Any]] = []
                total_zone_m2 = sum(cls_area_m2.values()) if has_area and valid_zone_px > 0 else 0.0
                for cid in sorted(cls_pixels):
                    px = cls_pixels[cid]
                    pct = round((px / valid_zone_px) * 100.0, 4) if valid_zone_px > 0 else 0.0
                    cname = class_names.get(cid, f"Class {cid}")
                    if has_area:
                        a_m2 = round(float(cls_area_m2.get(cid, 0.0)), 2)
                        a_ha = round(a_m2 / 10_000.0, 4)
                        a_km2 = round(a_m2 / 1_000_000.0, 6)
                    else:
                        a_m2 = a_ha = a_km2 = None

                    cls_row = {
                        "class_id": cid,
                        "class_name": cname,
                        "pixels": px,
                        "percent": pct,
                        "area_m2": a_m2,
                        "area_ha": a_ha,
                        "area_km2": a_km2,
                    }
                    zone_classes.append(cls_row)
                    flat_rows.append(
                        {
                            "zone_id": zone_id,
                            "zone_name": zone_name,
                            "class_id": cid,
                            "class_name": cname,
                            "pixels": px,
                            "percent": pct,
                            "area_ha": a_ha,
                            "area_km2": a_km2,
                        }
                    )

                zone_summaries.append(
                    {
                        "zone_id": zone_id,
                        "zone_name": zone_name,
                        "valid_pixels": valid_zone_px,
                        "area_m2": round(total_zone_m2, 2) if has_area else None,
                        "area_ha": round(total_zone_m2 / 10_000.0, 4) if has_area else None,
                        "area_km2": round(total_zone_m2 / 1_000_000.0, 6) if has_area else None,
                        "classes": zone_classes,
                    }
                )

    csv_fields = [
        "zone_id",
        "zone_name",
        "class_id",
        "class_name",
        "pixels",
        "percent",
        "area_ha",
        "area_km2",
    ]
    with csv_p.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=csv_fields)
        writer.writeheader()
        for row in flat_rows:
            writer.writerow(
                {
                    **row,
                    "area_ha": "" if row["area_ha"] is None else row["area_ha"],
                    "area_km2": "" if row["area_km2"] is None else row["area_km2"],
                }
            )

    summary = {
        "tool": {"name": "lulckit", "version": __version__},
        "raster": str(raster_p),
        "zones_file": str(zones_p),
        "zone_field": zone_field,
        "zone_count": len(zone_summaries),
        "zones": zone_summaries,
        "rows": flat_rows,
        "output_files": {
            "zonal_csv": str(csv_p),
            **({"zonal_json": str(json_p)} if json_p is not None else {}),
        },
    }
    if json_p is not None:
        json_p.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary


def render_rich_zonal_summary(summary: dict[str, Any], console: Console) -> None:
    """Render concise Rich zonal statistics table in the terminal."""
    table = Table(title=f"Zonal Statistics ({summary['zone_count']} zone(s))")
    table.add_column("Zone", style="bold cyan")
    table.add_column("Class")
    table.add_column("Pixels", justify="right")
    table.add_column("Share %", justify="right")
    table.add_column("Area (ha)", justify="right")
    table.add_column("Area (km²)", justify="right")

    for row in summary["rows"][:40]:
        table.add_row(
            row["zone_name"],
            f"{row['class_id']}: {row['class_name']}",
            f"{row['pixels']:,}",
            f"{row['percent']:.2f}%",
            f"{row['area_ha']:,.2f}" if row["area_ha"] is not None else "-",
            f"{row['area_km2']:,.4f}" if row["area_km2"] is not None else "-",
        )
    console.print(table)
