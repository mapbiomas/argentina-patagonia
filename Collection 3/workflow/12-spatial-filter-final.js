// ============================================================
// Patagonia Collection 3 | Script 12 — Final Spatial Filter
// ============================================================
//
// DESCRIPTION:
//   Re-attaches the 1986 band (dropped by the temporal filters in
//   scripts 08–11, which only operate on 1998–2025) and applies a final
//   spatial (isolated-pixel) filter pass, the same technique as script
//   07, over the fully temporally filtered stack. This produces the
//   final filtered classification product of the pipeline.
//
// NOTE: `classification_1986` is sourced from the script 07-era asset
// (`PAT-INTEGRACION-Spatial_Filter-v<N>`) rather than from script 11's
// output, because none of the temporal filter steps (08–11) carry the
// 1986 band forward — they all operate on the 1998–2025 range only.
//
// METHODOLOGY:
//   1. Load script 11's output (1998–2025) and add back the 1986 band
//      from the script 07 asset.
//   2. Compute `_conn` (connected pixel count) bands for every year.
//   3. For each year, replace pixels in small isolated patches (≤
//      `min_connect_pixel`) with the 3x3 focal mode.
//   4. Export the final filtered stack.
//
// INPUT:
//   - First/last-year corrected classification (script 11 output), bands
//     `classification_1998`..`classification_2025`.
//   - Spatially filtered classification (script 07 output), used only to
//     source the `classification_1986` band.
//
// OUTPUT:
//   - Multi-year image, one `classification_<year>` band per year
//     (1986, 1998–2025), spatially filtered. Exported as
//     `PAT-INTEGRACION-Filtros-v<version.output>`. This is the final
//     classification product of the filtering pipeline.
//
// PREVIOUS STEP: 11-first-last-year.js (produces the 1998–2025
//                stack filtered here)
// NEXT STEP:     none — final classification product. (Script 13-reclass
//                applies the legend reclassification on top of this
//                output, run separately.)
//
// AUTHORS: MapBiomas Argentina — Patagonia team
// ============================================================


// ============================================================
// SECTION 1 — CONFIGURATION PARAMETERS
// ============================================================
var version = {
    'output': '2',
}; // Versión Filtro temporal

var min_connect_pixel = 6; // area minima 6pixels = 0,5ha
                            // 11pixels = 1ha

var anos = ['1986','1998','1999','2000','2001','2002','2003','2004','2005','2006',
            '2007','2008','2009','2010','2011','2012','2013','2014','2015','2016','2017',
            '2018','2019','2020','2021','2022','2023','2024','2025'];


// ============================================================
// SECTION 2 — STUDY AREA
// ============================================================
// 🔁 REPLACE: Export region — same Patagonia bounding box as previous
// steps.
var AExp =
    ee.Geometry.Polygon(
        [[[-73.94774569722442, -35.58687016635481],
          [-73.94774569722442, -55.36733666123653],
          [-57.24852694722442, -55.36733666123653],
          [-57.24852694722442, -35.58687016635481]]], null, false);


// ============================================================
// SECTION 3 — INPUT DATA
// ============================================================
// 🔁 REPLACE: Script 07 output — used only to source the 1986 band (see
// NOTE above).
var Clas86 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Spatial_Filter-v2");
// 🔁 REPLACE: First/last-year corrected classification (script 11
// output).
var Filter_5years_UyP = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-98and25-v'+version.output);


// ============================================================
// SECTION 4 — RE-ATTACH 1986 & COMPUTE CONNECTIVITY
// ============================================================
var bandNames = ee.List(
    anos.map(
        function (year) {
            return 'classification_' + String(year);
        }
    )
);

var Clas_86 = Clas86.select('classification_1986');

var Filter_c86 = Filter_5years_UyP.addBands(Clas_86);

var imageFilledConnected = Filter_c86.addBands(
    Filter_c86
        .connectedPixelCount(100, true)
        .rename(bandNames.map(
            function (band) {
                return ee.String(band).cat('_conn');
            }
        ))
);


// ============================================================
// SECTION 5 — SPATIAL FILTER (per year)
// ============================================================
for (var i_ano=0;i_ano<anos.length; i_ano++){
  var ano = anos[i_ano];

  var moda = imageFilledConnected.select('classification_'+ano).focal_mode(2, 'square', 'pixels');
  moda = moda.mask(imageFilledConnected.select('classification_'+ano+'_conn').lte(min_connect_pixel));
  var class_out = imageFilledConnected.select('classification_'+ano).blend(moda);

  if (i_ano == 0){ var class_outTotal = class_out; }
  else {class_outTotal = class_outTotal.addBands(class_out); }
}

var class_final = class_outTotal;


// ============================================================
// SECTION 6 — EXPORT
// ============================================================
// 🔁 REPLACE: Update to your own GEE asset folder for the final
// classification.
var assetClassExport = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/FILTERS/PAT/';

Export.image.toAsset({
    "image": class_final,
    "description": 'PAT-INTEGRACION-Filtros-v' + version.output,
    // 🔁 REPLACE: Update to your own GEE asset folder (see
    // `assetClassExport` above).
    "assetId": assetClassExport + 'PAT-INTEGRACION-Filtros-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": AExp
});
