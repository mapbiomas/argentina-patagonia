/*
  03-filters — Clasificación FINAL de plantaciones (producción / export a asset)
  ─────────────────────────────────────────────────────────────────────────────
  Aplica el pipeline de filtros temporales (revisado en viz/temporal_filters_viz_gdg)
  a la serie de clasificación rf_prediction y exporta UNA Image con una banda por año,
  'classification_YYYY', de 1985 a 2025.

  Serie unificada por año (modelo según disponibilidad de datos):
    1998, 1999, 2000        → season_miss
    1986 y 2001 en adelante → season_full

  Filtros (en secuencia):
    Filtro 1 — remoción de outliers temporales (anti-comisión: borra picos aislados)
    Filtro 2 — años consecutivos como plantación (>= consec)
    Filtro 3 — corrección de comisión pre/post-2010 (>= P años)
    Filtro 4 — unidad mínima de mapeo (descarta parches < minHa ha)
    Filtro 5 — incendios: en los últimos fireN años solo se permite la transición
               plantación→herbácea (clase 3); plantación→bosque (1→2) se revierte.
  1986 se trata aparte (solo MMU) y es la clase base replicada 1985 y 1987–1997.

  Salida (1 = plantación, 0 = no plantación), uint8:
    classification_1985       = classification_1986         (replicado, sin datos Landsat)
    classification_1986       = clasificación 1986 (línea base, solo MMU)
    classification_1987..1997 = classification_1986         (replicado, sin datos Landsat)
    classification_1998..2025 = clasificación final del año

  Cómputo y exportación SOLO sobre ROI_plant_final (C.roiPredict) por optimización.
  Export → CLASSIFICATION/forestry-col0-final_classification
  ─────────────────────────────────────────────────────────────────────────────
*/
// 🔁 REPLACE: Update to the GEE script URL where you saved
// forestaciones/utils/constants.js.
var C = require('users/YOUR-GEE-USERNAME/YOUR-REPO:forestaciones/utils/constants.js');

// ── Parámetros del pipeline (mismos que la revisión en viz/temporal_filters_viz_gdg) ──
var consec   = 5;      // Filtro 2: años consecutivos mínimos de plantación (validado en la viz)
var P        = 12;     // Filtro 3: años de plantación post-2010 mínimos (validado en la viz)
var minHa    = 0.5;    // Filtro 4: unidad mínima de mapeo (ha)
var fireN    = 5;      // Filtro 5: ventana de "últimos N años" para incendios
var freq_per = false;  // Filtro 1: filtros de frecuencia + permanencia
var freqThr  = 0.70;   // Filtro 1: frecuencia de clase sobre la serie

// ── Clases ─────────────────────────────────────────────────────────────────────
var PLANTATION = C.classCodes.plantation;   // 1
var FOREST     = C.classCodes.woody;        // 2
var HERB       = C.classCodes.other;        // 3 (herbácea / otro)

// ── ROI (cómputo y exportación SOLO acá) ────────────────────────────────────────
var roi     = C.roiPredict;
var roiGeom = roi.geometry();

// ── Serie temporal ───────────────────────────────────────────────────────────────
var years     = C.yearList;                  // [1986, 1998..2025]
var missYears = [1998, 1999, 2000];          // usan season_miss (1986 usa season_full)
var filterYears = years.filter(function (y) { return y >= 1998; });

function bn(y)      { return 'classification_' + y; }
function modeFor(y) { return missYears.indexOf(y) > -1 ? 'season_miss' : 'season_full'; }

// Serie cruda. NO se recorta al ROI acá: connectedPixelCount (Filtro 4 y MMU 1986) necesita
// ver los vecinos reales del borde (rf_prediction se exportó sobre el bounding-box del ROI, no
// el polígono). El cómputo/exportación se acota al ROI vía region + el clip final de finalImage.
var rawBands = years.map(function (y) {
  return ee.Image(C.classifDir + modeFor(y) + '_' + y).select('class').rename(bn(y));
});
var tsRaw = ee.Image(rawBands);

// ════════════════════════════════════════════════════════════════════════════════
// FILTRO 1 — Remoción de outliers temporales (anti-comisión)
// ════════════════════════════════════════════════════════════════════════════════
function removeIsolatedOutliers(img, valor, reemplazo, yrs) {
  var cleanBands = [];
  for (var k = 0; k < yrs.length; k++) {
    var currentBand = img.select(bn(yrs[k]));
    if (k > 0 && k < yrs.length - 1) {
      var prev = img.select(bn(yrs[k - 1])).neq(valor);
      var next = img.select(bn(yrs[k + 1])).neq(valor);
      var isOutlier = currentBand.eq(valor).and(prev).and(next);
      currentBand = currentBand.where(isOutlier, reemplazo);
    }
    cleanBands.push(currentBand);
  }
  return ee.Image(cleanBands);
}

var tsSmooth = removeIsolatedOutliers(tsRaw.select(filterYears.map(bn)), PLANTATION, FOREST, filterYears);

if (freq_per) {
  var modal = tsSmooth.reduce(ee.Reducer.mode());
  var modalCount = ee.Image(0);
  for (var fq = 0; fq < filterYears.length; fq++) {
    modalCount = modalCount.add(tsSmooth.select(bn(filterYears[fq])).eq(modal));
  }
  var freqMask = modalCount.divide(filterYears.length).gt(freqThr);
  tsSmooth = ee.Image(filterYears.map(function (y) {
    return tsSmooth.select(bn(y)).where(freqMask, modal);
  }));
  var seen = ee.Image(0);
  var persistBands = [];
  for (var pe = 0; pe < filterYears.length; pe++) {
    var bandPe = tsSmooth.select(bn(filterYears[pe]));
    seen = seen.max(bandPe.eq(PLANTATION));
    persistBands.push(bandPe.where(seen, PLANTATION));
  }
  tsSmooth = ee.Image(persistBands);
}

