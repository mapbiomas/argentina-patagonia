// ============================================================
// Patagonia Collection 3 | Script 08 — Temporal Filter (3-year window)
// ============================================================
//
// DESCRIPTION:
//   Removes single-year "flicker" anomalies per class: if a year differs
//   from a given class while both its immediate neighbors (year-1,
//   year+1) equal that class, the year is corrected to the neighbors'
//   value. Applied sequentially, one class at a time, in the order given
//   in SECTION 4.
//
// NOTE: this script reads from an asset named
// `PAT-INTEGRACION-Spatial_Filter-v<N>`, without the "FCo" tag that
// script 07 actually writes to its output
// (`PAT-INTEGRACION-FCo-Spatial_Filter-v<N>`) — this naming mismatch is
// present in the original workflow; make sure `spatialFilter` below
// points at whatever script 07 actually produced.
//
// METHODOLOGY:
//   For each class of interest, and for each year (processed
//   2024→1999): if year+1 ≠ class, year = class, and year-1 ≠ class,
//   replace year's value with year-1's value (restricted to a safe set
//   of classes, excluding water). Repeat for the next class using the
//   previous class's corrected output.
//
// INPUT:
//   - Spatially filtered classification image (script 07 output), bands
//     `classification_<year>`.
//
// OUTPUT:
//   - Multi-year image, one `classification_<year>` band per year, with
//     single-year flickers corrected for the classes listed in SECTION 4.
//     Exported as `PAT-INTEGRACION-Temporal_Filter-3years-v<version.output>`.
//
// PREVIOUS STEP: 07-spatial-filter.js (produces the spatially filtered
//                stack corrected here — see NOTE above on the asset name)
// NEXT STEP:     09-temporal-4y.js (2-year-island temporal filter, runs
//                on this script's output)
//
// AUTHORS: MapBiomas Argentina — Patagonia team
// ============================================================


// ============================================================
// SECTION 1 — CONFIGURATION PARAMETERS
// ============================================================
var version = {
    'output': '2',
}; // Versión Filtro temporal

// Years processed newest→oldest for the 3-year-window correction.
var anosDesc = [
   2024,2023,2022,2021,2020,2019,2018,2017,2016,2015,2014,2013,
   2012,2011,2010,2009,2008,2007,2006,2005,2004,2003,2002,2001,
   2000,1999
            ];

// Full year list (ascending) used to reassemble the final band order.
var anos = ['1998','1999','2000','2001','2002','2003','2004','2005','2006',
            '2007','2008','2009','2010','2011','2012','2013','2014','2015','2016','2017',
            '2018','2019','2020','2021','2022','2023','2024','2025'];


// ============================================================
// SECTION 2 — STUDY AREA
// ============================================================
// 🔁 REPLACE: Export region — same Patagonia bounding box as script 06/07.
var AExp =
    ee.Geometry.Polygon(
        [[[-73.94774569722442, -35.58687016635481],
          [-73.94774569722442, -55.36733666123653],
          [-57.24852694722442, -55.36733666123653],
          [-57.24852694722442, -35.58687016635481]]], null, false);


// ============================================================
// SECTION 3 — INPUT DATA
// ============================================================
// 🔁 REPLACE: Spatially filtered classification (script 07 output — see
// the NOTE above the header about the asset-name mismatch).
var spatialFilter = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Spatial_Filter-v'+version.output);


// ============================================================
// SECTION 4 — 3-YEAR TEMPORAL FILTER
// ============================================================
var window3years = function(imagem, classe){
   var class_final = imagem.select('classification_2025');

   for (var i_ano=0;i_ano<anosDesc.length; i_ano++){
     var ano = anosDesc[i_ano];
     var class_ano = imagem.select('classification_'+ano);
     var mask_3 = imagem.select('classification_'+ (ano + 1)).neq(classe)
                .and(imagem.select('classification_'+ (ano)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 1)).neq(classe));
     mask_3 = imagem.select('classification_'+ (ano - 1))
    // para que no limpie las clases de agua (33)
     .remap([3,66,6,12,11,75,63,21,29,25],[3,66,6,12,11,75,63,21,29,25]) //ATENCION EXCLUIDAS LCASE 9, 27 Y 34 POR QUE NO SE CLASIFICARON
     .updateMask(mask_3);

     var class_corr = class_ano.blend(mask_3.rename('classification_'+ (ano)));
     class_final = class_final.addBands(class_corr);
   }
   class_final = class_final.addBands(imagem.select('classification_1998'));
   return class_final;
};

// ACA reemplazar por las clases presentes en la iniciativa
// hay jerarquia?
var filtered = window3years(spatialFilter, 3); //Bosque
filtered = window3years(filtered, 63); // Estepa
filtered = window3years(filtered, 66); // Arbustal
filtered = window3years(filtered, 12); // Pastizal
filtered = window3years(filtered, 21); // Mosaico Uso
filtered = window3years(filtered, 6); // Leñosas Inundables
filtered = window3years(filtered, 11); // Humedales
filtered = window3years(filtered, 75); // Turberas
filtered = window3years(filtered, 29); // Roca Altoandino
filtered = window3years(filtered, 25); // Desiertos y Eriales
// filtered = window3years(filtered, 9)  // Plantaciones Forestales

// filtered = window3years(filtered, 34) // Nieve
// filtered = window3years(filtered, 27) // No observado
// //filtered = window3years(filtered, 33) // Agua


// ============================================================
// SECTION 5 — REASSEMBLE BANDS
// ============================================================
for (var i_ano=0;i_ano<anos.length; i_ano++){
  var ano = anos[i_ano];

  var filtered_ano = filtered.select('classification_'+ano);
  if (i_ano == 0){ var class_outTotal = filtered_ano; }
  else {class_outTotal = class_outTotal.addBands(filtered_ano); }

}


// ============================================================
// SECTION 6 — EXPORT
// ============================================================
// 🔁 REPLACE: Update to your own GEE asset folder for the filter outputs.
var assetClassExport = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/FILTERS/PAT/';

Export.image.toAsset({
    "image": class_outTotal,
    "description": 'PAT-INTEGRACION-Temporal_Filter-3years-' + version.output,
    // 🔁 REPLACE: Update to your own GEE asset folder (see
    // `assetClassExport` above).
    "assetId": assetClassExport + 'PAT-INTEGRACION-Temporal_Filter-3years-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": AExp
});
