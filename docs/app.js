/* LULCkit Browser GeoTIFF Studio (100% client-side, zero backend required) */
(() => {
  "use strict";

  const PALETTES = {
    "arcgis-crop": [
      [56, 168, 0],
      [230, 0, 0],
      [255, 170, 0],
      [0, 112, 255],
      [168, 112, 0],
      [169, 0, 230],
      [0, 230, 169],
    ],
    default: [
      [27, 138, 90],
      [231, 111, 81],
      [43, 123, 186],
      [233, 196, 106],
      [142, 94, 162],
      [214, 40, 40],
      [72, 202, 228],
      [141, 110, 99],
    ],
    vivid: [
      [0, 158, 115],
      [213, 94, 0],
      [0, 114, 178],
      [240, 228, 66],
      [204, 121, 167],
      [86, 180, 233],
      [230, 159, 0],
    ],
    earth: [
      [45, 106, 79],
      [212, 163, 115],
      [69, 123, 157],
      [149, 213, 178],
      [188, 71, 73],
      [233, 196, 106],
    ],
    pastel: [
      [102, 194, 165],
      [252, 141, 98],
      [141, 160, 203],
      [231, 138, 195],
      [166, 216, 84],
      [255, 217, 47],
    ],
    colorblind: [
      [0, 114, 178],
      [230, 159, 0],
      [0, 158, 115],
      [213, 94, 0],
      [204, 121, 167],
      [86, 180, 233],
      [240, 228, 66],
    ],
    "esa-worldcover": [
      [0, 100, 0],
      [255, 187, 34],
      [255, 255, 76],
      [240, 150, 255],
      [250, 0, 0],
      [180, 180, 180],
      [240, 240, 240],
      [0, 100, 200],
      [0, 150, 160],
      [0, 207, 117],
    ],
    "esri-lulc": [
      [26, 91, 171],
      [53, 130, 33],
      [135, 209, 158],
      [255, 219, 92],
      [237, 2, 42],
      [237, 233, 228],
      [242, 250, 255],
      [200, 200, 200],
      [198, 173, 141],
    ],
    "dynamic-world": [
      [65, 155, 223],
      [57, 125, 73],
      [136, 176, 83],
      [122, 135, 198],
      [228, 150, 53],
      [223, 195, 90],
      [196, 40, 27],
      [165, 155, 143],
      [179, 159, 225],
    ],
    nlcd: [
      [70, 107, 159],
      [217, 146, 130],
      [104, 171, 95],
      [28, 95, 44],
      [204, 184, 121],
      [220, 217, 57],
      [171, 108, 40],
      [184, 217, 235],
    ],
    corine: [
      [230, 0, 77],
      [255, 255, 168],
      [77, 230, 0],
      [204, 242, 77],
      [204, 204, 204],
      [166, 166, 255],
      [0, 204, 242],
    ],
    "qgis-spectral": [
      [215, 25, 28],
      [240, 124, 74],
      [254, 201, 128],
      [255, 255, 191],
      [199, 233, 173],
      [128, 191, 171],
      [43, 131, 186],
      [94, 79, 162],
    ],
    "arcgis-topo": [
      [45, 106, 79],
      [82, 183, 136],
      [149, 213, 178],
      [233, 196, 106],
      [244, 162, 97],
      [193, 124, 71],
      [141, 110, 99],
      [74, 144, 226],
    ],
    "urban-heat": [
      [43, 131, 186],
      [171, 221, 164],
      [255, 255, 191],
      [253, 174, 97],
      [244, 109, 67],
      [215, 25, 28],
      [128, 0, 38],
    ],
    hydrology: [
      [8, 48, 107],
      [8, 81, 156],
      [33, 113, 181],
      [66, 146, 198],
      [107, 174, 214],
      [158, 202, 225],
      [56, 168, 0],
      [217, 179, 130],
    ],
    "ag-phenology": [
      [243, 244, 246],
      [167, 243, 208],
      [52, 211, 153],
      [16, 185, 129],
      [4, 120, 87],
      [245, 158, 11],
      [220, 38, 38],
      [124, 45, 18],
    ],
  };

  const PAGE_SIZES = {
    a4: [11.69, 8.27],
    a5: [8.27, 5.83],
    a3: [16.54, 11.69],
    letter: [11.0, 8.5],
    legal: [14.0, 8.5],
    square: [10.0, 10.0],
  };

  const BASEMAP_TILES = {
    esri_street: {
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"],
      attribution: "Tiles &copy; Esri",
    },
    esri: {
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
      attribution: "Tiles &copy; Esri",
    },
    osm: {
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      attribution: "&copy; OpenStreetMap contributors",
    },
    esri_topo: {
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}"],
      attribution: "Tiles &copy; Esri",
    },
    esri_light: {
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"],
      attribution: "Tiles &copy; Esri",
    },
    esri_dark: {
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"],
      attribution: "Tiles &copy; Esri",
    },
    opentopo: {
      tiles: ["https://a.tile.opentopomap.org/{z}/{x}/{y}.png"],
      attribution: "&copy; OpenStreetMap &copy; OpenTopoMap",
    },
  };

  const BOGURA_LABELS = {
    0: "Non Boro",
    1: "Early/Normal Boro Rice",
    2: "Late-Transplanted Boro Rice",
  };

  const BANGLADESH_LABELS = {
    0: "Background / Water",
    1: "Trees",
    2: "Grass",
    3: "Flooded Vegetation",
    4: "Crops",
    5: "Shrub & Scrub",
    6: "Built Area",
    7: "Bare Ground",
    8: "Snow & Ice",
  };

  const BANGLADESH_COLORS = {
    0: [255, 255, 255],
    1: [57, 125, 73],
    2: [136, 176, 83],
    3: [122, 135, 198],
    4: [228, 150, 53],
    5: [223, 195, 90],
    6: [196, 40, 27],
    7: [165, 155, 143],
    8: [179, 159, 225],
  };

  const state = {
    fileName: null,
    fileSizeBytes: 0,
    width: 0,
    height: 0,
    readW: 0,
    readH: 0,
    bandsCount: 0,
    rasters: null,
    nodata: null,
    epsg: null,
    crsLabel: "Unknown / Unprojected",
    isProjected: false,
    isGeographic: false,
    boundsNative: null,
    boundsWgs84: null,
    gsdX: null,
    gsdY: null,
    pixelAreaM2: null,
    isCategorical: false,
    classes: [],
    statsRows: [],
    indexStats: null,
    sbStats: null,
    lastPrintBox: null,
    gisTool: "identify",
    measurePoints: [],
    overlayDataUrl: null,
    map: null,
    lastReport: null,
  };

  const $ = (id) => document.getElementById(id);
  const canvas = $("printCanvas");
  const ctx = canvas.getContext("2d");

  function rgbToHex(rgb) {
    return (
      "#" +
      rgb
        .map((v) => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase()
    );
  }

  function hexToRgb(hex) {
    const clean = (hex || "#888888").replace("#", "");
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0,
    ];
  }

  function formatBytes(n) {
    if (!n) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    let val = n;
    let i = 0;
    while (val >= 1024 && i < units.length - 1) {
      val /= 1024;
      i++;
    }
    return `${val.toFixed(2)} ${units[i]}`;
  }

  function ensureProjDef(epsg) {
    if (!epsg || typeof proj4 === "undefined") return null;
    const code = `EPSG:${epsg}`;
    if (epsg === 4326 || epsg === 3857) return code;
    if (proj4.defs(code)) return code;
    if (epsg >= 32601 && epsg <= 32660) {
      const zone = epsg - 32600;
      proj4.defs(code, `+proj=utm +zone=${zone} +datum=WGS84 +units=m +no_defs`);
      return code;
    }
    if (epsg >= 32701 && epsg <= 32760) {
      const zone = epsg - 32700;
      proj4.defs(code, `+proj=utm +zone=${zone} +south +datum=WGS84 +units=m +no_defs`);
      return code;
    }
    return null;
  }

  function extractSpatialMeta(image) {
    const w = image.getWidth();
    const h = image.getHeight();
    const geoKeys = image.getGeoKeys() || {};
    const epsg = geoKeys.ProjectedCSTypeGeoKey || geoKeys.GeographicTypeGeoKey || null;
    let origin = null;
    let res = null;
    try {
      origin = image.getOrigin();
      res = image.getResolution();
    } catch (_) {
      origin = null;
      res = null;
    }

    let boundsNative = null;
    let boundsWgs84 = null;
    let isProjected = false;
    let isGeographic = false;
    let gsdX = null;
    let gsdY = null;
    let pixelAreaM2 = null;
    let crsLabel = "Pixel Coordinates (Unreferenced)";

    if (origin && res && epsg) {
      const x0 = origin[0];
      const y1 = origin[1];
      const rx = res[0];
      const ry = res[1];
      const x1 = x0 + w * rx;
      const y0 = y1 + h * ry;
      boundsNative = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];

      if (epsg === 4326) {
        isGeographic = true;
        crsLabel = "EPSG:4326 (WGS 84 Geographic)";
        boundsWgs84 = [...boundsNative];
        const midLat = (boundsWgs84[1] + boundsWgs84[3]) / 2;
        const mPerDegLat = 111132.92;
        const mPerDegLon = 111319.49 * Math.cos((midLat * Math.PI) / 180);
        gsdX = Math.abs(rx) * mPerDegLon;
        gsdY = Math.abs(ry) * mPerDegLat;
        pixelAreaM2 = gsdX * gsdY;
      } else {
        isProjected = true;
        crsLabel =
          epsg >= 32601 && epsg <= 32660
            ? `EPSG:${epsg} (UTM Zone ${epsg - 32600}N)`
            : epsg >= 32701 && epsg <= 32760
              ? `EPSG:${epsg} (UTM Zone ${epsg - 32700}S)`
              : `EPSG:${epsg}`;
        gsdX = Math.abs(rx);
        gsdY = Math.abs(ry);
        pixelAreaM2 = gsdX * gsdY;
        const def = ensureProjDef(epsg);
        if (def) {
          const sw = proj4(def, "EPSG:4326", [boundsNative[0], boundsNative[1]]);
          const ne = proj4(def, "EPSG:4326", [boundsNative[2], boundsNative[3]]);
          boundsWgs84 = [sw[0], sw[1], ne[0], ne[1]];
        }
      }
    } else {
      boundsNative = [0, 0, w, h];
    }

    return { epsg, crsLabel, isProjected, isGeographic, boundsNative, boundsWgs84, gsdX, gsdY, pixelAreaM2 };
  }

  function applyPaletteToClasses(paletteName) {
    const pal = PALETTES[paletteName] || PALETTES["arcgis-crop"];
    let cidx = 0;
    const lowerName = (state.fileName || "").toLowerCase();
    const isBogura = lowerName.includes("bogura_boro");
    const isBangladesh = lowerName.includes("bangladesh_lulc");
    state.classes.forEach((cls) => {
      if (isBangladesh && paletteName === "dynamic-world" && BANGLADESH_COLORS[cls.id]) {
        cls.rgb = [...BANGLADESH_COLORS[cls.id]];
      } else if (cls.id === 0) {
        cls.rgb = [255, 255, 255];
      } else {
        cls.rgb = [...pal[cidx % pal.length]];
        cidx++;
      }
      if (!cls.userEdited && isBogura && BOGURA_LABELS[cls.id]) {
        cls.name = BOGURA_LABELS[cls.id];
      } else if (!cls.userEdited && isBangladesh && BANGLADESH_LABELS[cls.id]) {
        cls.name = BANGLADESH_LABELS[cls.id];
      }
    });
  }

  function renderClassEditorRows() {
    const wrap = $("classEditors");
    wrap.innerHTML = "";
    if (!state.classes.length) {
      wrap.innerHTML = '<div style="font-size:12px;color:#64748b;">No categorical classes found (switch to RGB or Spectral Index mode).</div>';
      return;
    }
    state.classes.forEach((cls) => {
      const row = document.createElement("div");
      row.className = "class-editor-row";
      const hex = rgbToHex(cls.rgb);
      const vis = cls.visible !== false;
      row.innerHTML = `
        <input type="checkbox" ${vis ? "checked" : ""} title="Toggle class visibility" />
        <code>${cls.id}</code>
        <input type="color" value="${hex}" data-id="${cls.id}" />
        <input type="text" value="${cls.name}" data-id="${cls.id}" />
      `;
      row.querySelector('input[type="checkbox"]').addEventListener("change", (e) => {
        cls.visible = e.target.checked;
        renderAll();
      });
      row.querySelector('input[type="color"]').addEventListener("input", (e) => {
        cls.rgb = hexToRgb(e.target.value);
        renderAll();
      });
      row.querySelector('input[type="text"]').addEventListener("input", (e) => {
        cls.name = e.target.value || `Class ${cls.id}`;
        cls.userEdited = true;
        renderAll();
      });
      wrap.appendChild(row);
    });
  }

  const loaderAnim = {
    rafId: null,
    active: false,
    currentPct: 0,
    targetPct: 0,
    creepCeil: 0,
    startTime: 0,
    metaText: "",
  };

  function yieldFrame() {
    return new Promise((resolve) => requestAnimationFrame(resolve));
  }

  function _paintLoaderUi() {
    const rounded = Math.max(0, Math.min(100, Math.round(loaderAnim.currentPct)));
    if ($("loaderBarFill")) $("loaderBarFill").style.width = `${loaderAnim.currentPct.toFixed(1)}%`;
    if ($("loaderPct")) $("loaderPct").textContent = `${rounded}%`;
    if ($("loaderMeta")) {
      const elapsed = ((performance.now() - loaderAnim.startTime) / 1000).toFixed(1);
      $("loaderMeta").textContent = loaderAnim.metaText ? `${loaderAnim.metaText} · ${elapsed}s` : `Elapsed ${elapsed}s`;
    }
  }

  function _tickLoader() {
    if (!loaderAnim.active) return;
    if (loaderAnim.targetPct < loaderAnim.creepCeil) {
      loaderAnim.targetPct += (loaderAnim.creepCeil - loaderAnim.targetPct) * 0.018;
    }
    loaderAnim.currentPct += (loaderAnim.targetPct - loaderAnim.currentPct) * 0.16;
    _paintLoaderUi();
    loaderAnim.rafId = requestAnimationFrame(_tickLoader);
  }

  function startStudioLoader(title, stage) {
    const loader = $("studioLoader");
    loaderAnim.active = true;
    loaderAnim.currentPct = 2;
    loaderAnim.targetPct = 8;
    loaderAnim.creepCeil = 28;
    loaderAnim.startTime = performance.now();
    loaderAnim.metaText = "Starting pipeline";
    if (loader) {
      loader.classList.remove("hidden", "is-fading");
      if (title && $("loaderTitle")) $("loaderTitle").textContent = title;
      if (stage && $("loaderStage")) $("loaderStage").textContent = stage;
      document.querySelectorAll("#studioLoader .loader-step").forEach((el) => {
        const s = Number(el.dataset.step || 0);
        el.classList.remove("is-done");
        el.classList.toggle("is-active", s === 1);
      });
    }
    if ($("dropzone")) $("dropzone").classList.add("is-loading");
    if (loaderAnim.rafId) cancelAnimationFrame(loaderAnim.rafId);
    _paintLoaderUi();
    loaderAnim.rafId = requestAnimationFrame(_tickLoader);
  }

  function setStudioLoaderProgress(stage, targetPct, creepCeil, stepIndex, metaText = null) {
    if (!loaderAnim.active) return;
    if (stage && $("loaderStage")) $("loaderStage").textContent = stage;
    if (typeof targetPct === "number") loaderAnim.targetPct = Math.max(loaderAnim.targetPct, targetPct);
    if (typeof creepCeil === "number") loaderAnim.creepCeil = Math.max(loaderAnim.targetPct, creepCeil);
    if (metaText !== null) loaderAnim.metaText = metaText;
    if (stepIndex) {
      document.querySelectorAll("#studioLoader .loader-step").forEach((el) => {
        const s = Number(el.dataset.step || 0);
        el.classList.toggle("is-done", s < stepIndex);
        el.classList.toggle("is-active", s === stepIndex);
      });
    }
  }

  async function finishStudioLoader() {
    if (!loaderAnim.active) return;
    loaderAnim.creepCeil = 100;
    loaderAnim.targetPct = 100;
    setStudioLoaderProgress("Complete — workspace ready", 100, 100, 5);
    await new Promise((r) => setTimeout(r, 240));
    loaderAnim.currentPct = 100;
    _paintLoaderUi();
    const loader = $("studioLoader");
    if (loader) loader.classList.add("is-fading");
    await new Promise((r) => setTimeout(r, 260));
    abortStudioLoader();
  }

  function abortStudioLoader() {
    loaderAnim.active = false;
    if (loaderAnim.rafId) {
      cancelAnimationFrame(loaderAnim.rafId);
      loaderAnim.rafId = null;
    }
    if ($("studioLoader")) {
      $("studioLoader").classList.add("hidden");
      $("studioLoader").classList.remove("is-fading");
    }
    if ($("dropzone")) $("dropzone").classList.remove("is-loading");
  }

  function readFileWithProgress(file, onProgress) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onprogress = (ev) => {
        if (ev.lengthComputable && onProgress) onProgress(ev.loaded, ev.total);
      };
      reader.onerror = () => reject(reader.error || new Error("Failed reading local file"));
      reader.onload = () => {
        if (onProgress) onProgress(file.size, file.size);
        resolve(reader.result);
      };
      reader.readAsArrayBuffer(file);
    });
  }

  async function pickDecodeImage(tiff, fullWidth, targetWidth) {
    try {
      const count = await tiff.getImageCount();
      let bestImg = await tiff.getImage(0);
      let bestW = fullWidth;
      for (let i = 1; i < Math.min(count, 8); i++) {
        const cand = await tiff.getImage(i);
        const cw = cand.getWidth();
        if (cw >= targetWidth && cw < bestW) {
          bestImg = cand;
          bestW = cw;
        }
      }
      return bestImg;
    } catch (_) {
      return tiff.getImage(0);
    }
  }

  async function loadGeoTIFF(source, fileName, fileSizeBytes, loaderStarted = false) {
    let ok = false;
    try {
      $("statusText").textContent = `Processing ${fileName}...`;
      if (!loaderStarted) {
        startStudioLoader(`Processing ${fileName}`, "Reading GeoTIFF binary stream...");
      }

      let bufferOrSource = source;
      if (source instanceof Blob) {
        bufferOrSource = await readFileWithProgress(source, (loaded, total) => {
          const frac = total > 0 ? loaded / total : 0.5;
          setStudioLoaderProgress(
            "Streaming local GeoTIFF into browser memory...",
            6 + frac * 38,
            44,
            1,
            `${formatBytes(loaded)} / ${formatBytes(total)}`
          );
        });
      }

      setStudioLoaderProgress("Parsing GeoTIFF header & IFD directory...", 48, 56, 2, formatBytes(fileSizeBytes));
      await yieldFrame();

      const tiff = bufferOrSource instanceof ArrayBuffer
        ? await GeoTIFF.fromArrayBuffer(bufferOrSource)
        : await GeoTIFF.fromBlob(bufferOrSource);
      const image = await tiff.getImage(0);
      const width = image.getWidth();
      const height = image.getHeight();
      const bandsCount = image.getSamplesPerPixel();
      const nodataRaw = image.getGDALNoData();
      const nodata = nodataRaw !== null && nodataRaw !== undefined ? Number(nodataRaw) : null;
      const sp = extractSpatialMeta(image);

      const maxPreviewW = 1400;
      const readW = Math.min(width, maxPreviewW);
      const readH = Math.max(1, Math.round(height * (readW / width)));

      setStudioLoaderProgress(
        `Inspecting CRS (${sp.crsLabel}) & selecting COG pyramid overview...`,
        58,
        66,
        2,
        `${width.toLocaleString()} × ${height.toLocaleString()} px`
      );
      await yieldFrame();

      const decodeImg = width > maxPreviewW ? await pickDecodeImage(tiff, width, readW) : image;
      const sf = image.getSampleFormat ? image.getSampleFormat() : [1];
      const isFloat = sf && (sf[0] === 3);

      setStudioLoaderProgress(
        `Decoding ${bandsCount} band(s) at ${readW} × ${readH} preview resolution...`,
        68,
        88,
        3,
        `${bandsCount} band(s) · ${formatBytes(fileSizeBytes)}`
      );
      await yieldFrame();

      const rasters = await decodeImg.readRasters({
        width: readW,
        height: readH,
        resampleMethod: bandsCount === 1 && !isFloat ? "nearest" : "bilinear",
      });

      const isBangladesh = fileName.toLowerCase().includes("bangladesh_lulc");
      const isBogura = fileName.toLowerCase().includes("bogura_boro");

      Object.assign(state, {
        fileName,
        fileSizeBytes,
        width,
        height,
        readW,
        readH,
        bandsCount,
        rasters,
        nodata,
        ...sp,
      });

      if (isBangladesh) {
        $("paletteSelect").value = "dynamic-world";
      } else if (isBogura) {
        $("paletteSelect").value = "arcgis-crop";
      }

      // Detect categorical raster (1 band integer, <= 32 unique classes)
      state.classes = [];
      state.isCategorical = false;
      if (bandsCount === 1 && !isFloat) {
        const band0 = rasters[0];
        const uniq = new Set();
        let overflow = false;
        for (let i = 0; i < band0.length; i++) {
          const v = band0[i];
          if (nodata !== null && v === nodata) continue;
          if (!Number.isFinite(v)) continue;
          const iv = Math.round(v);
          if (!uniq.has(iv)) {
            uniq.add(iv);
            if (uniq.size > 32) {
              overflow = true;
              break;
            }
          }
        }
        if (!overflow && uniq.size >= 1) {
          state.isCategorical = true;
          const sorted = Array.from(uniq).sort((a, b) => a - b);
          state.classes = sorted.map((cid) => ({
            id: cid,
            name: `Class ${cid}`,
            rgb: [120, 120, 120],
            visible: true,
            userEdited: false,
          }));
          applyPaletteToClasses($("paletteSelect").value);
        }
      }

      setStudioLoaderProgress("Rendering cartographic canvas & area analytics...", 92, 98, 4);
      await yieldFrame();

      // Configure smart mode defaults
      const stem = fileName.replace(/\.(tiff?|tif)$/i, "");
      $("titleInput").value = isBogura
        ? "Boro Area Mapping for Bogura - 2026"
        : isBangladesh
          ? "Bangladesh Land Use / Land Cover - 2025"
          : stem;
      $("sbBand").max = bandsCount;
      $("bandR").max = bandsCount;
      $("bandG").max = bandsCount;
      $("bandB").max = bandsCount;
      $("idxBandA").max = bandsCount;
      $("idxBandB").max = bandsCount;

      if (bandsCount >= 3) {
        $("modeSelect").value = "rgb";
        if (bandsCount >= 8) {
          $("bandR").value = 4;
          $("bandG").value = 3;
          $("bandB").value = 2;
          $("idxBandA").value = 8;
          $("idxBandB").value = 4;
        } else {
          $("bandR").value = 1;
          $("bandG").value = 2;
          $("bandB").value = 3;
          $("idxBandA").value = 1;
          $("idxBandB").value = 2;
        }
      } else if (state.isCategorical) {
        $("modeSelect").value = "categorical";
      } else {
        $("modeSelect").value = "singleband";
      }

      state.measurePoints = [];
      renderClassEditorRows();
      updateControlVisibility();
      renderAll();
      $("downloadPngBtn").disabled = false;
      $("downloadCsvBtn").disabled = false;
      $("downloadJsonBtn").disabled = false;
      $("downloadQmlBtn").disabled = false;
      $("downloadSldBtn").disabled = false;
      ok = true;
      await finishStudioLoader();
    } catch (err) {
      $("statusText").textContent = `Could not decode ${fileName}: ${err.message}`;
      abortStudioLoader();
      if (!ok) return;
    }
  }

  function updateControlVisibility() {
    const mode = $("modeSelect").value;
    $("categoricalControls").classList.toggle("hidden", mode !== "categorical");
    $("singlebandControls").classList.toggle("hidden", mode !== "singleband");
    $("rgbControls").classList.toggle("hidden", mode !== "rgb");
    $("indexControls").classList.toggle("hidden", mode !== "index");
    if ($("sbCustomRange")) {
      $("sbCustomRange").classList.toggle("hidden", $("sbStretch").value !== "custom");
    }
  }

  const COLOR_RAMPS = {
    RdYlGn: [[165, 0, 38], [244, 109, 67], [254, 224, 139], [217, 239, 139], [102, 189, 99], [0, 104, 55]],
    Blues: [[247, 251, 255], [198, 219, 239], [107, 174, 214], [33, 113, 181], [8, 48, 107]],
    RdBu: [[178, 24, 43], [239, 138, 98], [247, 247, 247], [103, 169, 207], [33, 102, 172]],
    Viridis: [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]],
    Plasma: [[13, 8, 135], [126, 3, 168], [204, 71, 120], [248, 149, 64], [240, 249, 33]],
    Inferno: [[0, 0, 4], [87, 16, 110], [188, 55, 84], [249, 142, 9], [252, 255, 164]],
    Magma: [[0, 0, 4], [81, 18, 124], [183, 55, 121], [252, 137, 97], [252, 253, 191]],
    Turbo: [[48, 18, 59], [40, 188, 235], [164, 252, 60], [251, 126, 33], [122, 4, 3]],
    Terrain: [[51, 51, 153], [0, 153, 102], [204, 204, 102], [153, 102, 51], [255, 255, 255]],
    Spectral: [[158, 1, 66], [244, 109, 67], [255, 255, 191], [102, 194, 165], [94, 79, 162]],
    BrBG: [[84, 48, 5], [191, 129, 45], [245, 245, 245], [53, 151, 143], [0, 60, 48]],
    YlOrRd: [[255, 255, 204], [254, 217, 118], [253, 141, 60], [227, 26, 28], [128, 0, 38]],
    Grayscale: [[15, 15, 15], [128, 128, 128], [245, 245, 245]],
  };

  function colormapLookup(name, t, invert = false) {
    let u = Math.max(0, Math.min(1, t));
    if (invert) u = 1 - u;
    const stops = COLOR_RAMPS[name] || COLOR_RAMPS.RdYlGn;
    const scaled = u * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(scaled));
    const f = scaled - i;
    const a = stops[i];
    const b = stops[i + 1];
    return [
      Math.round(a[0] + (b[0] - a[0]) * f),
      Math.round(a[1] + (b[1] - a[1]) * f),
      Math.round(a[2] + (b[2] - a[2]) * f),
    ];
  }

  function computeBandStatsAndStretch(arr, nodata, stretchMode = "p2_98", customMin = NaN, customMax = NaN) {
    const step = Math.max(1, Math.floor(arr.length / 80000));
    const sample = [];
    let sum = 0;
    let mn = Infinity;
    let mx = -Infinity;
    for (let i = 0; i < arr.length; i += step) {
      const v = arr[i];
      if ((nodata === null || v !== nodata) && Number.isFinite(v)) {
        sample.push(v);
        sum += v;
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
    }
    if (!sample.length) return { lo: 0, hi: 255, min: 0, max: 0, mean: 0, std: 0, count: 0 };
    const mean = sum / sample.length;
    let sq = 0;
    for (let i = 0; i < sample.length; i++) sq += (sample[i] - mean) * (sample[i] - mean);
    const std = Math.sqrt(sq / sample.length);

    let lo = mn;
    let hi = mx;
    if (stretchMode === "custom" && Number.isFinite(customMin) && Number.isFinite(customMax) && customMax > customMin) {
      lo = customMin;
      hi = customMax;
    } else if (stretchMode === "stddev2" && std > 0) {
      lo = Math.max(mn, mean - 2 * std);
      hi = Math.min(mx, mean + 2 * std);
    } else if (stretchMode === "p2_98") {
      sample.sort((a, b) => a - b);
      lo = sample[Math.floor(0.02 * (sample.length - 1))];
      hi = sample[Math.floor(0.98 * (sample.length - 1))];
    }
    if (!(hi > lo)) hi = lo + 1;
    return { lo, hi, min: mn, max: mx, mean, std, count: sample.length };
  }

  function buildRasterOffscreen() {
    const mode = $("modeSelect").value;
    const rw = state.readW;
    const rh = state.readH;
    const off = document.createElement("canvas");
    off.width = rw;
    off.height = rh;
    const octx = off.getContext("2d");
    const imgData = octx.createImageData(rw, rh);
    const px = imgData.data;

    state.statsRows = [];
    state.indexStats = null;
    state.sbStats = null;

    if (mode === "categorical" && state.classes.length) {
      const band = state.rasters[0];
      const lut = new Map();
      const visLut = new Map();
      const counts = new Map();
      state.classes.forEach((c) => {
        lut.set(c.id, c.rgb);
        visLut.set(c.id, c.visible !== false);
        counts.set(c.id, 0);
      });

      let validSample = 0;
      for (let i = 0; i < band.length; i++) {
        const v = Math.round(band[i]);
        const rgb = lut.get(v);
        const p = i * 4;
        if (rgb) {
          counts.set(v, (counts.get(v) || 0) + 1);
          validSample++;
          if (visLut.get(v)) {
            px[p] = rgb[0];
            px[p + 1] = rgb[1];
            px[p + 2] = rgb[2];
            px[p + 3] = 255;
          } else {
            px[p + 3] = 0;
          }
        } else {
          px[p] = 255;
          px[p + 1] = 255;
          px[p + 2] = 255;
          px[p + 3] = 0;
        }
      }

      const fullScale = (state.width * state.height) / (rw * rh);
      state.statsRows = state.classes.map((c) => {
        const rawN = counts.get(c.id) || 0;
        const estPixels = Math.round(rawN * fullScale);
        const pct = validSample > 0 ? (rawN / validSample) * 100 : 0;
        const areaM2 = state.pixelAreaM2 ? estPixels * state.pixelAreaM2 : null;
        return {
          id: c.id,
          name: c.name,
          hex: rgbToHex(c.rgb),
          rgb: c.rgb,
          pixels: estPixels,
          percent: Number(pct.toFixed(4)),
          area_m2: areaM2 !== null ? Number(areaM2.toFixed(2)) : null,
          area_ha: areaM2 !== null ? Number((areaM2 / 10000).toFixed(2)) : null,
          area_km2: areaM2 !== null ? Number((areaM2 / 1e6).toFixed(4)) : null,
        };
      });
    } else if (mode === "singleband") {
      const bi = Math.max(0, Math.min(state.bandsCount - 1, (parseInt($("sbBand").value, 10) || 1) - 1));
      const band = state.rasters[bi];
      const stretch = $("sbStretch").value;
      const cMin = parseFloat($("sbMin").value);
      const cMax = parseFloat($("sbMax").value);
      const cmap = $("sbCmap").value;
      const invert = $("sbInvertCheck").checked;
      const st = computeBandStatsAndStretch(band, state.nodata, stretch, cMin, cMax);
      for (let i = 0; i < rw * rh; i++) {
        const v = band[i];
        const p = i * 4;
        if ((state.nodata !== null && v === state.nodata) || !Number.isFinite(v)) {
          px[p + 3] = 0;
          continue;
        }
        const rgb = colormapLookup(cmap, (v - st.lo) / (st.hi - st.lo), invert);
        px[p] = rgb[0];
        px[p + 1] = rgb[1];
        px[p + 2] = rgb[2];
        px[p + 3] = 255;
      }
      state.sbStats = {
        band: bi + 1,
        stretch,
        cmap,
        invert,
        lo: Number(st.lo.toFixed(4)),
        hi: Number(st.hi.toFixed(4)),
        min: Number(st.min.toFixed(4)),
        max: Number(st.max.toFixed(4)),
        mean: Number(st.mean.toFixed(4)),
        std: Number(st.std.toFixed(4)),
      };
    } else if (mode === "rgb") {
      const bi = ["bandR", "bandG", "bandB"].map((id) =>
        Math.max(0, Math.min(state.bandsCount - 1, (parseInt($(id).value, 10) || 1) - 1))
      );
      const stretch = $("rgbStretch") ? $("rgbStretch").value : "p2_98";
      const gamma = $("rgbGamma") ? Math.max(0.2, parseFloat($("rgbGamma").value) || 1.0) : 1.0;
      const invGamma = 1 / gamma;
      const bands = bi.map((idx) => state.rasters[idx]);
      const ranges = bands.map((b) => computeBandStatsAndStretch(b, state.nodata, stretch));
      for (let i = 0; i < rw * rh; i++) {
        const p = i * 4;
        let masked = false;
        for (let c = 0; c < 3; c++) {
          const v = bands[c][i];
          if ((state.nodata !== null && v === state.nodata) || !Number.isFinite(v)) {
            masked = true;
            break;
          }
          const { lo, hi } = ranges[c];
          const norm = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
          px[p + c] = Math.round(Math.pow(norm, invGamma) * 255);
        }
        px[p + 3] = masked ? 0 : 255;
      }
    } else {
      // Spectral Index mode
      const ia = Math.max(0, Math.min(state.bandsCount - 1, (parseInt($("idxBandA").value, 10) || 1) - 1));
      const ib = Math.max(0, Math.min(state.bandsCount - 1, (parseInt($("idxBandB").value, 10) || 1) - 1));
      const bA = state.rasters[ia];
      const bB = state.rasters[ib];
      const cmap = $("idxCmap").value;
      const invert = $("idxInvertCheck") ? $("idxInvertCheck").checked : false;
      let sum = 0;
      let cnt = 0;
      let mn = Infinity;
      let mx = -Infinity;

      for (let i = 0; i < rw * rh; i++) {
        const va = bA[i];
        const vb = bB[i];
        const p = i * 4;
        const den = va + vb;
        if (!Number.isFinite(va) || !Number.isFinite(vb) || Math.abs(den) < 1e-9) {
          px[p + 3] = 0;
          continue;
        }
        const val = Math.max(-1, Math.min(1, (va - vb) / den));
        sum += val;
        cnt++;
        if (val < mn) mn = val;
        if (val > mx) mx = val;
        const rgb = colormapLookup(cmap, (val + 1) / 2, invert);
        px[p] = rgb[0];
        px[p + 1] = rgb[1];
        px[p + 2] = rgb[2];
        px[p + 3] = 255;
      }
      state.indexStats = {
        index: $("indexType").value.toUpperCase(),
        bandA: ia + 1,
        bandB: ib + 1,
        valid_pixels: cnt,
        min: cnt ? Number(mn.toFixed(4)) : null,
        max: cnt ? Number(mx.toFixed(4)) : null,
        mean: cnt ? Number((sum / cnt).toFixed(4)) : null,
      };
    }

    octx.putImageData(imgData, 0, 0);
    state.overlayDataUrl = off.toDataURL("image/png");
    return off;
  }

  function resolvePagePixels() {
    const ps = $("pageSizeSelect").value;
    const ori = $("orientationSelect").value;
    const [a, b] = PAGE_SIZES[ps] || PAGE_SIZES.a4;
    const dataAspect = state.width / Math.max(1, state.height);
    let wIn = a;
    let hIn = b;
    if (ori === "portrait") {
      wIn = Math.min(a, b);
      hIn = Math.max(a, b);
    } else if (ori === "landscape") {
      wIn = Math.max(a, b);
      hIn = Math.min(a, b);
    } else if (dataAspect < 0.95) {
      wIn = Math.min(a, b);
      hIn = Math.max(a, b);
    }
    const baseScale = 160;
    return [Math.round(wIn * baseScale), Math.round(hIn * baseScale)];
  }

  function drawNorthArrow(cx, cy, radius, style) {
    if (style === "none") return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = "#111827";
    ctx.fillStyle = "#111827";

    if (style === "compass") {
      ctx.font = `bold ${Math.round(radius * 0.42)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("N", 0, -radius * 1.15);
      ctx.fillText("S", 0, radius * 1.15);
      ctx.fillText("E", radius * 1.15, 0);
      ctx.fillText("W", -radius * 1.15, 0);
      const pts = 8;
      for (let i = 0; i < pts; i++) {
        const ang = (i * Math.PI) / 4 - Math.PI / 2;
        const rTip = i % 2 === 0 ? radius * 0.85 : radius * 0.56;
        const aL = ang - Math.PI / 8;
        const aR = ang + Math.PI / 8;
        const rIn = radius * 0.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(aL) * rIn, Math.sin(aL) * rIn);
        ctx.lineTo(Math.cos(ang) * rTip, Math.sin(ang) * rTip);
        ctx.closePath();
        ctx.fillStyle = "#111827";
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * rTip, Math.sin(ang) * rTip);
        ctx.lineTo(Math.cos(aR) * rIn, Math.sin(aR) * rIn);
        ctx.closePath();
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.6, 0, Math.PI * 2);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (style === "classic") {
      ctx.font = `bold ${Math.round(radius * 0.48)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("N", 0, -radius * 0.82);
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.65);
      ctx.lineTo(-radius * 0.42, radius * 0.65);
      ctx.lineTo(0, radius * 0.35);
      ctx.closePath();
      ctx.fillStyle = "#111827";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.65);
      ctx.lineTo(radius * 0.42, radius * 0.65);
      ctx.lineTo(0, radius * 0.35);
      ctx.closePath();
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();
    } else if (style === "fancy") {
      ctx.font = `bold ${Math.round(radius * 0.45)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("N", 0, -radius * 0.9);
      const rTip = radius * 0.72;
      const rMid = radius * 0.2;
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-rMid, -rMid);
        ctx.lineTo(0, -rTip);
        ctx.closePath();
        ctx.fillStyle = "#111827";
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -rTip);
        ctx.lineTo(rMid, -rMid);
        ctx.closePath();
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else {
      ctx.font = `bold ${Math.round(radius * 0.48)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("N", 0, -radius * 0.8);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.65);
      ctx.lineTo(0, -radius * 0.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.65);
      ctx.lineTo(-radius * 0.25, -radius * 0.2);
      ctx.lineTo(radius * 0.25, -radius * 0.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawScaleBar(xCenter, yBase, boxW, style) {
    if (style === "none" || !state.gsdX) return;
    const totalM = state.width * state.gsdX;
    const targetM = totalM * 0.35;
    const niceStepsM = [50000, 40000, 30000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100];
    let totalBarM = niceStepsM.find((s) => s <= targetM) || Math.max(100, Math.round(targetM / 100) * 100);
    const barPx = (totalBarM / totalM) * boxW;
    const useKm = totalBarM >= 1000;
    const unit = useKm ? "Kilometers" : "Meters";
    const factor = useKm ? 1000 : 1;

    ctx.save();
    ctx.strokeStyle = "#111827";
    ctx.fillStyle = "#111827";
    ctx.lineWidth = 1.4;
    ctx.font = "bold 13px sans-serif";

    const barH = 11;
    const x0 = xCenter - barPx / 2;

    if (style === "arcgis") {
      // Negative split + 4 main divisions matching CLI ArcGIS checkerboard scale bar
      const divs = [0, 0.1, 0.2, 0.4, 0.6, 0.8, 1.0];
      const labels = [
        Math.round((0.2 * totalBarM) / factor),
        Math.round((0.1 * totalBarM) / factor),
        0,
        Math.round((0.2 * totalBarM) / factor),
        Math.round((0.4 * totalBarM) / factor),
        Math.round((0.6 * totalBarM) / factor),
        Math.round((0.8 * totalBarM) / factor),
      ];
      const halfH = barH / 2;
      for (let i = 0; i < divs.length - 1; i++) {
        const sx = x0 + divs[i] * barPx;
        const sw = (divs[i + 1] - divs[i]) * barPx;
        const isDark = i % 2 === 0;
        ctx.fillStyle = isDark ? "#111827" : "#ffffff";
        ctx.fillRect(sx, yBase - barH, sw, halfH);
        ctx.strokeRect(sx, yBase - barH, sw, halfH);
        ctx.fillStyle = isDark ? "#ffffff" : "#111827";
        ctx.fillRect(sx, yBase - halfH, sw, halfH);
        ctx.strokeRect(sx, yBase - halfH, sw, halfH);
      }

      ctx.textAlign = "center";
      ctx.fillStyle = "#111827";
      divs.forEach((f, idx) => {
        const tx = x0 + f * barPx;
        ctx.beginPath();
        ctx.moveTo(tx, yBase - barH - 4);
        ctx.lineTo(tx, yBase);
        ctx.stroke();
        ctx.fillText(String(labels[idx]), tx, yBase - barH - 9);
      });
      ctx.textAlign = "left";
      ctx.fillText(unit, x0 + barPx + 10, yBase - 1);
    } else if (style === "alternating") {
      const segs = 4;
      const segW = barPx / segs;
      for (let i = 0; i < segs; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#111827" : "#ffffff";
        ctx.fillRect(x0 + i * segW, yBase - barH, segW, barH);
        ctx.strokeRect(x0 + i * segW, yBase - barH, segW, barH);
      }
      ctx.fillStyle = "#111827";
      ctx.textAlign = "center";
      ctx.fillText("0", x0, yBase - barH - 7);
      ctx.fillText(`${Math.round(totalBarM / (2 * factor))}`, x0 + barPx / 2, yBase - barH - 7);
      ctx.fillText(`${Math.round(totalBarM / factor)} ${unit}`, x0 + barPx, yBase - barH - 7);
    } else {
      ctx.beginPath();
      ctx.moveTo(x0, yBase - 8);
      ctx.lineTo(x0, yBase);
      ctx.lineTo(x0 + barPx, yBase);
      ctx.lineTo(x0 + barPx, yBase - 8);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillText("0", x0, yBase - 12);
      ctx.fillText(`${Math.round(totalBarM / factor)} ${unit}`, x0 + barPx, yBase - 12);
    }
    ctx.restore();
  }

  function renderPrintCanvas(offscreen) {
    const [cw, ch] = resolvePagePixels();
    canvas.width = cw;
    canvas.height = ch;

    const showGrid = $("gridCheck").checked;
    const padL = showGrid ? 115 : 32;
    const padR = 32;
    const padT = 32;
    const padB = showGrid ? 72 : 32;
    const boxW = cw - padL - padR;
    const boxH = ch - padT - padB;

    // White page
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cw, ch);

    // Clip to neatline box and draw raster centered with equal aspect
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, boxW, boxH);
    ctx.clip();

    const reserveTop = 58;
    const reserveBot = 48;
    const availH = boxH - reserveTop - reserveBot;
    const imgRatio = offscreen.width / offscreen.height;
    let drawW = boxW * 0.92;
    let drawH = drawW / imgRatio;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * imgRatio;
    }
    const imgX = padL + (boxW - drawW) / 2;
    const imgY = padT + reserveTop + (availH - drawH) / 2;
    state.lastPrintBox = { imgX, imgY, drawW, drawH };
    ctx.imageSmoothingEnabled = $("modeSelect").value !== "categorical";
    ctx.drawImage(offscreen, imgX, imgY, drawW, drawH);

    // Gridlines & coordinate ticks
    if (showGrid && state.boundsNative) {
      const [bx0, by0, bx1, by1] = state.boundsNative;
      ctx.strokeStyle = "rgba(100,116,139,0.28)";
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) {
        const gx = padL + (boxW * i) / 5;
        const gy = padT + (boxH * i) / 5;
        ctx.beginPath();
        ctx.moveTo(gx, padT);
        ctx.lineTo(gx, padT + boxH);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(padL, gy);
        ctx.lineTo(padL + boxW, gy);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();

      // Axis labels & ticks outside neatline
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#1e293b";
      ctx.font = "12px monospace";
      const isDeg = state.isGeographic;
      const unitPx = !state.isProjected && !state.isGeographic;

      ctx.textAlign = "center";
      for (let i = 0; i <= 4; i++) {
        const frac = (i + 0.5) / 5;
        const tx = padL + boxW * frac;
        const valX = bx0 + (bx1 - bx0) * frac;
        const lblX = isDeg ? `${valX.toFixed(2)}°` : Math.round(valX).toLocaleString();
        ctx.beginPath();
        ctx.moveTo(tx, padT + boxH);
        ctx.lineTo(tx, padT + boxH + 5);
        ctx.stroke();
        ctx.fillText(lblX, tx, padT + boxH + 20);
      }

      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let i = 0; i <= 4; i++) {
        const frac = (i + 0.5) / 5;
        const ty = padT + boxH * frac;
        const valY = by1 - (by1 - by0) * frac;
        const lblY = isDeg ? `${valY.toFixed(2)}°` : Math.round(valY).toLocaleString();
        ctx.beginPath();
        ctx.moveTo(padL - 5, ty);
        ctx.lineTo(padL, ty);
        ctx.stroke();
        ctx.fillText(lblY, padL - 9, ty);
      }

      ctx.font = "bold 13.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(isDeg ? "Longitude (°)" : unitPx ? "Column (px)" : "Easting (m)", padL + boxW / 2, ch - 18);

      ctx.save();
      ctx.translate(22, padT + boxH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(isDeg ? "Latitude (°)" : unitPx ? "Row (px)" : "Northing (m)", 0, 0);
      ctx.restore();
    } else {
      ctx.restore();
    }

    // Crisp outer neatline border
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.strokeRect(padL, padT, boxW, boxH);

    // Map Title
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText($("titleInput").value || state.fileName || "LULC Map", padL + boxW / 2, padT + 18);

    // North Arrow
    drawNorthArrow(padL + boxW - 76, padT + 86, 36, $("arrowStyleSelect").value);

    // Scale Bar
    drawScaleBar(padL + boxW / 2, padT + boxH - 18, boxW, $("scalebarStyleSelect").value);

    // Bottom-left Legend card
    const mode = $("modeSelect").value;
    const visClasses = state.classes.filter((c) => c.visible !== false);
    if (mode === "categorical" && visClasses.length) {
      const shown = visClasses.slice(0, 10);
      const legW = 250;
      const rowH = 24;
      const legH = 38 + shown.length * rowH;
      const lx = padL + 18;
      const ly = padT + boxH - legH - 18;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fillRect(lx, ly, legW, legH);
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1;
      ctx.strokeRect(lx, ly, legW, legH);

      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("Legend", lx + 12, ly + 10);

      ctx.font = "12.5px sans-serif";
      shown.forEach((cls, idx) => {
        const ry = ly + 36 + idx * rowH;
        ctx.fillStyle = rgbToHex(cls.rgb);
        ctx.fillRect(lx + 12, ry, 24, 15);
        ctx.strokeStyle = "#475569";
        ctx.strokeRect(lx + 12, ry, 24, 15);
        ctx.fillStyle = "#0f172a";
        ctx.fillText(cls.name.slice(0, 26), lx + 44, ry + 1);
      });
    } else if (mode === "index" || mode === "singleband") {
      const lx = padL + 18;
      const ly = padT + boxH - 70;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fillRect(lx, ly, 230, 52);
      ctx.strokeStyle = "#64748b";
      ctx.strokeRect(lx, ly, 230, 52);
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 12.5px sans-serif";
      ctx.textAlign = "left";
      const isSb = mode === "singleband" && state.sbStats;
      const titleTxt = isSb ? `BAND ${state.sbStats.band}` : $("indexType").value.toUpperCase();
      ctx.fillText(titleTxt, lx + 10, ly + 8);
      const cmap = isSb ? state.sbStats.cmap : $("idxCmap").value;
      const invert = isSb ? state.sbStats.invert : ($("idxInvertCheck") ? $("idxInvertCheck").checked : false);
      for (let x = 0; x < 200; x++) {
        const rgb = colormapLookup(cmap, x / 199, invert);
        ctx.fillStyle = rgbToHex(rgb);
        ctx.fillRect(lx + 14 + x, ly + 28, 2, 12);
      }
      ctx.font = "11px monospace";
      ctx.fillStyle = "#0f172a";
      const loLbl = isSb ? state.sbStats.lo.toFixed(1) : "-1.0";
      const midLbl = isSb ? ((state.sbStats.lo + state.sbStats.hi) / 2).toFixed(1) : "0.0";
      const hiLbl = isSb ? state.sbStats.hi.toFixed(1) : "+1.0";
      ctx.fillText(loLbl, lx + 14, ly + 42);
      ctx.fillText(midLbl, lx + 98, ly + 42);
      ctx.fillText(hiLbl, lx + 184, ly + 42);
    }
  }

  function renderMetaAndAnalytics() {
    const profileLabel = state.isCategorical
      ? "categorical-classified"
      : state.bandsCount >= 3
        ? "optical-multispectral"
        : "single-band";
    $("profileBadge").innerHTML = `<code>${profileLabel}</code>`;
    $("statusText").innerHTML = `<strong>${state.fileName}</strong> loaded (${state.width.toLocaleString()} × ${state.height.toLocaleString()} px, rendered client-side at ${state.readW} × ${state.readH})`;

    const gsdText = state.gsdX ? `${state.gsdX.toFixed(2)} × ${state.gsdY.toFixed(2)} m` : "N/A";
    const totalHa = state.pixelAreaM2 ? ((state.width * state.height * state.pixelAreaM2) / 10000).toLocaleString(undefined, { maximumFractionDigits: 2 }) + " ha" : "N/A";
    const cards = [
      ["Dimensions", `${state.width.toLocaleString()} × ${state.height.toLocaleString()} px`],
      ["Bands / Size", `${state.bandsCount} band(s) · ${formatBytes(state.fileSizeBytes)}`],
      ["CRS", state.crsLabel],
      ["GSD / Area", `${gsdText} · ${totalHa}`],
    ];
    $("metaGrid").innerHTML = cards
      .map(([k, v]) => `<div class="meta-item"><span>${k}</span><strong>${v}</strong></div>`)
      .join("");

    const wrap = $("analyticsWrap");
    if (state.statsRows.length) {
      wrap.innerHTML = `
        <table>
          <thead>
            <tr>
              <th>ID</th><th>Label</th><th>Color</th>
              <th class="num">Pixels (est.)</th><th class="num">Share %</th>
              <th class="num">Area (ha)</th><th class="num">Area (km²)</th>
            </tr>
          </thead>
          <tbody>
            ${state.statsRows
              .map(
                (r) => `<tr>
                  <td><code>${r.id}</code></td>
                  <td>${r.name}</td>
                  <td><span class="swatch-pill"><span class="swatch-box" style="background:${r.hex}"></span>${r.hex}</span></td>
                  <td class="num">${r.pixels.toLocaleString()}</td>
                  <td class="num">${r.percent.toFixed(2)}%</td>
                  <td class="num">${r.area_ha !== null ? r.area_ha.toLocaleString() : "—"}</td>
                  <td class="num">${r.area_km2 !== null ? r.area_km2.toLocaleString() : "—"}</td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>`;
    } else if (state.indexStats) {
      const s = state.indexStats;
      wrap.innerHTML = `<div style="font-size:13.5px;"><strong>${s.index}</strong> (Bands ${s.bandA}, ${s.bandB}) · Min: <code>${s.min}</code> · Max: <code>${s.max}</code> · Mean: <code>${s.mean}</code></div>`;
    } else if (state.sbStats) {
      const s = state.sbStats;
      wrap.innerHTML = `<div style="font-size:13.5px;"><strong>Singleband Pseudocolor — Band ${s.band}</strong> (<code>${s.stretch}</code>, ${s.cmap}) · Min: <code>${s.min}</code> · Max: <code>${s.max}</code> · Mean: <code>${s.mean}</code> · σ: <code>${s.std}</code></div>`;
    } else {
      wrap.innerHTML = `<div style="font-size:13.5px;color:#475569;">RGB Composite preview rendered from bands [${$("bandR").value}, ${$("bandG").value}, ${$("bandB").value}] (${$("rgbStretch")?.value || "p2_98"}, γ=${$("rgbGamma")?.value || "1.00"}).</div>`;
    }

    state.lastReport = {
      tool: "LULCkit Browser Studio",
      file_name: state.fileName,
      file_size_bytes: state.fileSizeBytes,
      width: state.width,
      height: state.height,
      bands: state.bandsCount,
      epsg: state.epsg,
      crs: state.crsLabel,
      gsd_m: state.gsdX ? [Number(state.gsdX.toFixed(4)), Number(state.gsdY.toFixed(4))] : null,
      bounds_wgs84: state.boundsWgs84,
      classes: state.statsRows,
      spectral_index: state.indexStats,
      singleband: state.sbStats,
    };
  }

  function escapeXml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function haversineMeters(p1, p2) {
    const R = 6371008.8;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(p2[1] - p1[1]);
    const dLon = toRad(p2[0] - p1[0]);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(p1[1])) * Math.cos(toRad(p2[1])) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  function geodesicAreaM2(pts) {
    if (pts.length < 3) return 0;
    const R = 6371008.8;
    const toRad = (d) => (d * Math.PI) / 180;
    let total = 0;
    for (let i = 0; i < pts.length; i++) {
      const [lon1, lat1] = pts[i];
      const [lon2, lat2] = pts[(i + 1) % pts.length];
      total += toRad(lon2 - lon1) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
    }
    return Math.abs((total * R * R) / 2);
  }

  function identifyAtColRow(col, row, lonLat = null) {
    if (!state.rasters || col < 0 || row < 0 || col >= state.readW || row >= state.readH) return;
    const idx = row * state.readW + col;
    const fullC = Math.round((col / state.readW) * state.width);
    const fullR = Math.round((row / state.readH) * state.height);
    const mode = $("modeSelect").value;
    const posStr = lonLat ? `${lonLat[0].toFixed(5)}°, ${lonLat[1].toFixed(5)}° · ` : "";
    let info = "";
    if (mode === "categorical") {
      const val = Math.round(state.rasters[0][idx]);
      const cls = state.classes.find((c) => c.id === val);
      info = cls ? `Class ${val} (${cls.name})` : `Value ${val}`;
    } else if (mode === "singleband") {
      const bi = Math.max(0, Math.min(state.bandsCount - 1, (parseInt($("sbBand").value, 10) || 1) - 1));
      const v = state.rasters[bi][idx];
      info = `Band ${bi + 1} = ${Number.isFinite(v) ? v.toFixed(4) : "nodata"}`;
    } else if (mode === "rgb") {
      const bi = ["bandR", "bandG", "bandB"].map((id) =>
        Math.max(0, Math.min(state.bandsCount - 1, (parseInt($(id).value, 10) || 1) - 1))
      );
      const vals = bi.map((b) => state.rasters[b][idx]);
      info = `RGB=[${vals.map((v) => (Number.isFinite(v) ? Number(v.toFixed(2)) : "na")).join(", ")}]`;
    } else {
      const ia = Math.max(0, Math.min(state.bandsCount - 1, (parseInt($("idxBandA").value, 10) || 1) - 1));
      const ib = Math.max(0, Math.min(state.bandsCount - 1, (parseInt($("idxBandB").value, 10) || 1) - 1));
      const va = state.rasters[ia][idx];
      const vb = state.rasters[ib][idx];
      const val = Math.abs(va + vb) < 1e-9 ? NaN : (va - vb) / (va + vb);
      info = `${$("indexType").value.toUpperCase()} = ${Number.isFinite(val) ? val.toFixed(4) : "nodata"}`;
    }
    $("identifyBar").textContent = `${posStr}px(${fullC}, ${fullR}): ${info}`;
  }

  function updateMeasureOverlay() {
    const pts = state.measurePoints;
    const feats = pts.map((c) => ({ type: "Feature", geometry: { type: "Point", coordinates: c } }));
    if (state.gisTool === "distance" && pts.length >= 2) {
      feats.push({ type: "Feature", geometry: { type: "LineString", coordinates: pts } });
      let dist = 0;
      for (let i = 1; i < pts.length; i++) dist += haversineMeters(pts[i - 1], pts[i]);
      $("identifyBar").textContent = `Distance (${pts.length} pts): ${dist >= 1000 ? `${(dist / 1000).toFixed(3)} km` : `${dist.toFixed(1)} m`}`;
    } else if (state.gisTool === "area" && pts.length >= 3) {
      feats.push({ type: "Feature", geometry: { type: "Polygon", coordinates: [[...pts, pts[0]]] } });
      const m2 = geodesicAreaM2(pts);
      const ha = m2 / 10000;
      $("identifyBar").textContent = `Area (${pts.length} vertices): ${ha.toFixed(2)} ha (${(m2 / 1e6).toFixed(4)} km²)`;
    } else if (pts.length >= 1) {
      $("identifyBar").textContent = `${state.gisTool === "area" ? "Area" : "Distance"}: click next point (${pts.length} placed)`;
    }
    if (state.map && state.map.getSource("measure-src")) {
      state.map.getSource("measure-src").setData({ type: "FeatureCollection", features: feats });
    }
  }

  function setGisTool(tool) {
    state.gisTool = tool;
    state.measurePoints = [];
    ["toolIdentifyBtn", "toolDistBtn", "toolAreaBtn"].forEach((id, i) => {
      const k = ["identify", "distance", "area"][i];
      $(id).classList.toggle("active", k === tool);
    });
    updateMeasureOverlay();
    if (tool === "identify") {
      $("identifyBar").textContent = "Identify active — click Print Map or Web Map to inspect pixel values";
    } else {
      if ($("webMapView").classList.contains("hidden")) $("tabWebMapBtn").click();
      $("identifyBar").textContent = `Measure ${tool} active — click points on the Interactive Web Map`;
    }
  }

  function syncMapLegend() {
    const leg = $("mapLegend");
    if (!leg) return;
    if (!state.rasters || !state.boundsWgs84) {
      leg.classList.add("hidden");
      return;
    }
    const mode = $("modeSelect").value;
    if (mode === "categorical" && state.classes.length) {
      const items = state.classes.filter((c) => c.visible !== false).slice(0, 10);
      leg.innerHTML =
        `<strong>${escapeXml($("titleInput").value || "Legend")}</strong>` +
        items
          .map(
            (c) =>
              `<div class="map-legend-item"><span class="map-legend-swatch" style="background:${rgbToHex(c.rgb)}"></span><span>${escapeXml(c.name)}</span></div>`
          )
          .join("");
      leg.classList.remove("hidden");
    } else if (mode === "index" && state.indexStats) {
      leg.innerHTML = `<strong>${state.indexStats.index}</strong><div>${state.indexStats.min} to ${state.indexStats.max} (mean ${state.indexStats.mean})</div>`;
      leg.classList.remove("hidden");
    } else if (mode === "singleband" && state.sbStats) {
      leg.innerHTML = `<strong>Band ${state.sbStats.band}</strong><div>${state.sbStats.lo} to ${state.sbStats.hi} (${state.sbStats.cmap})</div>`;
      leg.classList.remove("hidden");
    } else {
      leg.classList.add("hidden");
    }
  }

  function applyRasterLayerToMap() {
    if (!state.map || !state.boundsWgs84 || !state.overlayDataUrl) return;
    const [w, s, e, n] = state.boundsWgs84;
    const coords = [[w, n], [e, n], [e, s], [w, s]];
    const resamp = $("resampleSelect") ? $("resampleSelect").value : "nearest";
    const vis = !$("layerVisCheck") || $("layerVisCheck").checked ? "visible" : "none";
    const opacity = Number($("opacitySlider").value) / 100;

    const existing = state.map.getSource("lulc");
    if (existing) {
      existing.updateImage({ url: state.overlayDataUrl, coordinates: coords });
    } else {
      state.map.addSource("lulc", { type: "image", url: state.overlayDataUrl, coordinates: coords });
      const beforeId = state.map.getLayer("measure-fill") ? "measure-fill" : undefined;
      state.map.addLayer(
        {
          id: "lulc-layer",
          type: "raster",
          source: "lulc",
          layout: { visibility: vis },
          paint: { "raster-opacity": opacity, "raster-resampling": resamp },
        },
        beforeId
      );
    }
    if (state.map.getLayer("lulc-layer")) {
      state.map.setLayoutProperty("lulc-layer", "visibility", vis);
      state.map.setPaintProperty("lulc-layer", "raster-opacity", opacity);
      state.map.setPaintProperty("lulc-layer", "raster-resampling", resamp);
    }
  }

  function syncWebMap() {
    if ($("webMapView").classList.contains("hidden")) return;
    const hasRaster = Boolean(state.boundsWgs84 && state.overlayDataUrl);
    const bkey = $("basemapSelect").value;
    const bm = BASEMAP_TILES[bkey] || BASEMAP_TILES.esri_street;
    const projType = $("projSelect") ? $("projSelect").value : "globe";

    if (!state.map) {
      const center = hasRaster
        ? [(state.boundsWgs84[0] + state.boundsWgs84[2]) / 2, (state.boundsWgs84[1] + state.boundsWgs84[3]) / 2]
        : [90.34, 23.68];
      const zoom = hasRaster ? 6 : 2.3;

      state.map = new maplibregl.Map({
        container: "webMap",
        style: {
          version: 8,
          sources: {
            basemap: { type: "raster", tiles: bm.tiles, tileSize: 256, attribution: bm.attribution },
            "measure-src": { type: "geojson", data: { type: "FeatureCollection", features: [] } },
          },
          layers: [
            { id: "basemap-layer", type: "raster", source: "basemap" },
            {
              id: "measure-fill",
              type: "fill",
              source: "measure-src",
              filter: ["==", "$type", "Polygon"],
              paint: { "fill-color": "#0284c7", "fill-opacity": 0.25 },
            },
            {
              id: "measure-line",
              type: "line",
              source: "measure-src",
              paint: { "line-color": "#0ea5e9", "line-width": 2.5 },
            },
            {
              id: "measure-pts",
              type: "circle",
              source: "measure-src",
              filter: ["==", "$type", "Point"],
              paint: { "circle-radius": 4.5, "circle-color": "#ffffff", "circle-stroke-color": "#0284c7", "circle-stroke-width": 2 },
            },
          ],
        },
        center,
        zoom,
      });

      state.map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
      if (typeof maplibregl.GlobeControl === "function") {
        state.map.addControl(new maplibregl.GlobeControl(), "top-right");
      }
      if (typeof maplibregl.FullscreenControl === "function") {
        state.map.addControl(new maplibregl.FullscreenControl(), "top-right");
      }
      if (typeof maplibregl.GeolocateControl === "function") {
        state.map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true } }), "top-right");
      }
      state.map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");

      state.map.on("style.load", () => {
        if (typeof state.map.setProjection === "function") {
          state.map.setProjection({ type: projType });
        }
        if (hasRaster) applyRasterLayerToMap();
      });

      state.map.on("load", () => {
        if (hasRaster) {
          applyRasterLayerToMap();
          const [w, s, e, n] = state.boundsWgs84;
          state.map.fitBounds([[w, s], [e, n]], { padding: 30, duration: 500 });
        }
      });

      state.map.on("mousemove", (ev) => {
        const z = state.map.getZoom().toFixed(2);
        const modeLbl = $("projSelect")?.value === "mercator" ? "2D" : "3D Globe";
        $("mapCoords").textContent = `Lon: ${ev.lngLat.lng.toFixed(5)}°, Lat: ${ev.lngLat.lat.toFixed(5)}° · Z${z} · ${modeLbl}`;
      });

      state.map.on("click", (ev) => {
        const pt = [ev.lngLat.lng, ev.lngLat.lat];
        if (state.gisTool === "distance" || state.gisTool === "area") {
          state.measurePoints.push(pt);
          updateMeasureOverlay();
        } else if (state.boundsWgs84) {
          const [bw, bs, be, bn] = state.boundsWgs84;
          const col = Math.floor(((pt[0] - bw) / (be - bw)) * state.readW);
          const row = Math.floor(((bn - pt[1]) / (bn - bs)) * state.readH);
          identifyAtColRow(col, row, pt);
        } else {
          $("identifyBar").textContent = `World Coordinates: ${pt[0].toFixed(5)}°, ${pt[1].toFixed(5)}° (load a GeoTIFF to identify pixels)`;
        }
      });
    } else {
      state.map.resize();
      if (hasRaster) {
        applyRasterLayerToMap();
        const [w, s, e, n] = state.boundsWgs84;
        state.map.fitBounds([[w, s], [e, n]], { padding: 30, duration: 450 });
      }
    }
    syncMapLegend();
  }

  function renderAll() {
    if (!state.rasters) return;
    const off = buildRasterOffscreen();
    renderPrintCanvas(off);
    renderMetaAndAnalytics();
    syncWebMap();
  }

  // Event bindings
  $("copyInstallBtn").addEventListener("click", async () => {
    await navigator.clipboard.writeText($("installCmd").textContent);
    $("copyInstallBtn").textContent = "Copied!";
    setTimeout(() => ($("copyInstallBtn").textContent = "Copy"), 1500);
  });

  $("dropzone").addEventListener("click", () => $("fileInput").click());
  $("dropzone").addEventListener("dragover", (e) => {
    e.preventDefault();
    $("dropzone").classList.add("drag");
  });
  $("dropzone").addEventListener("dragleave", () => $("dropzone").classList.remove("drag"));
  $("dropzone").addEventListener("drop", (e) => {
    e.preventDefault();
    $("dropzone").classList.remove("drag");
    const f = e.dataTransfer.files[0];
    if (f) loadGeoTIFF(f, f.name, f.size);
  });
  $("fileInput").addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (f) loadGeoTIFF(f, f.name, f.size);
  });

  async function fetchAndLoadSample(urls, fileName, btn, idleLabel, busyLabel) {
    if (btn) {
      btn.disabled = true;
      btn.textContent = busyLabel;
    }
    try {
      startStudioLoader(`Loading ${fileName}`, `Connecting to ${fileName}...`);
      await yieldFrame();
      let resp = null;
      for (const u of urls) {
        const candidate = await fetch(u);
        if (candidate.ok) {
          resp = candidate;
          break;
        }
      }
      if (!resp) throw new Error("Sample GeoTIFF unavailable");

      let buf;
      const totalBytes = Number(resp.headers.get("Content-Length") || 0);
      if (resp.body && typeof resp.body.getReader === "function") {
        const reader = resp.body.getReader();
        const chunks = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.byteLength;
          const frac = totalBytes > 0 ? Math.min(1, received / totalBytes) : Math.min(0.9, received / 3_200_000);
          setStudioLoaderProgress(
            `Downloading sample COG (${formatBytes(received)})...`,
            6 + frac * 38,
            44,
            1,
            totalBytes > 0 ? `${formatBytes(received)} / ${formatBytes(totalBytes)}` : formatBytes(received)
          );
        }
        const merged = new Uint8Array(received);
        let offset = 0;
        for (const c of chunks) {
          merged.set(c, offset);
          offset += c.byteLength;
        }
        buf = merged.buffer;
      } else {
        buf = await resp.arrayBuffer();
      }
      await loadGeoTIFF(buf, fileName, buf.byteLength, true);
    } catch (err) {
      $("statusText").textContent = `Could not fetch sample GeoTIFF: ${err.message}`;
      abortStudioLoader();
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = idleLabel;
      }
    }
  }

  $("loadSampleBtn").addEventListener("click", () =>
    fetchAndLoadSample(
      ["demo/Bogura_Boro_Map_10m_2026.tif", "../examples/bogura_boro_2026/Bogura_Boro_Map_10m_2026.tif"],
      "Bogura_Boro_Map_10m_2026.tif",
      $("loadSampleBtn"),
      "Load Bogura 2026 (10m COG)",
      "Loading Bogura COG..."
    )
  );

  if ($("loadBangladeshBtn")) {
    $("loadBangladeshBtn").addEventListener("click", () =>
      fetchAndLoadSample(
        ["demo/Bangladesh_LULC_2025.tif", "../examples/bangladesh_lulc_2025/Bangladesh_LULC_2025.tif"],
        "Bangladesh_LULC_2025.tif",
        $("loadBangladeshBtn"),
        "Load Bangladesh 2025 LULC (COG)",
        "Loading Bangladesh COG..."
      )
    );
  }

  $("modeSelect").addEventListener("change", () => {
    const mode = $("modeSelect").value;
    if (mode === "diff" || mode === "zonal") {
      setActiveStudioTab(mode);
      return;
    }
    if (!$("diffView")?.classList.contains("hidden") || !$("zonalView")?.classList.contains("hidden")) {
      setActiveStudioTab("print");
    }
    updateControlVisibility();
    renderAll();
  });
  $("sbStretch").addEventListener("change", () => {
    updateControlVisibility();
    renderAll();
  });
  $("rgbGamma").addEventListener("input", () => {
    $("rgbGammaVal").textContent = Number($("rgbGamma").value).toFixed(2);
    renderAll();
  });
  $("paletteSelect").addEventListener("change", () => {
    applyPaletteToClasses($("paletteSelect").value);
    renderClassEditorRows();
    renderAll();
  });
  $("invertPalBtn").addEventListener("click", () => {
    if (state.classes.length < 2) return;
    const cols = state.classes.map((c) => c.rgb).reverse();
    state.classes.forEach((c, i) => {
      c.rgb = cols[i];
    });
    renderClassEditorRows();
    renderAll();
  });
  $("randomPalBtn").addEventListener("click", () => {
    state.classes.forEach((c) => {
      if (c.id !== 0) {
        c.rgb = [
          Math.floor(40 + Math.random() * 195),
          Math.floor(40 + Math.random() * 195),
          Math.floor(40 + Math.random() * 195),
        ];
      }
    });
    renderClassEditorRows();
    renderAll();
  });
  $("rgbPresetSelect").addEventListener("change", () => {
    const v = $("rgbPresetSelect").value;
    if (v !== "custom") {
      const [r, g, b] = v.split(",").map(Number);
      $("bandR").value = r;
      $("bandG").value = g;
      $("bandB").value = b;
      renderAll();
    }
  });

  [
    "titleInput", "sbBand", "sbStretch", "sbMin", "sbMax", "sbCmap", "sbInvertCheck",
    "bandR", "bandG", "bandB", "rgbStretch", "indexType", "idxBandA", "idxBandB", "idxCmap",
    "idxInvertCheck", "pageSizeSelect", "orientationSelect", "arrowStyleSelect",
    "scalebarStyleSelect", "gridCheck",
  ].forEach((id) => {
    $(id).addEventListener("input", renderAll);
    $(id).addEventListener("change", renderAll);
  });

  canvas.addEventListener("click", (ev) => {
    if (!state.lastPrintBox || !state.rasters) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((ev.clientX - rect.left) * canvas.width) / rect.width;
    const cy = ((ev.clientY - rect.top) * canvas.height) / rect.height;
    const { imgX, imgY, drawW, drawH } = state.lastPrintBox;
    if (cx < imgX || cx > imgX + drawW || cy < imgY || cy > imgY + drawH) return;
    const fx = (cx - imgX) / drawW;
    const fy = (cy - imgY) / drawH;
    const col = Math.floor(fx * state.readW);
    const row = Math.floor(fy * state.readH);
    let lonLat = null;
    if (state.boundsWgs84) {
      const [w, s, e, n] = state.boundsWgs84;
      lonLat = [w + fx * (e - w), n - fy * (n - s)];
    }
    identifyAtColRow(col, row, lonLat);
  });

  $("toolIdentifyBtn").addEventListener("click", () => setGisTool("identify"));
  $("toolDistBtn").addEventListener("click", () => setGisTool("distance"));
  $("toolAreaBtn").addEventListener("click", () => setGisTool("area"));
  $("toolClearMeasureBtn").addEventListener("click", () => {
    state.measurePoints = [];
    updateMeasureOverlay();
    $("identifyBar").textContent = "Measurements cleared";
  });

  function setActiveStudioTab(tab) {
    const map = {
      print: [$("tabPrintBtn"), $("printView")],
      webmap: [$("tabWebMapBtn"), $("webMapView")],
      diff: [$("tabDiffBtn"), $("diffView")],
      zonal: [$("tabZonalBtn"), $("zonalView")],
    };
    const isToolTab = tab === "diff" || tab === "zonal";
    document.querySelector(".gis-toolbar")?.classList.toggle("hidden", isToolTab);
    if ($("modeSelect")) {
      if (isToolTab) {
        $("modeSelect").value = tab;
      } else if ($("modeSelect").value === "diff" || $("modeSelect").value === "zonal") {
        $("modeSelect").value = "categorical";
        updateControlVisibility();
      }
    }
    Object.entries(map).forEach(([k, [btn, view]]) => {
      if (btn) btn.classList.toggle("active", k === tab);
      if (view) view.classList.toggle("hidden", k !== tab);
    });
    if (tab === "webmap") syncWebMap();
  }

  $("tabPrintBtn").addEventListener("click", () => setActiveStudioTab("print"));
  $("tabWebMapBtn").addEventListener("click", () => setActiveStudioTab("webmap"));
  if ($("tabDiffBtn")) $("tabDiffBtn").addEventListener("click", () => setActiveStudioTab("diff"));
  if ($("tabZonalBtn")) $("tabZonalBtn").addEventListener("click", () => setActiveStudioTab("zonal"));

  $("projSelect")?.addEventListener("change", () => {
    if (state.map && typeof state.map.setProjection === "function") {
      state.map.setProjection({ type: $("projSelect").value });
    }
  });
  $("basemapSelect").addEventListener("change", () => {
    if (!state.map) return;
    const bm = BASEMAP_TILES[$("basemapSelect").value] || BASEMAP_TILES.esri_street;
    state.map.getSource("basemap").setTiles(bm.tiles);
  });
  $("layerVisCheck")?.addEventListener("change", () => {
    if (state.map && state.map.getLayer("lulc-layer")) {
      state.map.setLayoutProperty("lulc-layer", "visibility", $("layerVisCheck").checked ? "visible" : "none");
    }
  });
  $("resampleSelect").addEventListener("change", () => {
    if (state.map && state.map.getLayer("lulc-layer")) {
      state.map.setPaintProperty("lulc-layer", "raster-resampling", $("resampleSelect").value);
    }
  });
  $("zoomWorldBtn")?.addEventListener("click", () => {
    if (state.map) {
      state.map.flyTo({ center: [20, 20], zoom: 1.6, pitch: 0, bearing: 0, duration: 900 });
    }
  });
  $("zoomLayerBtn").addEventListener("click", () => {
    if (state.map && state.boundsWgs84) {
      const [w, s, e, n] = state.boundsWgs84;
      state.map.fitBounds([[w, s], [e, n]], { padding: 30, duration: 500 });
    }
  });
  $("mapSearchForm")?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const q = ($("mapSearchInput")?.value || "").trim();
    if (!q || !state.map) return;
    const coordMatch = q.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (coordMatch) {
      const a = Number(coordMatch[1]);
      const b = Number(coordMatch[2]);
      const [lat, lon] = Math.abs(a) > 90 && Math.abs(b) <= 90 ? [b, a] : [a, b];
      if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
        state.map.flyTo({ center: [lon, lat], zoom: 9, duration: 900 });
        $("identifyBar").textContent = `Flew to ${lon.toFixed(4)}°, ${lat.toFixed(4)}°`;
        return;
      }
    }
    try {
      $("identifyBar").textContent = `Searching "${q}"...`;
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`);
      const rows = await res.json();
      if (!rows.length) {
        $("identifyBar").textContent = `No place found for "${q}"`;
        return;
      }
      const hit = rows[0];
      const lon = Number(hit.lon);
      const lat = Number(hit.lat);
      state.map.flyTo({ center: [lon, lat], zoom: 8, duration: 1000 });
      $("identifyBar").textContent = `Found: ${hit.display_name.split(",").slice(0, 2).join(",")} (${lon.toFixed(3)}°, ${lat.toFixed(3)}°)`;
    } catch (err) {
      $("identifyBar").textContent = `Search failed: ${err.message}`;
    }
  });
  $("opacitySlider").addEventListener("input", () => {
    const op = Number($("opacitySlider").value);
    $("opacityVal").textContent = `${op}%`;
    if (state.map && state.map.getLayer("lulc-layer")) {
      state.map.setPaintProperty("lulc-layer", "raster-opacity", op / 100);
    }
  });

  function downloadBlob(blob, filename) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  $("downloadPngBtn").addEventListener("click", () => {
    const stem = (state.fileName || "lulckit").replace(/\.(tiff?|tif)$/i, "");
    canvas.toBlob((blob) => blob && downloadBlob(blob, `${stem}_preview.png`), "image/png");
    window.dispatchEvent(new CustomEvent("lulckit:export", { detail: { format: "png" } }));
  });

  $("downloadCsvBtn").addEventListener("click", () => {
    const stem = (state.fileName || "lulckit").replace(/\.(tiff?|tif)$/i, "");
    let csv = "";
    if (state.statsRows.length) {
      csv = "class_id,class_name,hex_color,pixels,percent,area_m2,area_ha,area_km2\n" +
        state.statsRows
          .map((r) => `${r.id},"${r.name.replace(/"/g, '""')}",${r.hex},${r.pixels},${r.percent},${r.area_m2 ?? ""},${r.area_ha ?? ""},${r.area_km2 ?? ""}`)
          .join("\n");
    } else if (state.indexStats) {
      const s = state.indexStats;
      csv = `index,band_a,band_b,valid_pixels,min,max,mean\n${s.index},${s.bandA},${s.bandB},${s.valid_pixels},${s.min},${s.max},${s.mean}\n`;
    } else if (state.sbStats) {
      const s = state.sbStats;
      csv = `band,stretch,cmap,min,max,mean,std\n${s.band},${s.stretch},${s.cmap},${s.min},${s.max},${s.mean},${s.std}\n`;
    } else {
      csv = `file_name,width,height,bands\n"${state.fileName}",${state.width},${state.height},${state.bandsCount}\n`;
    }
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${stem}_summary.csv`);
    window.dispatchEvent(new CustomEvent("lulckit:export", { detail: { format: "csv" } }));
  });

  $("downloadJsonBtn").addEventListener("click", () => {
    const stem = (state.fileName || "lulckit").replace(/\.(tiff?|tif)$/i, "");
    downloadBlob(
      new Blob([JSON.stringify(state.lastReport, null, 2)], { type: "application/json" }),
      `${stem}_report.json`
    );
    window.dispatchEvent(new CustomEvent("lulckit:export", { detail: { format: "json" } }));
  });

  $("downloadQmlBtn").addEventListener("click", () => {
    const stem = (state.fileName || "lulckit").replace(/\.(tiff?|tif)$/i, "");
    let qml = "";
    if ($("modeSelect").value === "categorical" && state.classes.length) {
      const rows = state.classes
        .map((c) => `        <paletteEntry value="${c.id}" color="${rgbToHex(c.rgb).toLowerCase()}" alpha="${c.visible !== false ? 255 : 0}" label="${escapeXml(c.name)}"/>`)
        .join("\n");
      qml = `<!DOCTYPE qgis PUBLIC "http://mrcc.com/qgis.dtd" "SYSTEM">\n<qgis version="3.34.0" styleCategories="Symbology">\n  <pipe>\n    <rasterrenderer type="paletted" band="1" opacity="1" alphaBand="-1">\n      <colorPalette>\n${rows}\n      </colorPalette>\n    </rasterrenderer>\n  </pipe>\n</qgis>\n`;
    } else {
      const isSb = $("modeSelect").value === "singleband" && state.sbStats;
      const lo = isSb ? state.sbStats.lo : -1;
      const hi = isSb ? state.sbStats.hi : 1;
      const cmap = isSb ? state.sbStats.cmap : $("idxCmap").value;
      const inv = isSb ? state.sbStats.invert : $("idxInvertCheck").checked;
      const band = isSb ? state.sbStats.band : 1;
      const items = [0, 0.25, 0.5, 0.75, 1]
        .map((t) => {
          const val = (lo + (hi - lo) * t).toFixed(4);
          return `          <item value="${val}" color="${rgbToHex(colormapLookup(cmap, t, inv)).toLowerCase()}" alpha="255" label="${val}"/>`;
        })
        .join("\n");
      qml = `<!DOCTYPE qgis PUBLIC "http://mrcc.com/qgis.dtd" "SYSTEM">\n<qgis version="3.34.0" styleCategories="Symbology">\n  <pipe>\n    <rasterrenderer type="singlebandpseudocolor" band="${band}" classificationMin="${lo}" classificationMax="${hi}" opacity="1">\n      <rastershader>\n        <colorrampshader colorRampType="INTERPOLATED">\n${items}\n        </colorrampshader>\n      </rastershader>\n    </rasterrenderer>\n  </pipe>\n</qgis>\n`;
    }
    downloadBlob(new Blob([qml], { type: "application/xml;charset=utf-8" }), `${stem}.qml`);
  });

  $("downloadSldBtn").addEventListener("click", () => {
    const stem = (state.fileName || "lulckit").replace(/\.(tiff?|tif)$/i, "");
    const safeStem = escapeXml(stem);
    let entries = "";
    let cmType = "values";
    if ($("modeSelect").value === "categorical" && state.classes.length) {
      entries = state.classes
        .map((c) => `            <ColorMapEntry color="${rgbToHex(c.rgb)}" quantity="${c.id}" label="${escapeXml(c.name)}" opacity="${c.visible !== false ? "1.0" : "0.0"}"/>`)
        .join("\n");
    } else {
      cmType = "ramp";
      const isSb = $("modeSelect").value === "singleband" && state.sbStats;
      const lo = isSb ? state.sbStats.lo : -1;
      const hi = isSb ? state.sbStats.hi : 1;
      const cmap = isSb ? state.sbStats.cmap : $("idxCmap").value;
      const inv = isSb ? state.sbStats.invert : $("idxInvertCheck").checked;
      entries = [0, 0.25, 0.5, 0.75, 1]
        .map((t) => {
          const val = (lo + (hi - lo) * t).toFixed(4);
          return `            <ColorMapEntry color="${rgbToHex(colormapLookup(cmap, t, inv))}" quantity="${val}" label="${val}" opacity="1.0"/>`;
        })
        .join("\n");
    }
    const sld = `<?xml version="1.0" encoding="UTF-8"?>\n<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld">\n  <NamedLayer>\n    <Name>${safeStem}</Name>\n    <UserStyle>\n      <Title>${safeStem}</Title>\n      <FeatureTypeStyle>\n        <Rule>\n          <RasterSymbolizer>\n            <ColorMap type="${cmType}">\n${entries}\n            </ColorMap>\n          </RasterSymbolizer>\n        </Rule>\n      </FeatureTypeStyle>\n    </UserStyle>\n  </NamedLayer>\n</StyledLayerDescriptor>\n`;
    downloadBlob(new Blob([sld], { type: "application/xml;charset=utf-8" }), `${stem}.sld`);
  });

  // --- Website UI Polish: Theme Toggle, Multi-Tab Install, Interactive Terminal, Compare Slider, GitHub Stars ---
  const themeBtn = $("themeToggle");
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    if (themeBtn) themeBtn.textContent = t === "dark" ? "Light" : "Dark";
    try { localStorage.setItem("lulckit-theme", t); } catch (_) {}
  }
  let savedTheme = "light";
  try { savedTheme = localStorage.getItem("lulckit-theme") || "light"; } catch (_) {}
  applyTheme(savedTheme);
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      applyTheme(cur === "dark" ? "light" : "dark");
    });
  }

  document.querySelectorAll(".install-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".install-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      $("installCmd").textContent = btn.dataset.cmd || "";
    });
  });

  const TERM_SCENARIOS = {
    inspect: {
      cmd: "lulc inspect examples/bogura_boro_2026/Bogura_Boro_Map_10m_2026.tif",
      html: `<span class="t-prompt">$</span> <span class="t-cmd">lulc inspect examples/bogura_boro_2026/Bogura_Boro_Map_10m_2026.tif</span>
<span class="t-dim">───────────── TIFF Profile: Bogura_Boro_Map_10m_2026.tif ─────────────</span>
  Size               2.56 MB (GTiff, LZW, COG overviews=[2,4,8,16,32])
  Dimensions         <span class="t-cyan">7,937 × 6,470 px</span> (51,352,390 px), 1 band (uint8)
  CRS / GSD          <span class="t-cyan">EPSG:32645 (WGS 84 / UTM zone 45N)</span> · 10.000 m/px
  Valid Area         <span class="t-green">513,523.9000 ha</span> (5,135.239 km²)
  WGS84 Centroid     [89.3576176, 24.830086]
  Detected Profile   <span class="t-green">categorical-classified</span> → model: <span class="t-amber">categorical</span>`,
    },
    map: {
      cmd: 'lulc map Bogura_Boro_Map_10m_2026.tif -o ./out/bogura --title "Boro Area Mapping for Bogura - 2026" --palette arcgis-crop --page-size a4 --html',
      html: `<span class="t-prompt">$</span> <span class="t-cmd">lulc map Bogura_Boro_Map_10m_2026.tif -o ./out/bogura --palette arcgis-crop --page-size a4 --html</span>
Running categorical (56 tiles) ━━━━━━━━━━━━━━━━━━━━━━ 56/56 0:00:01
  <span class="t-green">✔ Styled GeoTIFF</span>     out/bogura/Bogura_Boro_Map_10m_2026_lulc.tif (palette + overviews)
  <span class="t-green">✔ A4 Print Map</span>       out/bogura/Bogura_Boro_Map_10m_2026_preview.png (300 DPI)
  <span class="t-green">✔ Interactive HTML</span>   out/bogura/Bogura_Boro_Map_10m_2026_map.html (MapLibre GL JS)

  ID   Class Name                    Share     Area (ha)
  <span class="t-dim">0</span>    Non Boro                      79.42%    407,858.54 ha
  <span class="t-green">1</span>    Early/Normal Boro Rice         1.69%      8,661.46 ha
  <span class="t-amber">2</span>    Late-Transplanted Boro Rice   18.89%     97,003.90 ha`,
    },
    bands: {
      cmd: "lulc bands sentinel2.tif --index ndvi -o ./out/ndvi.tif --preview-out ./out/ndvi.png",
      html: `<span class="t-prompt">$</span> <span class="t-cmd">lulc bands sentinel2.tif --index ndvi -o ./out/ndvi.tif --preview-out ./out/ndvi.png</span>
<span class="t-dim">Streaming 1024×1024 windows · (NIR - Red) / (NIR + Red)</span>
  <span class="t-green">Computed NDVI</span> → ./out/ndvi.tif (float32, DEFLATE)
  Valid pixels: 100.0% | min=-0.412 | max=0.894 | mean=0.386
  <span class="t-cyan">Rendered A4 Print Map</span> → ./out/ndvi.png (RdYlGn colorbar + UTM grid)`,
    },
    clip: {
      cmd: "lulc clip Bogura_Boro_Map_10m_2026.tif bogura_district.geojson -o bogura_clip.tif",
      html: `<span class="t-prompt">$</span> <span class="t-cmd">lulc clip Bogura_Boro_Map_10m_2026.tif bogura_district.geojson -o bogura_clip.tif</span>
  Input Size     7,937 × 6,470 px (EPSG:32645)
  Clipped Size   5,214 × 4,890 px (1 band, GDAL ColorTable preserved)
  <span class="t-green">✔ Saved clipped GeoTIFF</span> → bogura_clip.tif`,
    },
    diff: {
      cmd: 'lulc diff boro_2020.tif boro_2025.tif -o ./diff_out --class-labels "1:Forest,2:Cropland,3:Built-up" --html',
      html: `<span class="t-prompt">$</span> <span class="t-cmd">lulc diff boro_2020.tif boro_2025.tif -o ./diff_out --class-labels "1:Forest,2:Cropland,3:Built-up" --html</span>
<span class="t-dim">Streaming 1024×1024 windows · Nearest-neighbor grid alignment</span>
  <span class="t-green">✔ Change GeoTIFF</span>      diff_out/boro_2020_vs_boro_2025_change.tif (0=Persist, 1=Changed)
  <span class="t-green">✔ Transition Matrix</span>   diff_out/boro_2020_vs_boro_2025_diff_matrix.csv (42.80 ha changed)
  <span class="t-cyan">✔ Interactive HTML</span>    diff_out/boro_2020_vs_boro_2025_change_map.html`,
    },
    stats: {
      cmd: "lulc stats lulc_2025.tif districts.geojson -o zonal.csv --zone-field name --json-out zonal.json",
      html: `<span class="t-prompt">$</span> <span class="t-cmd">lulc stats lulc_2025.tif districts.geojson -o zonal.csv --zone-field name --json-out zonal.json</span>
<span class="t-dim">Streaming 2048×2048 polygon bbox windows · WGS84 geodesic areas</span>
  Zone            Class           Pixels    Share    Area (ha)
  Bogura Sadar    Cropland       184,210    61.4%    1,842.10 ha
  Sherpur         Cropland       241,900    74.2%    2,419.00 ha
  <span class="t-green">✔ Exported CSV &amp; JSON</span> → zonal.csv, zonal.json`,
    },
  };

  let activeTermKey = "inspect";
  function renderTerminal(key) {
    activeTermKey = key in TERM_SCENARIOS ? key : "inspect";
    const out = $("termOutput");
    if (out) out.innerHTML = TERM_SCENARIOS[activeTermKey].html;
  }
  renderTerminal("inspect");

  document.querySelectorAll(".term-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".term-tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderTerminal(btn.dataset.term);
    });
  });

  const copyTermBtn = $("copyTermBtn");
  if (copyTermBtn) {
    copyTermBtn.addEventListener("click", async () => {
      const cmd = TERM_SCENARIOS[activeTermKey]?.cmd || "";
      if (navigator.clipboard) await navigator.clipboard.writeText(cmd);
      copyTermBtn.textContent = "Copied!";
      setTimeout(() => (copyTermBtn.textContent = "Copy cmd"), 1500);
    });
  }

  const SHOWCASES = {
    bogura: {
      heading: "Bogura District Boro Rice Mapping (10m COG)",
      sub: "Scrub between the unstyled 1-band input GeoTIFF (<code>7,937 × 6,470 px</code>, <code>EPSG:32645</code>, <code>513,523.90 ha</code>) and the automated LULCkit print map &amp; MapLibre viewer.",
      dlHref: "demo/Bogura_Boro_Map_10m_2026.tif",
      dlText: "Download Sample GeoTIFF (2.56 MB)",
      after: "demo/Bogura_Boro_Map_10m_2026_preview.png",
      afterFallback: "../examples/bogura_boro_2026/outputs/Bogura_Boro_Map_10m_2026_preview.png",
      before: "demo/Bogura_Boro_Map_10m_2026_input_preview.png",
      beforeFallback: "../examples/bogura_boro_2026/Bogura_Boro_Map_10m_2026_input_preview.png",
      mapHtml: "demo/Bogura_Boro_Map_10m_2026_map.html",
    },
    bangladesh: {
      heading: "Bangladesh National Land Use / Land Cover — 2025 (COG)",
      sub: "Scrub between the 9-class input GeoTIFF (<code>4,333 × 5,481 px</code>, <code>EPSG:4326</code>, <code>31,171,629 ha</code>) and the LULCkit Dynamic World print map &amp; MapLibre viewer.",
      dlHref: "demo/Bangladesh_LULC_2025.tif",
      dlText: "Download Bangladesh COG (3.00 MB)",
      after: "demo/Bangladesh_LULC_2025_preview.png",
      afterFallback: "../examples/bangladesh_lulc_2025/outputs/Bangladesh_LULC_2025_preview.png",
      before: "demo/Bangladesh_LULC_2025_input_preview.png",
      beforeFallback: "../examples/bangladesh_lulc_2025/Bangladesh_LULC_2025_input_preview.png",
      mapHtml: "demo/Bangladesh_LULC_2025_map.html",
    },
  };

  function selectShowcase(key) {
    const s = SHOWCASES[key] || SHOWCASES.bogura;
    if ($("exTabBogura")) $("exTabBogura").classList.toggle("active", key === "bogura");
    if ($("exTabBangladesh")) $("exTabBangladesh").classList.toggle("active", key === "bangladesh");
    if ($("exampleHeading")) $("exampleHeading").textContent = s.heading;
    if ($("exampleSub")) $("exampleSub").innerHTML = s.sub;
    if ($("exampleDownloadBtn")) {
      $("exampleDownloadBtn").href = s.dlHref;
      $("exampleDownloadBtn").textContent = s.dlText;
    }
    if ($("compareAfterImg")) {
      $("compareAfterImg").onerror = function () {
        this.onerror = null;
        this.src = s.afterFallback;
      };
      $("compareAfterImg").src = s.after;
    }
    if ($("compareBeforeImg")) {
      $("compareBeforeImg").onerror = function () {
        this.onerror = null;
        this.src = s.beforeFallback;
      };
      $("compareBeforeImg").src = s.before;
    }
    if ($("exampleMapLink")) $("exampleMapLink").href = s.mapHtml;
    if ($("exampleMapIframe")) $("exampleMapIframe").src = s.mapHtml;
  }

  if ($("exTabBogura")) $("exTabBogura").addEventListener("click", () => selectShowcase("bogura"));
  if ($("exTabBangladesh")) $("exTabBangladesh").addEventListener("click", () => selectShowcase("bangladesh"));

  const compareRange = $("compareRange");
  const compareBefore = $("compareBefore");
  const compareDivider = $("compareDivider");
  if (compareRange && compareBefore && compareDivider) {
    const updateSplit = () => {
      const pct = Number(compareRange.value);
      compareBefore.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
      compareDivider.style.left = `${pct}%`;
    };
    compareRange.addEventListener("input", updateSplit);
    updateSplit();
  }

  const promoVideo = $("promoVideo");
  const videoPlayerBox = $("videoPlayerBox");
  const videoPlayOverlay = $("videoPlayOverlay");
  const chapterBtns = Array.from(document.querySelectorAll(".chapter-btn"));
  if (promoVideo && videoPlayerBox) {
    // Keep clean poster + custom play pill unobstructed until playback begins
    promoVideo.controls = false;

    const enableControls = () => {
      promoVideo.controls = true;
    };
    const syncOverlay = () => {
      const playing = !promoVideo.paused && !promoVideo.ended;
      videoPlayerBox.classList.toggle("is-playing", playing);
      if (playing) enableControls();
    };
    const syncActiveChapter = () => {
      if (!chapterBtns.length) return;
      const now = promoVideo.currentTime || 0;
      let activeBtn = chapterBtns[0];
      for (const btn of chapterBtns) {
        if (Number(btn.dataset.seek || 0) <= now + 0.25) activeBtn = btn;
      }
      chapterBtns.forEach((b) => b.classList.toggle("active", b === activeBtn));
    };

    if (videoPlayOverlay) {
      videoPlayOverlay.addEventListener("click", () => {
        enableControls();
        promoVideo.play().catch(() => {});
      });
    }
    promoVideo.addEventListener("play", syncOverlay);
    promoVideo.addEventListener("ended", () => {
      videoPlayerBox.classList.remove("is-playing");
      promoVideo.controls = false;
    });
    promoVideo.addEventListener("timeupdate", syncActiveChapter);

    chapterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        enableControls();
        const target = Number(btn.dataset.seek || 0);
        promoVideo.currentTime = target;
        chapterBtns.forEach((b) => b.classList.toggle("active", b === btn));
        promoVideo.play().catch(() => {});
      });
    });
    syncActiveChapter();
  }

  // --- Client-Side Change Detection (Diff) & Zonal Polygon Statistics ---
  const toolState = { diffReport: null, zonalReport: null };

  function parseClassLabelsText(raw) {
    const map = new Map();
    if (!raw || !raw.trim()) return map;
    raw.split(",").forEach((tok) => {
      const idx = tok.indexOf(":");
      if (idx > 0) {
        const cid = parseInt(tok.slice(0, idx).trim(), 10);
        const name = tok.slice(idx + 1).trim();
        if (Number.isFinite(cid) && name) map.set(cid, name);
      }
    });
    return map;
  }

  function studioClassNamesMap() {
    const m = new Map();
    (state.classes || []).forEach((c) => m.set(Number(c.id), c.name));
    return m;
  }

  async function decodeSingleBandForTool(file, maxDim = 1200) {
    const tiff = await GeoTIFF.fromBlob(file);
    const image = await tiff.getImage();
    const width = image.getWidth();
    const height = image.getHeight();
    const scale = Math.min(1, maxDim / Math.max(width, height, 1));
    const readW = Math.max(1, Math.round(width * scale));
    const readH = Math.max(1, Math.round(height * scale));
    const rasters = await image.readRasters({ width: readW, height: readH, resampleMethod: "nearest" });
    const meta = extractSpatialMeta(image);
    const fd = image.fileDirectory || {};
    const nodata = fd.GDAL_NODATA !== undefined ? Number(fd.GDAL_NODATA) : null;
    const scaleArea = (width * height) / (readW * readH);
    const colorMap = new Map();
    if (fd.ColorMap && fd.ColorMap.length >= 6) {
      const nCols = Math.floor(fd.ColorMap.length / 3);
      for (let i = 0; i < Math.min(255, nCols); i++) {
        const r = fd.ColorMap[i] >> 8;
        const g = fd.ColorMap[i + nCols] >> 8;
        const b = fd.ColorMap[i + 2 * nCols] >> 8;
        if (r !== 0 || g !== 0 || b !== 0) colorMap.set(i, [r, g, b]);
      }
    }
    const gsdX = meta.gsdX || (meta.pixelAreaM2 ? Math.sqrt(meta.pixelAreaM2) : null);
    return {
      fileName: file.name,
      band: rasters[0],
      width,
      height,
      readW,
      readH,
      scaleArea,
      nodata: Number.isFinite(nodata) ? nodata : null,
      colorMap,
      ...meta,
      gsdX,
    };
  }

  function loadedStudioAsToolRaster() {
    if (!state.rasters || !state.rasters.length) return null;
    const scaleArea = (state.width * state.height) / (state.readW * state.readH);
    const colorMap = new Map((state.classes || []).map((c) => [Number(c.id), c.rgb]));
    return {
      fileName: state.fileName || "loaded_raster.tif",
      band: state.rasters[0],
      width: state.width,
      height: state.height,
      readW: state.readW,
      readH: state.readH,
      scaleArea,
      nodata: state.nodata ?? null,
      colorMap,
      epsg: state.epsg,
      crsLabel: state.crsLabel,
      isProjected: state.isProjected,
      isGeographic: state.isGeographic,
      boundsNative: state.boundsNative,
      boundsWgs84: state.boundsWgs84,
      pixelAreaM2: state.pixelAreaM2,
      gsdX: state.gsdX || (state.pixelAreaM2 ? Math.sqrt(state.pixelAreaM2) : null),
    };
  }

  const DIFF_TRANSITION_PALETTE = [
    [220, 38, 38],
    [245, 158, 11],
    [2, 132, 199],
    [124, 58, 237],
    [5, 150, 105],
    [219, 39, 119],
  ];
  const DIFF_OTHER_RGB = [71, 85, 105];

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function rasterToOffscreenCanvas(rw, rh, pixelRgbFn) {
    const off = document.createElement("canvas");
    off.width = rw;
    off.height = rh;
    const octx = off.getContext("2d");
    const imgData = octx.createImageData(rw, rh);
    const px = imgData.data;
    const len = rw * rh;
    for (let i = 0; i < len; i++) {
      const p = i * 4;
      const rgb = pixelRgbFn(i);
      if (rgb) {
        px[p] = rgb[0];
        px[p + 1] = rgb[1];
        px[p + 2] = rgb[2];
        px[p + 3] = 255;
      } else {
        px[p] = 248;
        px[p + 1] = 250;
        px[p + 2] = 252;
        px[p + 3] = 0;
      }
    }
    octx.putImageData(imgData, 0, 0);
    return off;
  }

  function drawDiffScaleBar(ctx, px0, pyBase, boxW, totalWidthM) {
    if (!totalWidthM || totalWidthM <= 0) return;
    const targetM = totalWidthM * 0.42;
    const steps = [50000, 40000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50];
    const totalBarM = steps.find((s) => s <= targetM) || Math.max(50, Math.round(targetM / 50) * 50);
    const barPx = Math.min(boxW * 0.62, Math.max(64, (totalBarM / totalWidthM) * boxW));
    const useKm = totalBarM >= 1000;
    const factor = useKm ? 1000 : 1;
    const unit = useKm ? "km" : "m";

    const padX = 8;
    const padTop = 18;
    const padBot = 7;
    const barH = 7;
    const halfH = barH / 2;
    const labelStr = `${Number((totalBarM / factor).toFixed(1)).toString()} ${unit}`;
    ctx.save();
    ctx.font = "bold 10px sans-serif";
    const unitW = ctx.measureText(unit).width;
    const boxPillW = barPx + padX * 2 + unitW + 8;
    const boxPillH = padTop + barH + padBot;
    roundRectPath(ctx, px0 - padX, pyBase - barH - padTop, boxPillW, boxPillH, 5);
    ctx.fillStyle = "rgba(255,255,255,0.90)";
    ctx.fill();
    ctx.strokeStyle = "rgba(148,163,184,0.65)";
    ctx.lineWidth = 0.8;
    ctx.stroke();

    const divs = [0, 0.125, 0.25, 0.5, 0.75, 1.0];
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 0.9;
    for (let i = 0; i < divs.length - 1; i++) {
      const sx = px0 + divs[i] * barPx;
      const sw = (divs[i + 1] - divs[i]) * barPx;
      const isDark = i % 2 === 0;
      ctx.fillStyle = isDark ? "#0f172a" : "#ffffff";
      ctx.fillRect(sx, pyBase - barH, sw, halfH);
      ctx.strokeRect(sx, pyBase - barH, sw, halfH);
      ctx.fillStyle = isDark ? "#ffffff" : "#0f172a";
      ctx.fillRect(sx, pyBase - halfH, sw, halfH);
      ctx.strokeRect(sx, pyBase - halfH, sw, halfH);
    }

    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const ticks = [
      [0, Number(((0.25 * totalBarM) / factor).toFixed(1)).toString()],
      [0.25, "0"],
      [0.5, Number(((0.25 * totalBarM) / factor).toFixed(1)).toString()],
      [0.75, Number(((0.5 * totalBarM) / factor).toFixed(1)).toString()],
      [1.0, Number(((0.75 * totalBarM) / factor).toFixed(1)).toString()],
    ];
    ticks.forEach(([f, txt]) => {
      const tx = px0 + f * barPx;
      ctx.beginPath();
      ctx.moveTo(tx, pyBase - barH - 2.5);
      ctx.lineTo(tx, pyBase - barH);
      ctx.stroke();
      ctx.fillText(txt, tx, pyBase - barH - 4);
    });
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(unit || labelStr, px0 + barPx + 6, pyBase - halfH);
    ctx.restore();
  }

  function drawDiffNorthArrow(ctx, cx, cy, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.90)";
    ctx.fill();
    ctx.strokeStyle = "rgba(148,163,184,0.65)";
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.translate(cx, cy + 2);
    ctx.strokeStyle = "#0f172a";
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("N", 0, -r - 4);

    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.lineTo(0, r * 0.72);
    ctx.lineTo(-r * 0.42, r * 0.92);
    ctx.closePath();
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.lineTo(r * 0.42, r * 0.92);
    ctx.lineTo(0, r * 0.72);
    ctx.closePath();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawDiffCanvas(payload) {
    const cv = $("diffCanvas");
    if (!cv) return;
    const {
      beforeVals,
      afterVals,
      changeArr,
      rw,
      rh,
      beforeData,
      afterData,
      transitions,
      classNet,
      labelOf,
      classColors,
      topTransitions,
      transColorByPair,
      summary,
    } = payload;

    const cw = 1500;
    const ch = 980;
    cv.width = cw;
    cv.height = ch;
    const ctx = cv.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, cw - 1.5, ch - 1.5);

    // Header band
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(2, 2, cw - 4, 82);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2, 84);
    ctx.lineTo(cw - 2, 84);
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 22px 'Space Grotesk', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const beforeShort = beforeData.fileName.replace(/\.tiff?$/i, "");
    const afterShort = afterData.fileName.replace(/\.tiff?$/i, "");
    ctx.fillText(`LULC Change Detection: ${beforeShort}  →  ${afterShort}`, 32, 18);

    const gsdTxt = beforeData.gsdX ? `${beforeData.gsdX.toFixed(beforeData.gsdX >= 10 ? 0 : 1)} m/px` : "Unprojected px";
    const areaTxt =
      summary.valid_area_ha !== null
        ? `Valid Overlap: ${summary.valid_area_ha.toLocaleString(undefined, { maximumFractionDigits: 1 })} ha (${summary.valid_overlap_pixels.toLocaleString()} px)`
        : `Valid Overlap: ${summary.valid_overlap_pixels.toLocaleString()} px`;
    ctx.fillStyle = "#475569";
    ctx.font = "13px Inter, sans-serif";
    ctx.fillText(`${beforeData.crsLabel || "Local Grid"}  ·  ${gsdTxt}  ·  ${areaTxt}`, 32, 50);

    // KPI Pill top-right
    const pillTxt =
      summary.changed_area_ha !== null
        ? `Changed: ${summary.change_percent.toFixed(2)}%  ·  ${summary.changed_area_ha.toLocaleString(undefined, { maximumFractionDigits: 1 })} ha`
        : `Changed: ${summary.change_percent.toFixed(2)}%  ·  ${summary.changed_pixels.toLocaleString()} px`;
    ctx.font = "bold 13.5px Inter, sans-serif";
    const pillW = Math.max(250, ctx.measureText(pillTxt).width + 32);
    roundRectPath(ctx, cw - pillW - 32, 24, pillW, 36, 18);
    ctx.fillStyle = "#fef2f2";
    ctx.fill();
    ctx.strokeStyle = "#fca5a5";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#b91c1c";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pillTxt, cw - pillW / 2 - 32, 42);

    // Offscreen rasters for A (Before), B (After), C (Color-coded Transitions on faded t1 backdrop)
    const offA = rasterToOffscreenCanvas(rw, rh, (i) => (beforeVals[i] >= 0 ? classColors.get(beforeVals[i]) : null));
    const offB = rasterToOffscreenCanvas(rw, rh, (i) => (afterVals[i] >= 0 ? classColors.get(afterVals[i]) : null));
    const offC = rasterToOffscreenCanvas(rw, rh, (i) => {
      const chFlag = changeArr[i];
      if (chFlag === 255) return null;
      if (chFlag === 0) {
        const base = classColors.get(beforeVals[i]) || [215, 222, 230];
        return [
          Math.round(base[0] * 0.22 + 241 * 0.78),
          Math.round(base[1] * 0.22 + 245 * 0.78),
          Math.round(base[2] * 0.22 + 249 * 0.78),
        ];
      }
      const key = `${beforeVals[i]}|${afterVals[i]}`;
      return transColorByPair.get(key) || DIFF_OTHER_RGB;
    });

    // Top row: 3 equal panels
    const gridLeft = 86;
    const gridRight = cw - 34;
    const gapX = 28;
    const panelW = Math.floor((gridRight - gridLeft - gapX * 2) / 3);
    const panelTop = 122;
    const panelH = 428;

    const panelSpecs = [
      { title: "A · Before (t1)", sub: beforeShort, off: offA, isChange: false, showYAxis: true },
      { title: "B · After (t2)", sub: afterShort, off: offB, isChange: false, showYAxis: false },
      { title: "C · Transitions & Change", sub: `${summary.change_percent.toFixed(1)}% Changed`, off: offC, isChange: true, showYAxis: false },
    ];

    const imgAspect = rw / Math.max(1, rh);
    let drawW = panelW - 20;
    let drawH = drawW / imgAspect;
    if (drawH > panelH - 20) {
      drawH = panelH - 20;
      drawW = drawH * imgAspect;
    }

    const bounds = beforeData.boundsNative;
    const isDeg = Boolean(beforeData.isGeographic);
    const isPx = !beforeData.isProjected && !beforeData.isGeographic;

    panelSpecs.forEach((spec, idx) => {
      const px = gridLeft + idx * (panelW + gapX);
      const py = panelTop;

      // Panel title
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 15px 'Space Grotesk', sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(spec.title, px, py - 6);
      ctx.fillStyle = "#64748b";
      ctx.font = "12px Inter, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(spec.sub.slice(0, 26), px + panelW, py - 6);

      // Panel background + neatline
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(px, py, panelW, panelH);

      const ix = px + (panelW - drawW) / 2;
      const iy = py + (panelH - drawH) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, panelW, panelH);
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(spec.off, ix, iy, drawW, drawH);

      // Subtle dashed coordinate gridlines
      ctx.strokeStyle = "rgba(100,116,139,0.22)";
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 0.9;
      for (let g = 1; g <= 3; g++) {
        const gx = px + (panelW * g) / 4;
        const gy = py + (panelH * g) / 4;
        ctx.beginPath();
        ctx.moveTo(gx, py);
        ctx.lineTo(gx, py + panelH);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px, gy);
        ctx.lineTo(px + panelW, gy);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      if (spec.isChange) {
        drawDiffNorthArrow(ctx, px + panelW - 26, py + 32, 13);
        if (beforeData.gsdX) {
          drawDiffScaleBar(ctx, px + 18, py + panelH - 16, drawW, beforeData.width * beforeData.gsdX);
        }
      }
      ctx.restore();

      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.25;
      ctx.strokeRect(px, py, panelW, panelH);

      // Coordinate axis ticks
      if (bounds) {
        const [bx0, by0, bx1, by1] = bounds;
        ctx.fillStyle = "#334155";
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1;
        ctx.font = "10.5px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        for (let t = 0; t <= 2; t++) {
          const frac = (t + 0.5) / 3;
          const tx = px + panelW * frac;
          const vx = bx0 + (bx1 - bx0) * frac;
          const lblX = isDeg ? `${vx.toFixed(2)}°` : Math.round(vx).toLocaleString();
          ctx.beginPath();
          ctx.moveTo(tx, py + panelH);
          ctx.lineTo(tx, py + panelH + 4);
          ctx.stroke();
          ctx.fillText(lblX, tx, py + panelH + 6);
        }
        ctx.fillStyle = "#64748b";
        ctx.font = "11px Inter, sans-serif";
        ctx.fillText(isDeg ? "Longitude (°)" : isPx ? "Column (px)" : "Easting (m)", px + panelW / 2, py + panelH + 22);

        if (spec.showYAxis) {
          ctx.fillStyle = "#334155";
          ctx.font = "10.5px monospace";
          ctx.textAlign = "right";
          ctx.textBaseline = "middle";
          for (let t = 0; t <= 3; t++) {
            const frac = (t + 0.5) / 4;
            const ty = py + panelH * frac;
            const vy = by1 - (by1 - by0) * frac;
            const lblY = isDeg ? `${vy.toFixed(2)}°` : Math.round(vy).toLocaleString();
            ctx.beginPath();
            ctx.moveTo(px - 4, ty);
            ctx.lineTo(px, ty);
            ctx.stroke();
            ctx.fillText(lblY, px - 7, ty);
          }
          ctx.save();
          ctx.translate(22, py + panelH / 2);
          ctx.rotate(-Math.PI / 2);
          ctx.fillStyle = "#64748b";
          ctx.font = "11.5px Inter, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(isDeg ? "Latitude (°)" : isPx ? "Row (px)" : "Northing (m)", 0, 0);
          ctx.restore();
        }
      }
    });

    // Bottom section: Legend card (left) + Net Gain/Loss diverging bar chart (right)
    const botTop = 602;
    const botH = 336;
    const leftCardW = 670;
    const rightCardX = 32 + leftCardW + 24;
    const rightCardW = cw - 32 - rightCardX;

    // Left Card: Legend
    roundRectPath(ctx, 32, botTop, leftCardW, botH, 10);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 14.5px 'Space Grotesk', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("Land Cover Classes & Major Transitions", 50, botTop + 16);

    // Sub-column 1: LULC Classes
    const col1X = 50;
    const col2X = 278;
    ctx.fillStyle = "#475569";
    ctx.font = "bold 11.5px Inter, sans-serif";
    ctx.fillText("LULC CLASSES (PANELS A & B)", col1X, botTop + 46);

    const sortedCids = Array.from(classColors.keys()).sort((a, b) => a - b).slice(0, 9);
    sortedCids.forEach((cid, i) => {
      const ry = botTop + 72 + i * 27;
      const rgb = classColors.get(cid);
      ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      ctx.fillRect(col1X, ry, 16, 16);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 0.8;
      ctx.strokeRect(col1X, ry, 16, 16);
      ctx.fillStyle = "#1e293b";
      ctx.font = "12.5px Inter, sans-serif";
      ctx.textBaseline = "middle";
      ctx.fillText(`${cid}: ${labelOf(cid)}`.slice(0, 24), col1X + 24, ry + 8);
    });

    // Sub-column 2: Transitions
    ctx.fillStyle = "#475569";
    ctx.font = "bold 11.5px Inter, sans-serif";
    ctx.textBaseline = "top";
    ctx.fillText("SPATIAL TRANSITIONS (PANEL C)", col2X, botTop + 46);

    const legendRows = topTransitions.map((t) => ({
      rgb: transColorByPair.get(`${t.from_class_id}|${t.to_class_id}`) || DIFF_OTHER_RGB,
      text: `${t.from_class_name} → ${t.to_class_name}`,
      stat:
        t.area_ha !== null
          ? `${t.percent.toFixed(1)}% (${t.area_ha.toLocaleString(undefined, { maximumFractionDigits: 1 })} ha)`
          : `${t.percent.toFixed(1)}% (${t.pixels.toLocaleString()} px)`,
    }));
    const changedTotalPairs = transitions.filter((t) => t.changed).length;
    if (changedTotalPairs > topTransitions.length) {
      const rest = transitions.filter((t) => t.changed).slice(topTransitions.length);
      const restPct = rest.reduce((s, r) => s + r.percent, 0);
      const restHa = rest.reduce((s, r) => s + (r.area_ha || 0), 0);
      legendRows.push({
        rgb: DIFF_OTHER_RGB,
        text: "Other transitions",
        stat: summary.valid_area_ha !== null ? `${restPct.toFixed(1)}% (${restHa.toFixed(1)} ha)` : `${restPct.toFixed(1)}%`,
      });
    }
    legendRows.push({
      rgb: [215, 222, 230],
      text: "No Change / Persistence",
      stat:
        summary.valid_area_ha !== null
          ? `${summary.persistence_percent.toFixed(1)}% (${(summary.valid_area_ha - (summary.changed_area_ha || 0)).toLocaleString(undefined, { maximumFractionDigits: 1 })} ha)`
          : `${summary.persistence_percent.toFixed(1)}%`,
    });

    legendRows.slice(0, 8).forEach((row, i) => {
      const ry = botTop + 72 + i * 31;
      ctx.fillStyle = `rgb(${row.rgb[0]},${row.rgb[1]},${row.rgb[2]})`;
      ctx.fillRect(col2X, ry + 2, 16, 16);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 0.8;
      ctx.strokeRect(col2X, ry + 2, 16, 16);

      ctx.fillStyle = "#0f172a";
      ctx.font = "600 12px Inter, sans-serif";
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillText(row.text.slice(0, 32), col2X + 24, ry + 10);

      ctx.fillStyle = "#475569";
      ctx.font = "11.5px monospace";
      ctx.textAlign = "right";
      ctx.fillText(row.stat, 32 + leftCardW - 18, ry + 10);
      ctx.textAlign = "left";
    });

    // Right Card: Net Area Change Diverging Bar Chart
    roundRectPath(ctx, rightCardX, botTop, rightCardW, botH, 10);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1;
    ctx.stroke();

    const useHaBar = classNet.some((n) => n.net_ha !== null);
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 14.5px 'Space Grotesk', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`Net Class Change (${useHaBar ? "Hectares" : "Pixels"} · Gain vs. Loss)`, rightCardX + 18, botTop + 16);

    const chartRows = classNet.slice(0, 8);
    const vals = chartRows.map((n) => (useHaBar ? n.net_ha || 0 : n.net_px || 0));
    const maxAbs = Math.max(1, ...vals.map((v) => Math.abs(v)));
    const labelColW = 140;
    const valPad = 78;
    const plotX = rightCardX + 18 + labelColW;
    const plotW = rightCardW - 36 - labelColW - valPad;
    const zeroX = plotX + plotW * 0.5;
    const plotTop = botTop + 54;
    const plotH = botH - 86;

    // Gridlines at -100%, -50%, 0, +50%, +100%
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    [-1, -0.5, 0.5, 1].forEach((f) => {
      const gx = zeroX + f * (plotW * 0.45);
      ctx.beginPath();
      ctx.moveTo(gx, plotTop);
      ctx.lineTo(gx, plotTop + plotH);
      ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.font = "10.5px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const tickV = f * maxAbs;
      ctx.fillText(useHaBar ? `${tickV >= 0 ? "+" : ""}${Math.round(tickV)}` : `${Math.round(tickV)}`, gx, plotTop + plotH + 6);
    });

    // Zero baseline
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(zeroX, plotTop - 4);
    ctx.lineTo(zeroX, plotTop + plotH + 4);
    ctx.stroke();
    ctx.fillStyle = "#334155";
    ctx.font = "bold 10.5px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("0", zeroX, plotTop + plotH + 6);

    const rowSlot = chartRows.length ? Math.min(40, plotH / chartRows.length) : 32;
    const barThick = Math.min(20, rowSlot * 0.58);
    chartRows.forEach((n, i) => {
      const val = vals[i];
      const cy = plotTop + (i + 0.5) * rowSlot;
      const cc = classColors.get(n.class_id) || [100, 116, 139];

      ctx.fillStyle = `rgb(${cc[0]},${cc[1]},${cc[2]})`;
      ctx.fillRect(rightCardX + 18, cy - 6, 12, 12);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 0.7;
      ctx.strokeRect(rightCardX + 18, cy - 6, 12, 12);

      ctx.fillStyle = "#1e293b";
      ctx.font = "12px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${n.class_id}: ${n.class_name}`.slice(0, 17), rightCardX + 36, cy);

      const barLen = (Math.abs(val) / maxAbs) * (plotW * 0.45);
      const bx = val >= 0 ? zeroX : zeroX - barLen;
      ctx.fillStyle = val >= 0 ? "#16a34a" : "#dc2626";
      ctx.fillRect(bx, cy - barThick / 2, Math.max(val === 0 ? 1.5 : 2, barLen), barThick);

      const valLabel = useHaBar
        ? `${val >= 0 ? "+" : ""}${val.toLocaleString(undefined, { maximumFractionDigits: 1 })} ha`
        : `${val >= 0 ? "+" : ""}${val.toLocaleString()} px`;
      ctx.fillStyle = val > 0 ? "#15803d" : val < 0 ? "#b91c1c" : "#64748b";
      ctx.font = "bold 11.5px monospace";
      ctx.textAlign = val >= 0 ? "left" : "right";
      ctx.fillText(valLabel, val >= 0 ? zeroX + barLen + 6 : zeroX - barLen - 6, cy);
    });

    // Footer
    ctx.fillStyle = "#64748b";
    ctx.font = "11.5px Inter, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText("LULCkit Browser Studio · 100% Client-Side GeoTIFF Change Detection", 32, ch - 12);
    ctx.textAlign = "right";
    ctx.fillText(`${beforeData.width.toLocaleString()} × ${beforeData.height.toLocaleString()} px · Nearest-Neighbor Grid Alignment`, cw - 32, ch - 12);
  }

  async function runBrowserDiff() {
    const statusEl = $("diffStatus");
    try {
      const useLoaded = $("diffUseLoadedCheck")?.checked;
      let beforeData = useLoaded ? loadedStudioAsToolRaster() : null;
      const beforeFile = $("diffBeforeInput")?.files?.[0];
      if (!beforeData && beforeFile) {
        statusEl.textContent = "Decoding Before (t1) GeoTIFF...";
        beforeData = await decodeSingleBandForTool(beforeFile);
      }
      const afterFile = $("diffAfterInput")?.files?.[0];
      if (!beforeData || !afterFile) {
        statusEl.textContent = "Please provide both Before (t1) and After (t2) classified GeoTIFFs.";
        return;
      }

      statusEl.textContent = "Decoding After (t2) GeoTIFF & computing transitions...";
      const afterData = await decodeSingleBandForTool(afterFile);

      const userLabels = parseClassLabelsText($("diffLabelsInput")?.value || "");
      const studioLabels = studioClassNamesMap();
      const labelOf = (cid) => userLabels.get(cid) || studioLabels.get(cid) || `Class ${cid}`;

      const rw = beforeData.readW;
      const rh = beforeData.readH;
      const bBand = beforeData.band;
      const aBand = afterData.band;
      const bNd = beforeData.nodata;
      const aNd = afterData.nodata;

      const sameBounds =
        beforeData.epsg === afterData.epsg &&
        beforeData.boundsNative &&
        afterData.boundsNative &&
        Math.abs(beforeData.boundsNative[0] - afterData.boundsNative[0]) < 1e-6 &&
        Math.abs(beforeData.boundsNative[1] - afterData.boundsNative[1]) < 1e-6 &&
        Math.abs(beforeData.boundsNative[2] - afterData.boundsNative[2]) < 1e-6 &&
        Math.abs(beforeData.boundsNative[3] - afterData.boundsNative[3]) < 1e-6 &&
        rw === afterData.readW &&
        rh === afterData.readH;

      const bMinX = beforeData.boundsNative[0];
      const bMinY = beforeData.boundsNative[1];
      const bMaxX = beforeData.boundsNative[2];
      const bMaxY = beforeData.boundsNative[3];
      const aMinX = afterData.boundsNative[0];
      const aMinY = afterData.boundsNative[1];
      const aMaxX = afterData.boundsNative[2];
      const aMaxY = afterData.boundsNative[3];
      const bDx = bMaxX - bMinX;
      const bDy = bMaxY - bMinY;
      const aDx = aMaxX - aMinX;
      const aDy = aMaxY - aMinY;

      let coordProj = null;
      if (!sameBounds && beforeData.epsg && afterData.epsg && beforeData.epsg !== afterData.epsg) {
        const bDef = ensureProjDef(beforeData.epsg);
        const aDef = ensureProjDef(afterData.epsg);
        if (bDef && aDef) coordProj = (x, y) => proj4(bDef, aDef, [x, y]);
      }

      const changeArr = new Uint8Array(rw * rh);
      changeArr.fill(255);
      const beforeVals = new Int16Array(rw * rh).fill(-1);
      const afterVals = new Int16Array(rw * rh).fill(-1);
      const seenClassIds = new Set();
      const transCounts = new Map();
      let validSample = 0;
      let changedSample = 0;

      for (let r = 0; r < rh; r++) {
        const yB = bMaxY - ((r + 0.5) / rh) * bDy;
        for (let c = 0; c < rw; c++) {
          const i = r * rw + c;
          const bv = Math.round(Number(bBand[i]));
          const bOk = Number.isFinite(bv) && bv >= 0 && bv !== 255 && (bNd === null || bv !== bNd);
          if (bOk) {
            beforeVals[i] = bv;
            seenClassIds.add(bv);
          }

          let av;
          if (sameBounds) {
            av = Math.round(Number(aBand[i]));
          } else {
            let xA = bMinX + ((c + 0.5) / rw) * bDx;
            let yA = yB;
            if (coordProj) [xA, yA] = coordProj(xA, yA);
            if (xA < aMinX || xA > aMaxX || yA < aMinY || yA > aMaxY) continue;
            const ac = Math.min(afterData.readW - 1, Math.max(0, Math.floor(((xA - aMinX) / aDx) * afterData.readW)));
            const ar = Math.min(afterData.readH - 1, Math.max(0, Math.floor(((aMaxY - yA) / aDy) * afterData.readH)));
            av = Math.round(Number(aBand[ar * afterData.readW + ac]));
          }
          const aOk = Number.isFinite(av) && av >= 0 && av !== 255 && (aNd === null || av !== aNd);
          if (aOk) {
            afterVals[i] = av;
            seenClassIds.add(av);
          }
          if (!bOk || !aOk) continue;

          validSample++;
          const isChg = bv !== av;
          changeArr[i] = isChg ? 1 : 0;
          if (isChg) changedSample++;
          const key = `${bv}|${av}`;
          transCounts.set(key, (transCounts.get(key) || 0) + 1);
        }
      }

      const pxAreaM2 = beforeData.pixelAreaM2 ? beforeData.pixelAreaM2 * beforeData.scaleArea : null;
      const scalePx = beforeData.scaleArea;
      const totalFullPx = Math.round(validSample * scalePx);
      const changedFullPx = Math.round(changedSample * scalePx);
      const changePct = validSample > 0 ? (changedSample / validSample) * 100 : 0;
      const validHa = pxAreaM2 ? (validSample * pxAreaM2) / 10000 : null;
      const changedHa = pxAreaM2 ? (changedSample * pxAreaM2) / 10000 : null;

      const transitions = [];
      const netMap = new Map();
      const ensureNet = (cid) => {
        if (!netMap.has(cid)) {
          netMap.set(cid, { class_id: cid, class_name: labelOf(cid), before: 0, after: 0, persist: 0 });
        }
        return netMap.get(cid);
      };

      Array.from(transCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .forEach(([key, cnt]) => {
          const [fId, tId] = key.split("|").map(Number);
          const fullPx = Math.round(cnt * scalePx);
          const pct = validSample > 0 ? Number(((cnt / validSample) * 100).toFixed(4)) : 0;
          const ha = pxAreaM2 ? Number(((cnt * pxAreaM2) / 10000).toFixed(4)) : null;
          const km2 = pxAreaM2 ? Number(((cnt * pxAreaM2) / 1000000).toFixed(6)) : null;
          transitions.push({
            from_class_id: fId,
            from_class_name: labelOf(fId),
            to_class_id: tId,
            to_class_name: labelOf(tId),
            changed: fId !== tId,
            pixels: fullPx,
            percent: pct,
            area_ha: ha,
            area_km2: km2,
          });
          ensureNet(fId).before += cnt;
          ensureNet(tId).after += cnt;
          if (fId === tId) ensureNet(fId).persist += cnt;
        });

      const classNet = Array.from(netMap.values())
        .sort((a, b) => a.class_id - b.class_id)
        .map((n) => ({
          class_id: n.class_id,
          class_name: n.class_name,
          before_ha: pxAreaM2 ? Number(((n.before * pxAreaM2) / 10000).toFixed(4)) : null,
          after_ha: pxAreaM2 ? Number(((n.after * pxAreaM2) / 10000).toFixed(4)) : null,
          net_ha: pxAreaM2 ? Number((((n.after - n.before) * pxAreaM2) / 10000).toFixed(4)) : null,
          loss_px: Math.round((n.before - n.persist) * scalePx),
          gain_px: Math.round((n.after - n.persist) * scalePx),
          net_px: Math.round((n.after - n.before) * scalePx),
        }));

      const pal = PALETTES[$("paletteSelect")?.value || "arcgis-crop"] || PALETTES["arcgis-crop"];
      const studioColors = new Map((state.classes || []).map((c) => [Number(c.id), c.rgb]));
      const classColors = new Map();
      Array.from(seenClassIds)
        .sort((a, b) => a - b)
        .forEach((cid, idx) => {
          const cm = beforeData.colorMap?.get(cid) || afterData.colorMap?.get(cid) || studioColors.get(cid);
          const isUninitialized = !cm || (cm[0] === 0 && cm[1] === 0 && cm[2] === 0);
          classColors.set(cid, isUninitialized ? [...pal[idx % pal.length]] : cm);
        });

      const topTransitions = transitions.filter((t) => t.changed).slice(0, 6);
      const transColorByPair = new Map();
      topTransitions.forEach((t, idx) => {
        transColorByPair.set(`${t.from_class_id}|${t.to_class_id}`, DIFF_TRANSITION_PALETTE[idx % DIFF_TRANSITION_PALETTE.length]);
      });

      toolState.diffReport = {
        before_file: beforeData.fileName,
        after_file: afterData.fileName,
        aligned_after: !sameBounds,
        summary: {
          valid_overlap_pixels: totalFullPx,
          changed_pixels: changedFullPx,
          change_percent: Number(changePct.toFixed(4)),
          persistence_percent: Number((100 - changePct).toFixed(4)),
          valid_area_ha: validHa !== null ? Number(validHa.toFixed(4)) : null,
          changed_area_ha: changedHa !== null ? Number(changedHa.toFixed(4)) : null,
        },
        transitions,
        class_net_change: classNet,
      };

      $("diffKpis").classList.remove("hidden");
      $("diffKpis").innerHTML = `
        <div class="tool-kpi-card"><small>Overlap Pixels</small><strong>${totalFullPx.toLocaleString()}</strong></div>
        <div class="tool-kpi-card"><small>Changed Share</small><strong>${changePct.toFixed(2)}%</strong></div>
        <div class="tool-kpi-card"><small>Persistence</small><strong>${(100 - changePct).toFixed(2)}%</strong></div>
        <div class="tool-kpi-card"><small>Changed Area</small><strong>${changedHa !== null ? `${changedHa.toLocaleString(undefined, { maximumFractionDigits: 2 })} ha` : "N/A"}</strong></div>
      `;

      $("diffCanvasWrap").classList.remove("hidden");
      drawDiffCanvas({
        beforeVals,
        afterVals,
        changeArr,
        rw,
        rh,
        beforeData,
        afterData,
        transitions,
        classNet,
        labelOf,
        classColors,
        topTransitions,
        transColorByPair,
        summary: toolState.diffReport.summary,
      });

      $("diffMatrixWrap").innerHTML = `
        <table class="data-table">
          <thead><tr><th>From</th><th>To</th><th>Changed</th><th>Pixels</th><th>Share %</th><th>Area (ha)</th></tr></thead>
          <tbody>${transitions.slice(0, 30).map((r) => `
            <tr>
              <td>${r.from_class_id}: ${escapeXml(r.from_class_name)}</td>
              <td>${r.to_class_id}: ${escapeXml(r.to_class_name)}</td>
              <td>${r.changed ? "Yes" : "No"}</td>
              <td>${r.pixels.toLocaleString()}</td>
              <td>${r.percent.toFixed(2)}%</td>
              <td>${r.area_ha !== null ? r.area_ha.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "-"}</td>
            </tr>`).join("")}
          </tbody>
        </table>`;

      $("diffNetWrap").innerHTML = `
        <table class="data-table" style="margin-top:10px;">
          <thead><tr><th>Class</th><th>Before (ha)</th><th>After (ha)</th><th>Loss (px)</th><th>Gain (px)</th><th>Net (ha)</th></tr></thead>
          <tbody>${classNet.map((n) => `
            <tr>
              <td>${n.class_id}: ${escapeXml(n.class_name)}</td>
              <td>${n.before_ha !== null ? n.before_ha.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "-"}</td>
              <td>${n.after_ha !== null ? n.after_ha.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "-"}</td>
              <td>${n.loss_px.toLocaleString()}</td>
              <td>${n.gain_px.toLocaleString()}</td>
              <td>${n.net_ha !== null ? `${n.net_ha >= 0 ? "+" : ""}${n.net_ha.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : "-"}</td>
            </tr>`).join("")}
          </tbody>
        </table>`;

      $("diffDownloadPngBtn").disabled = false;
      $("diffDownloadCsvBtn").disabled = false;
      $("diffDownloadJsonBtn").disabled = false;
      statusEl.textContent = `Done: ${transitions.length} transition pair(s) computed locally (${beforeData.scaleArea > 1 ? "preview-sampled" : "exact"}).`;
    } catch (err) {
      statusEl.textContent = `Diff error: ${err.message}`;
    }
  }

  function pointInRing(x, y, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-18) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function pointInPolyRings(x, y, rings) {
    if (!rings.length || !pointInRing(x, y, rings[0])) return false;
    for (let h = 1; h < rings.length; h++) {
      if (pointInRing(x, y, rings[h])) return false;
    }
    return true;
  }

  function pointInGeometry(x, y, geom) {
    if (!geom) return false;
    if (geom.type === "Polygon") return pointInPolyRings(x, y, geom.coordinates || []);
    if (geom.type === "MultiPolygon") {
      return (geom.coordinates || []).some((polyRings) => pointInPolyRings(x, y, polyRings));
    }
    return false;
  }

  function reprojectGeojsonGeometry(geom, projFn) {
    const mapRing = (ring) => ring.map((pt) => projFn(pt[0], pt[1]));
    if (geom.type === "Polygon") {
      return { type: "Polygon", coordinates: (geom.coordinates || []).map(mapRing) };
    }
    if (geom.type === "MultiPolygon") {
      return {
        type: "MultiPolygon",
        coordinates: (geom.coordinates || []).map((poly) => poly.map(mapRing)),
      };
    }
    return null;
  }

  function geometryBbox(geom) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const scan = (ring) => ring.forEach(([x, y]) => {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    });
    if (geom.type === "Polygon") (geom.coordinates || []).forEach(scan);
    else if (geom.type === "MultiPolygon") (geom.coordinates || []).forEach((p) => p.forEach(scan));
    return [minX, minY, maxX, maxY];
  }

  function extractGeojsonFeatures(raw) {
    if (raw.type === "FeatureCollection") return (raw.features || []).filter((f) => f && f.geometry);
    if (raw.type === "Feature" && raw.geometry) return [raw];
    if (raw.type === "Polygon" || raw.type === "MultiPolygon") return [{ type: "Feature", properties: {}, geometry: raw }];
    return [];
  }

  if ($("zonalGeojsonInput")) {
    $("zonalGeojsonInput").addEventListener("change", async (ev) => {
      const f = ev.target.files?.[0];
      const sel = $("zonalFieldSelect");
      if (!f || !sel) return;
      try {
        const raw = JSON.parse(await f.text());
        const feats = extractGeojsonFeatures(raw);
        const keys = new Set();
        feats.forEach((ft) => {
          Object.keys(ft.properties || {}).forEach((k) => keys.add(k));
        });
        sel.innerHTML = `<option value="">Auto (zone_1, zone_2, ...)</option>` +
          Array.from(keys).map((k) => `<option value="${escapeXml(k)}">${escapeXml(k)}</option>`).join("");
      } catch (_) {
        sel.innerHTML = `<option value="">Auto (zone_1, zone_2, ...)</option>`;
      }
    });
  }

  async function runBrowserZonal() {
    const statusEl = $("zonalStatus");
    try {
      const useLoaded = $("zonalUseLoadedCheck")?.checked;
      let rasData = useLoaded ? loadedStudioAsToolRaster() : null;
      const tifFile = $("zonalTifInput")?.files?.[0];
      if (!rasData && tifFile) {
        statusEl.textContent = "Decoding classified GeoTIFF...";
        rasData = await decodeSingleBandForTool(tifFile);
      }
      const gjFile = $("zonalGeojsonInput")?.files?.[0];
      if (!rasData || !gjFile) {
        statusEl.textContent = "Please provide a classified GeoTIFF and a polygon GeoJSON file.";
        return;
      }

      statusEl.textContent = "Reprojecting polygons & accumulating zonal areas...";
      const rawGj = JSON.parse(await gjFile.text());
      const features = extractGeojsonFeatures(rawGj);
      if (!features.length) {
        statusEl.textContent = "No Polygon or MultiPolygon features found in GeoJSON.";
        return;
      }

      let srcCrs = "EPSG:4326";
      if (rawGj.crs?.properties?.name) srcCrs = String(rawGj.crs.properties.name);
      let projFn = (x, y) => [x, y];
      if (rasData.epsg) {
        const dstDef = ensureProjDef(rasData.epsg);
        if (dstDef && dstDef !== srcCrs) {
          projFn = (x, y) => proj4(srcCrs, dstDef, [x, y]);
        }
      }

      const zoneField = $("zonalFieldSelect")?.value || "";
      const userLabels = parseClassLabelsText($("zonalLabelsInput")?.value || "");
      const studioLabels = studioClassNamesMap();
      const labelOf = (cid) => userLabels.get(cid) || studioLabels.get(cid) || `Class ${cid}`;

      const [minX, minY, maxX, maxY] = rasData.boundsNative;
      const dx = maxX - minX;
      const dy = maxY - minY;
      const rw = rasData.readW;
      const rh = rasData.readH;
      const pxAreaM2 = rasData.pixelAreaM2 ? rasData.pixelAreaM2 * rasData.scaleArea : null;
      const nd = rasData.nodata;

      const flatRows = [];
      let totalValidPx = 0;

      features.forEach((feat, idx) => {
        const reprojGeom = reprojectGeojsonGeometry(feat.geometry, projFn);
        if (!reprojGeom) return;
        const props = feat.properties || {};
        const zoneId = feat.id !== undefined && feat.id !== null ? String(feat.id) : String(idx + 1);
        const zoneName = zoneField && props[zoneField] !== undefined && String(props[zoneField]).trim()
          ? String(props[zoneField]).trim()
          : `zone_${idx + 1}`;

        const [gx0, gy0, gx1, gy1] = geometryBbox(reprojGeom);
        const c0 = Math.max(0, Math.floor(((gx0 - minX) / dx) * rw));
        const c1 = Math.min(rw - 1, Math.ceil(((gx1 - minX) / dx) * rw));
        const r0 = Math.max(0, Math.floor(((maxY - gy1) / dy) * rh));
        const r1 = Math.min(rh - 1, Math.ceil(((maxY - gy0) / dy) * rh));

        const clsCounts = new Map();
        let zSamplePx = 0;
        if (c1 >= c0 && r1 >= r0) {
          for (let r = r0; r <= r1; r++) {
            const py = maxY - ((r + 0.5) / rh) * dy;
            for (let c = c0; c <= c1; c++) {
              const px = minX + ((c + 0.5) / rw) * dx;
              if (!pointInGeometry(px, py, reprojGeom)) continue;
              const val = Math.round(Number(rasData.band[r * rw + c]));
              if (!Number.isFinite(val) || val === 255 || (nd !== null && val === nd)) continue;
              zSamplePx++;
              clsCounts.set(val, (clsCounts.get(val) || 0) + 1);
            }
          }
        }

        const zFullPx = Math.round(zSamplePx * rasData.scaleArea);
        totalValidPx += zFullPx;
        Array.from(clsCounts.keys()).sort((a, b) => a - b).forEach((cid) => {
          const cnt = clsCounts.get(cid);
          const fullPx = Math.round(cnt * rasData.scaleArea);
          const pct = zSamplePx > 0 ? Number(((cnt / zSamplePx) * 100).toFixed(4)) : 0;
          const ha = pxAreaM2 ? Number(((cnt * pxAreaM2) / 10000).toFixed(4)) : null;
          const km2 = pxAreaM2 ? Number(((cnt * pxAreaM2) / 1000000).toFixed(6)) : null;
          flatRows.push({
            zone_id: zoneId,
            zone_name: zoneName,
            class_id: cid,
            class_name: labelOf(cid),
            pixels: fullPx,
            percent: pct,
            area_ha: ha,
            area_km2: km2,
          });
        });
      });

      toolState.zonalReport = {
        raster: rasData.fileName,
        zones_file: gjFile.name,
        zone_field: zoneField || null,
        zone_count: features.length,
        rows: flatRows,
      };

      const totalHa = pxAreaM2 ? (totalValidPx * (pxAreaM2 / rasData.scaleArea)) / 10000 : null;
      $("zonalKpis").classList.remove("hidden");
      $("zonalKpis").innerHTML = `
        <div class="tool-kpi-card"><small>Polygon Zones</small><strong>${features.length}</strong></div>
        <div class="tool-kpi-card"><small>Rows Generated</small><strong>${flatRows.length}</strong></div>
        <div class="tool-kpi-card"><small>Total Valid Pixels</small><strong>${totalValidPx.toLocaleString()}</strong></div>
        <div class="tool-kpi-card"><small>Total Zonal Area</small><strong>${totalHa !== null ? `${totalHa.toLocaleString(undefined, { maximumFractionDigits: 2 })} ha` : "N/A"}</strong></div>
      `;

      $("zonalTableWrap").innerHTML = `
        <table class="data-table">
          <thead><tr><th>Zone ID</th><th>Zone Name</th><th>Class</th><th>Pixels</th><th>Share %</th><th>Area (ha)</th><th>Area (km²)</th></tr></thead>
          <tbody>${flatRows.map((r) => `
            <tr>
              <td>${escapeXml(r.zone_id)}</td>
              <td>${escapeXml(r.zone_name)}</td>
              <td>${r.class_id}: ${escapeXml(r.class_name)}</td>
              <td>${r.pixels.toLocaleString()}</td>
              <td>${r.percent.toFixed(2)}%</td>
              <td>${r.area_ha !== null ? r.area_ha.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "-"}</td>
              <td>${r.area_km2 !== null ? r.area_km2.toLocaleString(undefined, { maximumFractionDigits: 4 }) : "-"}</td>
            </tr>`).join("")}
          </tbody>
        </table>`;

      $("zonalDownloadCsvBtn").disabled = false;
      $("zonalDownloadJsonBtn").disabled = false;
      statusEl.textContent = `Computed ${flatRows.length} zonal class row(s) across ${features.length} polygon(s) locally.`;
    } catch (err) {
      statusEl.textContent = `Zonal stats error: ${err.message}`;
    }
  }

  $("runDiffBtn")?.addEventListener("click", runBrowserDiff);
  $("diffDownloadPngBtn")?.addEventListener("click", () => {
    const cv = $("diffCanvas");
    if (cv) cv.toBlob((blob) => blob && downloadBlob(blob, "lulckit_change_map.png"), "image/png");
  });
  $("diffDownloadCsvBtn")?.addEventListener("click", () => {
    if (!toolState.diffReport) return;
    const csv = "from_class_id,from_class_name,to_class_id,to_class_name,changed,pixels,percent,area_ha,area_km2\n" +
      toolState.diffReport.transitions
        .map((r) => `${r.from_class_id},"${r.from_class_name.replace(/"/g, '""')}",${r.to_class_id},"${r.to_class_name.replace(/"/g, '""')}",${r.changed},${r.pixels},${r.percent},${r.area_ha ?? ""},${r.area_km2 ?? ""}`)
        .join("\n");
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "lulckit_diff_matrix.csv");
  });
  $("diffDownloadJsonBtn")?.addEventListener("click", () => {
    if (!toolState.diffReport) return;
    downloadBlob(new Blob([JSON.stringify(toolState.diffReport, null, 2)], { type: "application/json" }), "lulckit_diff_report.json");
  });

  $("runZonalBtn")?.addEventListener("click", runBrowserZonal);
  $("zonalDownloadCsvBtn")?.addEventListener("click", () => {
    if (!toolState.zonalReport) return;
    const csv = "zone_id,zone_name,class_id,class_name,pixels,percent,area_ha,area_km2\n" +
      toolState.zonalReport.rows
        .map((r) => `"${r.zone_id.replace(/"/g, '""')}","${r.zone_name.replace(/"/g, '""')}",${r.class_id},"${r.class_name.replace(/"/g, '""')}",${r.pixels},${r.percent},${r.area_ha ?? ""},${r.area_km2 ?? ""}`)
        .join("\n");
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "lulckit_zonal_stats.csv");
  });
  $("zonalDownloadJsonBtn")?.addEventListener("click", () => {
    if (!toolState.zonalReport) return;
    downloadBlob(new Blob([JSON.stringify(toolState.zonalReport, null, 2)], { type: "application/json" }), "lulckit_zonal_stats.json");
  });
})();
