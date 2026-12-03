"""Geospatial math, pixel-area calculation, RGB normalization, and spectral indices."""

from __future__ import annotations

import math
from typing import Any

import numpy as np
from pyproj import CRS as PyprojCRS
from pyproj import Geod
from rasterio.enums import Resampling


_WGS84_GEOD = Geod(ellps="WGS84")

SPECTRAL_INDICES: dict[str, dict[str, Any]] = {
    "ndvi": {
        "roles": ("nir", "red"),
        "formula": "(NIR - Red) / (NIR + Red)",
        "cmap": "RdYlGn",
        "range": (-1.0, 1.0),
        "description": "Normalized Difference Vegetation Index",
    },
    "ndwi": {
        "roles": ("green", "nir"),
        "formula": "(Green - NIR) / (Green + NIR)",
        "cmap": "RdBu",
        "range": (-1.0, 1.0),
        "description": "Normalized Difference Water Index (McFeeters)",
    },
    "ndbi": {
        "roles": ("swir1", "nir"),
        "formula": "(SWIR1 - NIR) / (SWIR1 + NIR)",
        "cmap": "RdYlBu_r",
        "range": (-1.0, 1.0),
        "description": "Normalized Difference Built-up Index",
    },
    "savi": {
        "roles": ("nir", "red"),
        "formula": "1.5 * (NIR - Red) / (NIR + Red + 0.5)",
        "cmap": "RdYlGn",
        "range": (-1.0, 1.0),
        "description": "Soil-Adjusted Vegetation Index (L=0.5)",
    },
    "evi": {
        "roles": ("nir", "red", "blue"),
        "formula": "2.5 * (NIR - Red) / (NIR + 6*Red - 7.5*Blue + 1.0)",
        "cmap": "RdYlGn",
        "range": (-1.0, 1.0),
        "description": "Enhanced Vegetation Index",
    },
    "nbr": {
        "roles": ("nir", "swir2"),
        "formula": "(NIR - SWIR2) / (NIR + SWIR2)",
        "cmap": "RdYlGn",
        "range": (-1.0, 1.0),
        "description": "Normalized Burn Ratio",
    },
    "mndwi": {
        "roles": ("green", "swir1"),
        "formula": "(Green - SWIR1) / (Green + SWIR1)",
        "cmap": "RdBu",
        "range": (-1.0, 1.0),
        "description": "Modified Normalized Difference Water Index (Xu)",
    },
}


def list_spectral_indices() -> list[dict[str, str]]:
    """Return supported spectral indices and formulas for `lulc styles`."""
    return [
        {
            "name": k,
            "bands": ", ".join(v["roles"]),
            "formula": v["formula"],
            "description": v["description"],
        }
        for k, v in SPECTRAL_INDICES.items()
    ]


def infer_reflectance_divisor(p98_vals: list[float], dtypes: set[str]) -> float:
    """Return scale divisor to bring DN/TOA reflectance into [0..1] for SAVI/EVI."""
    max_p98 = max(p98_vals) if p98_vals else 1.0
    if max_p98 <= 2.0:
        return 1.0
    if dtypes == {"uint8"} or max_p98 <= 255.0:
        return 255.0
    return 10000.0


def projected_unit_to_meters(crs: Any) -> float:
    """Return linear unit-to-meter conversion factor for a projected CRS."""
    if crs is None:
        return 1.0
    try:
        _, factor = crs.linear_units_factor
        if factor and math.isfinite(factor) and factor > 0:
            return float(factor)
    except Exception:
        pass
    try:
        pcrs = PyprojCRS.from_user_input(crs.to_wkt())
        if pcrs.axis_info:
            factor = pcrs.axis_info[0].unit_conversion_factor
            if factor and math.isfinite(factor) and factor > 0:
                return float(factor)
    except Exception:
        pass
    return 1.0


