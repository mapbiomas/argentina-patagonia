// ============================================================
// Patagonia Collection 3 | Script 10 — Temporal Filter (5-year window)
// ============================================================
//
// DESCRIPTION:
//   Removes three-year "island" anomalies per class: three consecutive
//   years all equal to a class, sandwiched between different values one
//   year before and after, are corrected to the year-before value.
//   Applied in three passes over non-overlapping year groups (step 3),
//   each pass chained on top of the previous one's output.
//
// METHODOLOGY:
//   Same pattern repeated three times with different anchor-year groups
//   (SECTION 4/5/6): for each class, if year+1 ≠ class, year & year-1 &
//   year-2 = class, and year-3 ≠ class → replace year, year-1 and year-2
//   with year-3's value.
//
// NOTE: the "safe remap" class list used here (`[3,67,12,11,63,21,22]`)
// differs from the one used in scripts 08/09
// (`[3,66,6,12,11,75,63,21,29,25]`) — kept exactly as in the original;
// this may be intentional (different classes considered safe to use as a
// replacement at this stage) or a carry-over inconsistency.
//
// INPUT:
//   - 4-year temporally filtered classification (script 09 output),
//     bands `classification_<year>`.
//
// OUTPUT:
//   - Multi-year image, one `classification_<year>` band per year, with
//     3-year island flickers corrected. Exported as
//     `PAT-INTEGRACION-Temporal_Filter-5years-v<version.output>`.
//
// PREVIOUS STEP: 09-temporal-4y.js (produces the 4-year filtered
//                stack corrected here)
// NEXT STEP:     11-first-last-year.js (fixes anomalies at the
//                first/last year of the series, runs on this script's
//                output)
//
// AUTHORS: MapBiomas Argentina — Patagonia team
// ============================================================


// ============================================================
// SECTION 1 — CONFIGURATION PARAMETERS
// ============================================================
var version = {
    'output': '2',
}; // Versión Filtro temporal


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
// 🔁 REPLACE: 4-year temporally filtered classification (script 09
// output).
var Filter_4years = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-4years-v'+version.output);


// ============================================================
// SECTION 4 — PASS 1 (anchors 2023, 2020, ..., 2002)
// ============================================================
var anos = [
   2023,2020,2017,2014,
   2011,2008,2005,2002,
            ];

var window5years = function(imagem, classe){
   var class_final = imagem.select('classification_2025');
   class_final = class_final.addBands(imagem.select('classification_2024'));

   for (var i_ano=0;i_ano<anos.length; i_ano++){
     var ano = anos[i_ano];
     var class_ano = imagem.select('classification_'+ano);
     var mask_3 = imagem.select('classification_'+ (ano + 1)).neq(classe)
                .and(imagem.select('classification_'+ (ano)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 1)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 2)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 3)).neq(classe));
     mask_3 = imagem.select('classification_'+ (ano - 3)).updateMask(mask_3)
          .remap([3,67,12,11,63,21,22],[3,67,12,11,63,21,22]);//clases 9, 27 y 34 excluidas por no estar en la clasif
     var class_corr = class_ano.blend(mask_3.rename('classification_'+ ano));
     class_final = class_final.addBands(class_corr);
     var class_corr2 = imagem.select('classification_'+ (ano - 1)).blend(mask_3.rename('classification_'+ (ano - 1)));
     class_final = class_final.addBands(class_corr2);
     var class_corr3 = imagem.select('classification_'+ (ano - 2)).blend(mask_3.rename('classification_'+ (ano - 2)));
     class_final = class_final.addBands(class_corr3);
   }
   class_final = class_final.addBands(imagem.select('classification_1999'));
   class_final = class_final.addBands(imagem.select('classification_1998'));
   return class_final;
};

// ACA reemplazar por las clases presentes en la iniciativa
// hay jerarquia?
var filtered = window5years(Filter_4years, 3); //Bosque
filtered = window5years(filtered, 63); // Estepa
filtered = window5years(filtered, 66); // Arbustal
filtered = window5years(filtered, 12); // Pastizal
filtered = window5years(filtered, 21); // Mosaico Uso
//filtered = window5years(filtered, 9)  // Plantaciones Forestales
filtered = window5years(filtered, 6); // Leñosas Inundables
filtered = window5years(filtered, 11); // Humedales
filtered = window5years(filtered, 75); // Turberas
filtered = window5years(filtered, 29); // Roca Altoandino
filtered = window5years(filtered, 25); // Desiertos y Eriales
//filtered = window5years(filtered, 34) // Nieve
//filtered = window5years(filtered, 27) // No observado
//filtered = window4years(filtered, 33) // Agua


// ============================================================
// SECTION 5 — PASS 2 (anchors 2022, 2019, ..., 2001)
// ============================================================
var anos = [
2022,2019,2016,2013,
   2010,2007,2004,2001,
            ];

