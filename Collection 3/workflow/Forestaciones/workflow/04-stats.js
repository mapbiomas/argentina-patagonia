/*
  04-stats — Superficie de plantación por año
  ─────────────────────────────────────────────────────────────────────────────
  Lee la clasificación FINAL (workflow/03-filters):
    CLASSIFICATION/forestry-col0-final_classification
  Image con banda por año 'classification_YYYY' (1985–2025; 1 = plantación, 0 = no).
  Calcula la superficie de plantación (ha) por año dentro de ROI_plant_final y:
   · imprime un gráfico de superficie vs. año en la Consola,
   · exporta la tabla a Drive (CSV) con columnas year, area_ha.
  Nota: 1985 y 1987–1997 son réplicas de 1986 (faltante de datos Landsat), así que su
  superficie es idéntica a la de 1986 — la serie es plana en ese tramo, es esperado.

  FIX timeout (Error code: 3): el cuello de botella NO era el área, sino usar
  `C.roiPredict.geometry()` (multipolígono pesado) como región del reduceRegion,
  re-evaluada 41 veces, + `tileScale: 16` (overhead alto). Como la clasificación
  final ya está confinada al ROI (0/enmascarado afuera), sumar sobre el BOUNDING
  BOX (.bounds(), 5 vértices) da el MISMO total pero muchísimo más barato.
  ─────────────────────────────────────────────────────────────────────────────
*/
// 🔁 REPLACE: Update to the GEE script URL where you saved
// forestaciones/utils/constants.js.
var C = require('users/YOUR-GEE-USERNAME/YOUR-REPO:forestaciones/utils/constants.js');

// ── Asset final ──────────────────────────────────────────────────────────────────
// 🔁 REPLACE: Final classification (script 03 output).
var ASSET    = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/CLASSIFICATION/forestry-col0-final_classification';
var finalImg = ee.Image(ASSET);

// ── Años (1985–2025) y región ──────────────────────────────────────────────────────
var years = [];
for (var y0 = 1985; y0 <= 2025; y0++) { years.push(y0); }
function bn(y) { return 'classification_' + y; }

// FIX: bounding box del ROI en vez del polígono completo.
// La clasificación final vale 1 SOLO dentro del ROI, así que la suma sobre el
// bbox es idéntica a la suma sobre el polígono exacto, pero el clip pasa de
// miles de vértices a 5. Este es el cambio que elimina el timeout.
var roi     = C.roiPredict;
var roiGeom = roi.geometry().bounds();   // <— antes: roi.geometry()

// ── Área de plantación por año (ha) ─────────────────────────────────────────────────
// Un reduceRegion POR AÑO (una sola banda cada vez) en lugar de uno sobre las 41 bandas.
var pixelHa = ee.Image.pixelArea().divide(10000);   // ha por píxel

var areaFC = ee.FeatureCollection(years.map(function (y) {
  // .eq(1)       → 1 donde plantación, 0 donde no, enmascarado donde el input está enmascarado
  // .selfMask()  → descarta los 0 (quedan solo los 1). Explícito: "contar SOLO los 1".
  // .multiply()  → área real (ha) de cada píxel de plantación
  var areaHaImg = finalImg.select(bn(y)).eq(1).selfMask().multiply(pixelHa);
  var sum = areaHaImg.reduceRegion({
    reducer:   ee.Reducer.sum(),
    geometry:  roiGeom,
    scale:     C.scale,
    maxPixels: 1e13,
    tileScale: 4            // <— antes: 16. Subir sólo si aparece "out of memory".
  });
  return ee.Feature(null, {
    year:    y,
    area_ha: sum.getNumber(bn(y))
  });
}));

// ── Gráfico en la Consola ───────────────────────────────────────────────────────────
var chart = ui.Chart.feature.byFeature(areaFC, 'year', ['area_ha'])
  .setChartType('LineChart')
  .setOptions({
    title:     'Superficie de plantación por año (ha) — ROI_plant_final',
    hAxis:     {title: 'Año', format: '####', gridlines: {count: 10}},
    vAxis:     {title: 'Superficie (ha)'},
    lineWidth: 2,
    pointSize: 4,
    legend:    {position: 'none'},
    colors:    ['#e41a1c']
  });
print(chart);
print('Superficie de plantación por año (ha)', areaFC);

// ── Export CSV a Drive ──────────────────────────────────────────────────────────────
Export.table.toDrive({
  collection:     areaFC,
  description:    'forestry-col0-plantation_area_by_year',
  fileNamePrefix: 'forestry-col0-plantation_area_by_year',
  fileFormat:     'CSV',
  selectors:      ['year', 'area_ha']
});