// ════════════════════════════════════════════════════════════════════════════════
// FILTRO 2 — Años consecutivos como plantación
// ════════════════════════════════════════════════════════════════════════════════
var run    = ee.Image(0);
var maxRun = ee.Image(0);
for (var c = 0; c < filterYears.length; c++) {
  var isP = tsSmooth.select(bn(filterYears[c])).eq(PLANTATION).unmask(0);   // año sin dato corta la racha, no anula el píxel
  run     = run.add(1).multiply(isP);
  maxRun  = maxRun.max(run);
}
var f2mask = maxRun.gte(consec);

// ════════════════════════════════════════════════════════════════════════════════
// FILTRO 3 — Corrección de comisión pre/post-2010
// ════════════════════════════════════════════════════════════════════════════════
var beforeBands = filterYears.filter(function (y) { return y <  2010; }).map(bn);
var afterBands  = filterYears.filter(function (y) { return y >= 2010; }).map(bn);

var modeBefore  = tsSmooth.select(beforeBands).reduce(ee.Reducer.mode());
var plantAfter  = tsSmooth.select(afterBands).eq(PLANTATION).reduce(ee.Reducer.sum());
var enoughAfter = plantAfter.gte(P);

var isFalsePositive = modeBefore.eq(FOREST).and(enoughAfter.not());
var f3mask = f2mask.and(isFalsePositive.not());

// ════════════════════════════════════════════════════════════════════════════════
// FILTRO 4 — Unidad mínima de mapeo (descarta parches < minHa ha)
// ════════════════════════════════════════════════════════════════════════════════
var connected = f3mask.selfMask().connectedPixelCount({maxSize: 256, eightConnected: true});
var patchArea = connected.multiply(ee.Image.pixelArea());
var f4mask    = patchArea.gte(minHa * 10000);

// ════════════════════════════════════════════════════════════════════════════════
// LÍNEA BASE 1986 — solo MMU espacial (sin filtros temporales)
// ════════════════════════════════════════════════════════════════════════════════
var plant1986 = tsRaw.select(bn(1986)).eq(PLANTATION);
var conn1986  = plant1986.selfMask().connectedPixelCount({maxSize: 256, eightConnected: true});
var area1986  = conn1986.multiply(ee.Image.pixelArea());
var mask1986  = area1986.gte(minHa * 10000);

// ════════════════════════════════════════════════════════════════════════════════
// FILTRO 5 — Incendios: transición plantación→herbácea en los últimos N años
// ════════════════════════════════════════════════════════════════════════════════
var lastYear   = years[years.length - 1];
var fireWindow = filterYears.filter(function (y) { return y > (lastYear - fireN); });

// ════════════════════════════════════════════════════════════════════════════════
// CLASIFICACIÓN FINAL por año (1 = plantación, 0 = no plantación)
// ════════════════════════════════════════════════════════════════════════════════
var finalSeries = ee.Image(years.map(function (y) {
  var b;
  if (y === 1986) {
    b = mask1986;                                                   // línea base
  } else if (fireWindow.indexOf(y) > -1) {
    var herb = tsSmooth.select(bn(y)).eq(HERB);                     // incendio = herbácea
    b = f4mask.and(herb.not());                                     // plantación salvo herbácea
  } else {
    b = tsSmooth.select(bn(y)).eq(PLANTATION).and(f4mask);
  }
  return b.rename(bn(y));
}));

// ════════════════════════════════════════════════════════════════════════════════
// IMAGEN DE EXPORTACIÓN — bandas classification_1985 … classification_2025
// 1986 se replica para 1985 y para 1987–1997 (faltante de datos Landsat).
// ════════════════════════════════════════════════════════════════════════════════
var exportYears = [];
for (var yy = 1985; yy <= 2025; yy++) { exportYears.push(yy); }

var exportBands = exportYears.map(function (y) {
  var src = (y <= 1997) ? 1986 : y;                 // 1985 y 1987–1997 replican 1986
  return finalSeries.select(bn(src)).rename(bn(y));
});
// unmask(0) ANTES de recortar: dentro del ROI, "no plantación" queda en 0 explícito (raster
// 0/1 denso); el recorte vuelve a enmascarar solo fuera del ROI.
// clipToCollection (no clip(geometry)) referencia el asset ROI de forma perezosa y evita
// serializar la unión de vértices del polígono (que dispara el error de payload > 10 MB).
var finalImage = ee.Image(exportBands).unmask(0).byte().clipToCollection(roi);

// ════════════════════════════════════════════════════════════════════════════════
// EXPORT — solo sobre ROI_plant_final
// ════════════════════════════════════════════════════════════════════════════════
// region = BOUNDING-BOX del ROI (una geometría de 5 puntos), NO el polígono completo:
// pasar el polígono unión como region serializa millones de vértices y dispara el error
// "Request payload size exceeds the limit: 10485760 bytes". Los datos igual quedan
// restringidos al polígono por el clipToCollection(roi) de finalImage.
var exportRegion = roiGeom.bounds();
// 🔁 REPLACE: Update to your own GEE asset folder for the final classification.
var outDir = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/CLASSIFICATION/';

Export.image.toAsset({
  image:            finalImage,
  description:      'forestry-col0-final_classification',
  // 🔁 REPLACE: Update to your own GEE asset folder (see `outDir` above).
  assetId:          outDir + 'forestry-col0-final_classification',
  region:           exportRegion,   // bbox del ROI (payload chico); datos recortados al polígono vía clipToCollection
  crs:              C.crs,
  scale:            C.scale,
  maxPixels:        1e13,
  pyramidingPolicy: {'.default': 'mode'}
});