var window5years = function(imagem, classe){
   var class_final2 = imagem.select('classification_2025');
   class_final2 = class_final2.addBands(imagem.select('classification_2024')).addBands(imagem.select('classification_2023'));

   for (var i_ano=0;i_ano<anos.length; i_ano++){
     var ano = anos[i_ano];
     var class_ano = imagem.select('classification_'+ano);
     var mask_3 = imagem.select('classification_'+ (ano + 1)).neq(classe)
                .and(imagem.select('classification_'+ (ano)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 1)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 2)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 3)).neq(classe));
     mask_3 = imagem.select('classification_'+ (ano - 3)).updateMask(mask_3)
          .remap([3,67,12,11,63,21,22],[3,67,12,11,63,21,22]);//clases 9, 27 y 34 excluidas por no estar en la clasif
     var class_corr = class_ano.blend(mask_3.rename('classification_'+ ano));
     class_final2 = class_final2.addBands(class_corr);
     var class_corr2 = imagem.select('classification_'+ (ano - 1)).blend(mask_3.rename('classification_'+ (ano - 1)));
     class_final2 = class_final2.addBands(class_corr2);
     var class_corr3 = imagem.select('classification_'+ (ano - 2)).blend(mask_3.rename('classification_'+ (ano - 2)));
     class_final2 = class_final2.addBands(class_corr3);
   }
   class_final2 = class_final2.addBands(imagem.select('classification_1998'));
   return class_final2;
};

filtered = window5years(filtered, 3); //Bosque
filtered = window5years(filtered, 63); // Estepa
filtered = window5years(filtered, 66); // Arbustal
filtered = window5years(filtered, 12); // Pastizal
filtered = window5years(filtered, 21); // Mosaico Uso
//filtered = window5years(filtered, 9)  // Plantaciones Forestales
filtered = window5years(filtered, 6); // Leñosas Inundables
filtered = window5years(filtered, 11); // Humedales
filtered = window5years(filtered, 75); // Turberas
filtered = window5years(filtered, 29); // Roca Altoandino
filtered = window5years(filtered, 25); // Desiertos y Eriales
//filtered = window5years(filtered, 34) // Nieve
//filtered = window5years(filtered, 27) // No observado
//filtered = window4years(filtered, 33) // Agua


// ============================================================
// SECTION 6 — PASS 3 (anchors 2024, 2021, ..., 2003)
// ============================================================
var anos = [
   2024,2021,2018,2015,2012,
   2009,2006,2003,
            ];

var window5years = function(imagem, classe){
   var class_final3 = imagem.select('classification_2025');

   for (var i_ano=0;i_ano<anos.length; i_ano++){
     var ano = anos[i_ano];
     var class_ano = imagem.select('classification_'+ano);
     var mask_3 = imagem.select('classification_'+ (ano + 1)).neq(classe)
                .and(imagem.select('classification_'+ (ano)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 1)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 2)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 3)).neq(classe));
     mask_3 = imagem.select('classification_'+ (ano - 3)).updateMask(mask_3)
     .remap([3,67,12,11,63,21,22],[3,67,12,11,63,21,22]);//clases 9, 27 y 34 excluidas por no estar en la clasif
     var class_corr = class_ano.blend(mask_3.rename('classification_'+ ano));
     class_final3 = class_final3.addBands(class_corr);
     var class_corr2 = imagem.select('classification_'+ (ano - 1)).blend(mask_3.rename('classification_'+ (ano - 1)));
     class_final3 = class_final3.addBands(class_corr2);
     var class_corr3 = imagem.select('classification_'+ (ano - 2)).blend(mask_3.rename('classification_'+ (ano - 2)));
     class_final3 = class_final3.addBands(class_corr3);
   }
   class_final3 = class_final3.addBands(imagem.select('classification_2000'));
   class_final3 = class_final3.addBands(imagem.select('classification_1999'));
   class_final3 = class_final3.addBands(imagem.select('classification_1998'));
   return class_final3;
};

filtered = window5years(filtered, 3); //Bosque
filtered = window5years(filtered, 63); // Estepa
filtered = window5years(filtered, 66); // Arbustal
filtered = window5years(filtered, 12); // Pastizal
filtered = window5years(filtered, 21); // Mosaico Uso
//filtered = window5years(filtered, 9)  // Plantaciones Forestales
filtered = window5years(filtered, 6); // Leñosas Inundables
filtered = window5years(filtered, 11); // Humedales
filtered = window5years(filtered, 75); // Turberas
filtered = window5years(filtered, 29); // Roca Altoandino
filtered = window5years(filtered, 25); // Desiertos y Eriales
//filtered = window5years(filtered, 34) // Nieve
//filtered = window5years(filtered, 27) // No observado
//filtered = window4years(filtered, 33) // Agua


// ============================================================
// SECTION 7 — REASSEMBLE BANDS
// ============================================================
var anosFull = ['1998','1999','2000','2001','2002','2003','2004','2005','2006',
            '2007','2008','2009','2010','2011','2012','2013','2014','2015','2016','2017',
            '2018','2019','2020','2021','2022','2023','2024','2025'];

for (var i_ano=0;i_ano<anosFull.length; i_ano++){
  var ano = anosFull[i_ano];

  var filtered_ano = filtered.select('classification_'+ano);
  if (i_ano == 0){ var class_outTotal = filtered_ano; }
  else {class_outTotal = class_outTotal.addBands(filtered_ano); }

}


// ============================================================
// SECTION 8 — EXPORT
// ============================================================
// 🔁 REPLACE: Update to your own GEE asset folder for the filter outputs.
var assetClassExport = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/FILTERS/PAT/';

Export.image.toAsset({
    "image": class_outTotal,
    "description": 'PAT-INTEGRACION-Temporal_Filter-5years-v' + version.output,
    // 🔁 REPLACE: Update to your own GEE asset folder (see
    // `assetClassExport` above).
    "assetId": assetClassExport + 'PAT-INTEGRACION-Temporal_Filter-5years-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": AExp
});