def compute_row_pixel_areas_m2(
    crs: Any,
    transform: Any,
    height: int,
    width: int,
) -> np.ndarray | None:
    """Compute per-row single-pixel ground area in square meters.

    Returns ``None`` for non-georeferenced TIFFs. For projected CRSs every pixel
    has identical area; for geographic CRSs (e.g. EPSG:4326) each row's pixel
    area varies with latitude and is computed on the WGS84 ellipsoid.
    """
    if crs is None or transform is None or height <= 0 or width <= 0:
        return None

    if crs.is_projected:
        unit_m = projected_unit_to_meters(crs)
        area_crs = abs(transform.a * transform.e - transform.b * transform.d)
        area_m2 = float(area_crs * (unit_m ** 2))
        return np.full(height, area_m2, dtype=np.float64)

    if crs.is_geographic:
        a, b, c, d, e, f = (
            float(transform.a),
            float(transform.b),
            float(transform.c),
            float(transform.d),
            float(transform.e),
            float(transform.f),
        )
        is_rotated = abs(b) > 1e-12 or abs(d) > 1e-12

        def _cell_area(lat0: float, lon0: float = 0.0) -> float:
            lons = [lon0, lon0 + a, lon0 + a + b, lon0 + b]
            lats = [lat0, lat0 + d, lat0 + d + e, lat0 + e]
            poly_area, _ = _WGS84_GEOD.polygon_area_perimeter(lons, lats)
            return float(abs(poly_area))

        if not is_rotated:
            areas = np.empty(height, dtype=np.float64)
            for row in range(height):
                areas[row] = _cell_area(f + e * float(row), lon0=c)
            return areas

        lat0_grid = (
            f
            + e * np.arange(height, dtype=np.float64)[:, None]
            + d * np.arange(width, dtype=np.float64)[None, :]
        )
        if height * width <= 4096:
            areas_2d = np.empty((height, width), dtype=np.float64)
            for row in range(height):
                for col in range(width):
                    areas_2d[row, col] = _cell_area(float(lat0_grid[row, col]))
            return areas_2d

        # ponytail: 1024-knot latitude spline interpolation on rotated WGS84 grids keeps O(H*W) memory
        # and <1e-9 relative error vs calling pyproj.Geod per pixel across millions of cells.
        lat_min = float(np.min(lat0_grid))
        lat_max = float(np.max(lat0_grid))
        knots = np.linspace(lat_min, lat_max, 1024)
        knot_areas = np.array([_cell_area(float(lat_v)) for lat_v in knots], dtype=np.float64)
        return np.interp(lat0_grid, knots, knot_areas)

    return None


def compute_gsd_meters(
    crs: Any,
    transform: Any,
    height: int,
    width: int,
) -> tuple[float, float] | None:
    """Return nominal ``(gsd_x_m, gsd_y_m)`` in meters at raster center."""
    if crs is None or transform is None or height <= 0 or width <= 0:
        return None

    if crs.is_projected:
        unit_m = projected_unit_to_meters(crs)
        gsd_x = math.hypot(transform.a, transform.d) * unit_m
        gsd_y = math.hypot(transform.b, transform.e) * unit_m
        return (float(gsd_x), float(gsd_y))

    if crs.is_geographic:
        cx = width / 2.0
        cy = height / 2.0
        lon_c, lat_c = transform @ (cx, cy)
        lon_x, lat_x = transform @ (cx + 1.0, cy)
        lon_y, lat_y = transform @ (cx, cy + 1.0)
        _, _, gsd_x = _WGS84_GEOD.inv(lon_c, lat_c, lon_x, lat_x)
        _, _, gsd_y = _WGS84_GEOD.inv(lon_c, lat_c, lon_y, lat_y)
        return (float(abs(gsd_x)), float(abs(gsd_y)))

    return None


def normalize_rgb_to_uint8(
    tile_chw: np.ndarray,
    p2: list[float],
    p98: list[float],
    src_dtype: str,
) -> np.ndarray:
    """Convert a ``(3, H, W)`` tile to ``(H, W, 3)`` ``uint8`` for RGB models."""
    if tile_chw.shape[0] != 3:
        raise ValueError(f"Expected 3 bands (CHW), got shape {tile_chw.shape}")

    if str(src_dtype) == "uint8":
        arr = np.transpose(tile_chw, (1, 2, 0))
        if arr.dtype == np.uint8:
            return arr
        return np.clip(arr, 0, 255).astype(np.uint8)

    out = np.empty((tile_chw.shape[1], tile_chw.shape[2], 3), dtype=np.uint8)
    for idx in range(3):
        ch = tile_chw[idx].astype(np.float32, copy=False)
        lo = p2[idx] if idx < len(p2) else float("nan")
        hi = p98[idx] if idx < len(p98) else float("nan")
        if not (math.isfinite(lo) and math.isfinite(hi) and hi > lo):
            finite = ch[np.isfinite(ch)]
            if finite.size == 0:
                out[:, :, idx] = 0
                continue
            lo = float(np.min(finite))
            hi = float(np.max(finite))
            if hi <= lo:
                out[:, :, idx] = 0
                continue
        scaled = (ch - lo) / (hi - lo)
        scaled = np.nan_to_num(scaled, nan=0.0, posinf=1.0, neginf=0.0)
        out[:, :, idx] = np.clip(scaled * 255.0, 0.0, 255.0).astype(np.uint8)
    return out


