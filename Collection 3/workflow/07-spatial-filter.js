// ============================================================
// Patagonia Collection 3 | Script 07 — Spatial (Isolated Pixel) Filter
// ============================================================
//
// DESCRIPTION:
//   Removes small, spatially isolated classification patches: for every
//   year, pixels belonging to a connected group of `min_connect_pixel`
//   pixels or fewer are replaced by the 3x3 focal mode of the
//   classification, smoothing out speckle noise.
//
// METHODOLOGY:
//   1. Load the classification stack (see NOTE below on the actual input
//      used) with its `_conn` connected-pixel-count bands.
//   2. For each year, compute the focal mode, mask it to only the
//      small/isolated patches, and blend it over the original
//      classification.
//   3. Stack all filtered years and export.
//
// NOTE: this script does not read directly from script 06's output. In
// this workflow, a manual "conceptual filters" correction pass is applied
// to script 06's output first (producing an asset named
// `...FILTERS/PAT/PAT-INTEGRACION-FiltConcept-v<N>`, not covered by a
// numbered script in this repository), and THIS script reads from that
// corrected asset. If you don't have an equivalent conceptual-correction
// step, point `assetClass` at script 06's `PAT-INTEGRACION_GapFill-v<N>`
// output directly.
//
// INPUT:
//   - Gap-filled (and, in production, conceptually-corrected)
//     classification image, bands `classification_<year>` and
//     `classification_<year>_conn`.
//
// OUTPUT:
//   - Multi-year image, one `classification_<year>` band per year, with
//     isolated small patches smoothed out. Exported as
//     `PAT-INTEGRACION-FCo-Spatial_Filter-v<version.output>`.
//
// PREVIOUS STEP: 06-integration-and-gap-fill.js (produces the `_conn`
//                bands consumed here, via an intermediate manual
//                correction pass — see NOTE above)
// NEXT STEP:     08-temporal-3y.js (temporal consistency filter, runs
//                on this script's output)
//
// AUTHORS: MapBiomas Argentina — Patagonia team
// ============================================================


// ============================================================
// SECTION 1 — CONFIGURATION PARAMETERS
// ============================================================
var version = {
    'output': '2',
};

var min_connect_pixel = 6; // area minima 6 pixels = 0,5 ha
                            // 11 pixels = 1 ha

var anos = ['1986','1998','1999','2000','2001','2002','2003','2004','2005','2006',
            '2007','2008','2009','2010','2011','2012','2013','2014','2015','2016','2017',
            '2018','2019','2020','2021','2022','2023','2024', '2025'];


// ============================================================
// SECTION 2 — STUDY AREA
// ============================================================
// 🔁 REPLACE: Export region — same Patagonia bounding box as script 06.
var AExp =
    ee.Geometry.Polygon(
        [[[-73.94774569722442, -35.58687016635481],
          [-73.94774569722442, -55.36733666123653],
          [-57.24852694722442, -55.36733666123653],
          [-57.24852694722442, -35.58687016635481]]], null, false);


// ============================================================
// SECTION 3 — INPUT DATA
// ============================================================
// 🔁 REPLACE: See the NOTE above the header — this is the
// conceptually-corrected asset in production. Point at your own
// equivalent, or directly at script 06's output.
var assetClass = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-FiltConcept-v2');

var classGAP = ee.Image(assetClass);


// ============================================================
// SECTION 4 — SPATIAL FILTER (per year)
// ============================================================
for (var i_ano=0;i_ano<anos.length; i_ano++){
  var ano = anos[i_ano];

  var moda = classGAP.select('classification_'+ano).focal_mode(2, 'square', 'pixels');
  moda = moda.mask(classGAP.select('classification_'+ano+'_conn').lte(min_connect_pixel));
  var class_out = classGAP.select('classification_'+ano).blend(moda);

  if (i_ano == 0){ var class_outTotal = class_out; }
  else {class_outTotal = class_outTotal.addBands(class_out); }
}

var class_final = class_outTotal;


// ============================================================
// SECTION 5 — EXPORT
// ============================================================
// 🔁 REPLACE: Update to your own GEE asset folder for the filter outputs.
var assetClassExport = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/FILTERS/PAT/';

Export.image.toAsset({
    "image": class_final,
    "description": 'PAT-INTEGRACION-FCo-Spatial_Filter-v' + version.output,
    // 🔁 REPLACE: Update to your own GEE asset folder (see
    // `assetClassExport` above).
    "assetId": assetClassExport + 'PAT-INTEGRACION-FCo-Spatial_Filter-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": AExp
});
