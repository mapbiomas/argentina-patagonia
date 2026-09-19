// ============================================================
// Patagonia Collection 3 | Script 09 — Temporal Filter (4-year window)
// ============================================================
//
// DESCRIPTION:
//   Removes two-year "island" anomalies per class: a pair of consecutive
//   years both equal to a class, sandwiched between different values one
//   year before and after, is corrected to the earlier neighbor's value.
//   Applied in two passes over non-overlapping year pairs (even-anchored,
//   then odd-anchored) so corrections don't overlap, each pass looping
//   sequentially over the classes in SECTION 4/5.
//
// METHODOLOGY:
//   1. Even-anchored pass (`window4years`, years 2024,2022,...,2000):
//      for each class, if year+1 ≠ class, year = class, year-1 = class,
//      year-2 ≠ class → replace both year and year-1 with year-2's value.
//   2. Odd-anchored pass (same logic, years 2023,2021,...,2001), applied
//      on top of pass 1's output.
//   3. Reassemble all years and export.
//
// INPUT:
//   - 3-year temporally filtered classification (script 08 output),
//     bands `classification_<year>`.
//
// OUTPUT:
//   - Multi-year image, one `classification_<year>` band per year, with
//     2-year island flickers corrected. Exported as
//     `PAT-INTEGRACION-Temporal_Filter-4years-v<version.output>`.
//
// PREVIOUS STEP: 08-temporal-3y.js (produces the 3-year filtered
//                stack corrected here)
// NEXT STEP:     10-temporal-5y.js (3-year-island temporal filter,
//                runs on this script's output)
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
// 🔁 REPLACE: 3-year temporally filtered classification (script 08
// output).
var Filter_3years = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-3years-v'+version.output);


// ============================================================
// SECTION 4 — EVEN-ANCHORED PASS (years 2024, 2022, ..., 2000)
// ============================================================
var anos = [
  2024,2022,2020,2018,2016,2014,
   2012,2010,2008,2006,2004,2002,
   2000
            ];

var window4years = function(imagem, classe){
   var class_final = imagem.select('classification_2025');

   for (var i_ano=0;i_ano<anos.length; i_ano++){
     var ano = anos[i_ano];
     var class_ano = imagem.select('classification_'+ano);
     var mask_3 = imagem.select('classification_'+ (ano + 1)).neq(classe)
                .and(imagem.select('classification_'+ (ano)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 1)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 2)).neq(classe));
     mask_3 = imagem.select('classification_'+ (ano - 2))
    // para que no limpie las clases de agua (33)
      .remap([3,66,6,12,11,75,63,21,29,25],[3,66,6,12,11,75,63,21,29,25]) //Eliminadas clase 9, 27 y 34
     .updateMask(mask_3);

     var class_corr = class_ano.blend(mask_3.rename('classification_'+ (ano)));
     class_final = class_final.addBands(class_corr);
     var class_corr2 = imagem.select('classification_'+ (ano - 1)).blend(mask_3.rename('classification_'+ (ano - 1)));
     class_final = class_final.addBands(class_corr2);
   }
   class_final = class_final.addBands(imagem.select('classification_1998'));
   return class_final;
};

// ACA reemplazar por las clases presentes en la iniciativa
// hay jerarquia?
var filtered = window4years(Filter_3years, 3); //Bosque
filtered = window4years(filtered, 63); // Estepa
filtered = window4years(filtered, 66); // Arbustal
filtered = window4years(filtered, 12); // Pastizal
filtered = window4years(filtered, 21); // Mosaico Uso
//filtered = window4years(filtered, 9)  // Plantaciones Forestales
filtered = window4years(filtered, 6); // Leñosas Inundables
filtered = window4years(filtered, 11); // Humedales
filtered = window4years(filtered, 75); // Turberas
filtered = window4years(filtered, 29); // Roca Altoandino
filtered = window4years(filtered, 25); // Desiertos y Eriales
//filtered = window4years(filtered, 34) // Nieve
//filtered = window4years(filtered, 27) // No observado
//filtered = window4years(filtered, 33) // Agua


// ============================================================
// SECTION 5 — ODD-ANCHORED PASS (years 2023, 2021, ..., 2001)
// ============================================================
var anos = [
   2023,2021,2019,2017,2015,2013,
   2011,2009,2007,2005,2003,2001
            ];

var window4years = function(imagem, classe){
   var class_final2 = imagem.select('classification_2025');
      class_final2 = class_final2.addBands(imagem.select('classification_2024'));
   for (var i_ano=0;i_ano<anos.length; i_ano++){
     var ano = anos[i_ano];
     var class_ano = imagem.select('classification_'+ano);
     var mask_3 = imagem.select('classification_'+ (ano + 1)).neq(classe)
                .and(imagem.select('classification_'+ (ano)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 1)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 2)).neq(classe));
     mask_3 = imagem.select('classification_'+ (ano - 2))
    // para que no limpie las clases de agua y hielo/nieve (33 y 34)
           .remap([3,66,6,12,11,75,63,21,29,25],[3,66,6,12,11,75,63,21,29,25]) //Eliminadas clase 9, 27 y 34
     .updateMask(mask_3);
     var class_corr = class_ano.blend(mask_3.rename('classification_'+ (ano)));
     class_final2 = class_final2.addBands(class_corr);
     var class_corr2 = imagem.select('classification_'+ (ano - 1)).blend(mask_3.rename('classification_'+ (ano - 1)));
     class_final2 = class_final2.addBands(class_corr2);
   }
   class_final2 = class_final2.addBands(imagem.select('classification_1999'));
   class_final2 = class_final2.addBands(imagem.select('classification_1998'));
   return class_final2;
};

// ACA reemplazar por las clases presentes en la iniciativa
// hay jerarquia?
var filtered = window4years(filtered, 3); //Bosque
filtered = window4years(filtered, 63); // Estepa
filtered = window4years(filtered, 66); // Arbustal
filtered = window4years(filtered, 12); // Pastizal
filtered = window4years(filtered, 21); // Mosaico Uso
//filtered = window4years(filtered, 9)  // Plantaciones Forestales
filtered = window4years(filtered, 6); // Leñosas Inundables
filtered = window4years(filtered, 11); // Humedales
filtered = window4years(filtered, 75); // Turberas
filtered = window4years(filtered, 29); // Roca Altoandino
filtered = window4years(filtered, 25); // Desiertos y Eriales
//filtered = window4years(filtered, 34) // Nieve
//filtered = window4years(filtered, 27) // No observado
//filtered = window4years(filtered, 33) // Agua


// ============================================================
// SECTION 6 — REASSEMBLE BANDS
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
// SECTION 7 — EXPORT
// ============================================================
// 🔁 REPLACE: Update to your own GEE asset folder for the filter outputs.
var assetClassExport = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/FILTERS/PAT/';

Export.image.toAsset({
    "image": class_outTotal,
    "description": 'PAT-INTEGRACION-Temporal_Filter-4years-v' + version.output,
    // 🔁 REPLACE: Update to your own GEE asset folder (see
    // `assetClassExport` above).
    "assetId": assetClassExport + 'PAT-INTEGRACION-Temporal_Filter-4years-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": AExp //Este se sxportó con el geometry anterior, creo que no hay problema por que exporta un cuadrado
});
