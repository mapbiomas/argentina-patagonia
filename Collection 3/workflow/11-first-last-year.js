// ============================================================
// Patagonia Collection 3 | Script 11 — First & Last Year Correction
// ============================================================
//
// DESCRIPTION:
//   Fixes anomalies at the two temporal boundaries of the series (1998
//   and 2025), per class, in a fixed execution order. Note that "Bosque"
//   (forest) is corrected at the first year but deliberately NOT at the
//   last year, in case of fire in the final year.
//
// METHODOLOGY:
//   1. First-year fix (`mask3first`, class list `ordem_exec_first`): if
//      1998 ≠ class but 1999 and 2000 = class → set 1998 = class.
//   2. Last-year fix (`mask3last`, class list `ordem_exec_last`,
//      excludes forest): if 2023 and 2024 = class but 2025 ≠ class →
//      set 2025 = class.
//   3. Export the corrected stack.
//
// INPUT:
//   - 5-year temporally filtered classification (script 10 output),
//     bands `classification_<year>`.
//
// OUTPUT:
//   - Multi-year image, one `classification_<year>` band per year, with
//     first/last-year anomalies corrected. Exported as
//     `PAT-INTEGRACION-Temporal_Filter-98and25-v<version.output>`. This
//     is the final filtered classification product of the pipeline.
//
// PREVIOUS STEP: 10-temporal-5y.js (produces the 5-year filtered
//                stack corrected here)
// NEXT STEP:     none — final filtered classification. (Script 13-reclass
//                applies the legend reclassification separately, and is
//                not necessarily chained directly after this step.)
//
// AUTHORS: MapBiomas Argentina — Patagonia team
// ============================================================


// ============================================================
// SECTION 1 — CONFIGURATION PARAMETERS
// ============================================================
var version = {
    'output': '2',
}; // Versión Filtro temporal

// the first number will have priority
var ordem_exec_first = [3,66,12,11,75,6,63,21,29,25];
var ordem_exec_last = [66,12,11,75,6,63,21,29,25]; // NO SE APLICA A BOSQUE POR SI HUBO FUEGO EN EL ULTIMO AÑO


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
// 🔁 REPLACE: 5-year temporally filtered classification (script 10
// output).
var Filter_5years = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-5years-v'+version.output);

var filtered = Filter_5years;


// ============================================================
// SECTION 4 — EDGE-YEAR CORRECTIONS
// ============================================================
var mask3first = function(valor, imagem){
  var mask = imagem.select('classification_1998').neq (valor)
        .and(imagem.select('classification_1999').eq(valor))
        .and(imagem.select('classification_2000').eq (valor));
  var muda_img = imagem.select('classification_1998').mask(mask.eq(1)).where(mask.eq(1), valor);
  var img_out = imagem.select('classification_1998').blend(muda_img);
  img_out = img_out.addBands([imagem.select('classification_1999'),
                              imagem.select('classification_2000'),
                              imagem.select('classification_2001'),
                              imagem.select('classification_2002'),
                              imagem.select('classification_2003'),
                              imagem.select('classification_2004'),
                              imagem.select('classification_2005'),
                              imagem.select('classification_2006'),
                              imagem.select('classification_2007'),
                              imagem.select('classification_2008'),
                              imagem.select('classification_2009'),
                              imagem.select('classification_2010'),
                              imagem.select('classification_2011'),
                              imagem.select('classification_2012'),
                              imagem.select('classification_2013'),
                              imagem.select('classification_2014'),
                              imagem.select('classification_2015'),
                              imagem.select('classification_2016'),
                              imagem.select('classification_2017'),
                              imagem.select('classification_2018'),
                              imagem.select('classification_2019'),
                              imagem.select('classification_2020'),
                              imagem.select('classification_2021'),
                              imagem.select('classification_2022'),
                              imagem.select('classification_2023'),
                              imagem.select('classification_2024'),
                              imagem.select('classification_2025')]);
  return img_out;
};

var mask3last = function(valor, imagem){
  var mask = imagem.select('classification_2023').eq (valor)
        .and(imagem.select('classification_2024').eq(valor))
        .and(imagem.select('classification_2025').neq (valor));
  var muda_img = imagem.select('classification_2025').mask(mask.eq(1)).where(mask.eq(1), valor);
  var img_out = imagem.select('classification_1998');
  img_out = img_out.addBands([imagem.select('classification_1999'),
                              imagem.select('classification_2000'),
                              imagem.select('classification_2001'),
                              imagem.select('classification_2002'),
                              imagem.select('classification_2003'),
                              imagem.select('classification_2004'),
                              imagem.select('classification_2005'),
                              imagem.select('classification_2006'),
                              imagem.select('classification_2007'),
                              imagem.select('classification_2008'),
                              imagem.select('classification_2009'),
                              imagem.select('classification_2010'),
                              imagem.select('classification_2011'),
                              imagem.select('classification_2012'),
                              imagem.select('classification_2013'),
                              imagem.select('classification_2014'),
                              imagem.select('classification_2015'),
                              imagem.select('classification_2016'),
                              imagem.select('classification_2017'),
                              imagem.select('classification_2018'),
                              imagem.select('classification_2019'),
                              imagem.select('classification_2020'),
                              imagem.select('classification_2021'),
                              imagem.select('classification_2022'),
                              imagem.select('classification_2023'),
                              imagem.select('classification_2024')]);
  var img_out2 = img_out.addBands(imagem.select('classification_2025').blend(muda_img));
  return img_out2;
};

for (var i_class=0;i_class<ordem_exec_first.length; i_class++){
   var id_class = ordem_exec_first[i_class];
   filtered = mask3first(id_class, filtered);
}

for (var i_class=0;i_class<ordem_exec_last.length; i_class++){
   var id_class = ordem_exec_last[i_class];
   filtered = mask3last(id_class, filtered);
}


// ============================================================
// SECTION 5 — EXPORT
// ============================================================
// 🔁 REPLACE: Update to your own GEE asset folder for the final filtered
// classification.
var assetClassExport = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/';

Export.image.toAsset({
    "image": filtered,
    "description": 'PAT-INTEGRACION-Temporal_Filter-98and25-v' + version.output,
    // 🔁 REPLACE: Update to your own GEE asset folder (see
    // `assetClassExport` above).
    "assetId": assetClassExport + 'PAT-INTEGRACION-Temporal_Filter-98and25-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": AExp
});