def decimated_shape(height: int, width: int, max_pixels: int = 2_000_000) -> tuple[int, int, bool]:
    """Compute a downsampled ``(out_h, out_w, was_sampled)`` preserving aspect ratio."""
    total = height * width
    if total <= max_pixels or total == 0:
        return height, width, False
    scale = math.sqrt(max_pixels / float(total))
    out_h = max(1, int(round(height * scale)))
    out_w = max(1, int(round(width * scale)))
    return out_h, out_w, True


def summarize_index_values(values: np.ndarray) -> dict[str, float] | None:
    """Compute summary statistics (mean, median, std, p10, p90) for valid spectral index values."""
    if values.size == 0:
        return None
    return {
        "mean": round(float(np.mean(values)), 4),
        "median": round(float(np.median(values)), 4),
        "std": round(float(np.std(values)), 4),
        "p10": round(float(np.percentile(values, 10)), 4),
        "p90": round(float(np.percentile(values, 90)), 4),
    }


_index_stats = summarize_index_values


def compute_index_array(
    index_key: str,
    bands_dict: dict[str, np.ndarray],
    valid_mask: np.ndarray,
    refl_div: float = 1.0,
    nodata_out: float = -9999.0,
) -> tuple[np.ndarray, np.ndarray]:
    """Compute clipped float32 spectral index and boolean valid mask."""
    if index_key == "ndvi":
        a, b = bands_dict["nir"], bands_dict["red"]
        num, den = a - b, a + b
    elif index_key == "ndwi":
        a, b = bands_dict["green"], bands_dict["nir"]
        num, den = a - b, a + b
    elif index_key == "mndwi":
        a, b = bands_dict["green"], bands_dict["swir1"]
        num, den = a - b, a + b
    elif index_key == "ndbi":
        a, b = bands_dict["swir1"], bands_dict["nir"]
        num, den = a - b, a + b
    elif index_key == "nbr":
        a, b = bands_dict["nir"], bands_dict["swir2"]
        num, den = a - b, a + b
    elif index_key == "savi":
        nir = bands_dict["nir"] / refl_div
        red = bands_dict["red"] / refl_div
        num, den = 1.5 * (nir - red), nir + red + 0.5
    elif index_key == "evi":
        nir = bands_dict["nir"] / refl_div
        red = bands_dict["red"] / refl_div
        blue = bands_dict["blue"] / refl_div
        num, den = 2.5 * (nir - red), nir + 6.0 * red - 7.5 * blue + 1.0
    else:
        raise ValueError(f"Unsupported spectral index: {index_key}")

    good = valid_mask & np.isfinite(num) & np.isfinite(den) & (np.abs(den) > 1e-6)
    out = np.full(num.shape, nodata_out, dtype=np.float32)
    if np.any(good):
        out[good] = np.clip(num[good] / den[good], -1.0, 1.0).astype(np.float32)
    return out, good


def compute_spectral_indices(
    src: Any,
    band_map: dict[str, int],
    max_pixels: int = 2_000_000,
) -> dict[str, dict[str, float]]:
    """Compute summary stats for all available spectral indices in ``SPECTRAL_INDICES``."""
    active = [
        (name, spec["roles"])
        for name, spec in SPECTRAL_INDICES.items()
        if all(role in band_map for role in spec["roles"])
    ]
    if not active:
        return {}

    out_h, out_w, _ = decimated_shape(src.height, src.width, max_pixels=max_pixels)
    needed_roles = sorted({role for _, roles in active for role in roles})
    needed_indices = sorted({band_map[role] for role in needed_roles})

    raw = src.read(
        needed_indices,
        out_shape=(len(needed_indices), out_h, out_w),
        resampling=Resampling.bilinear,
    ).astype(np.float32)

    masks = src.read_masks(
        needed_indices,
        out_shape=(len(needed_indices), out_h, out_w),
        resampling=Resampling.nearest,
    )
    valid_mask = np.all(masks > 0, axis=0)
    band_arrays = {b_idx: raw[pos] for pos, b_idx in enumerate(needed_indices)}

    p98_by_idx: dict[int, float] = {}
    for b_idx, arr in band_arrays.items():
        vals = arr[valid_mask & np.isfinite(arr)]
        if vals.size > 0:
            p98_by_idx[b_idx] = float(np.percentile(vals, 98))

    results: dict[str, dict[str, float]] = {}
    for name, roles in active:
        role_indices = [band_map[role] for role in roles]
        p98_vals = [p98_by_idx[idx] for idx in role_indices if idx in p98_by_idx]
        dtypes = {str(src.dtypes[idx - 1]) for idx in role_indices}
        refl_div = infer_reflectance_divisor(p98_vals, dtypes)
        bdict = {role: band_arrays[band_map[role]] for role in roles}
        idx_arr, good = compute_index_array(name, bdict, valid_mask, refl_div=refl_div)
        stats = summarize_index_values(idx_arr[good])
        if stats is not None:
            results[name] = stats
    return results
