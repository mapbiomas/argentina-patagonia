// ============================================================
// PASO 5 - ESTANDARIZACIÓN Y UNIÓN DE MUESTRAS CLASES MB
// MapBiomas Argentina — Colección 3 — Área de Forestaciones
// ============================================================
// Unifica las muestras estables de clases MapBiomas (base) con
// los assets adicionales de referencia de leñosas
// (fer_leniosas, Pablo_leniosas, Javier_leniosas, Camila_leniosas).
//
// Estandarización del campo "reference" del asset base:
//   reference 1 (Leñoso)  → class 2
//   reference 2 (Otras)   → class 3
//   reference 3 (Agua)    → class 4
//
// Los assets adicionales ya tienen class = 2 (Leñoso) y se
// incorporan sin transformación.
//
// Salida: colección unificada con campo "class" estandarizado
//   2 = Leñoso
//   3 = Otras
//   4 = Agua
// ============================================================


// ---- Parámetros configurables ----
var version = '1';

// 🔁 REPLACE: Update to your own GEE asset folder for the sample outputs.
var dirout = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/SAMPLES';


// ---- Muestras base: clases estables MapBiomas ----
// Campo "reference": 1=Leñoso, 2=Otras, 3=Agua → se remapea a class 2/3/4
var samplesBase = ee.FeatureCollection(
    dirout + '/forestry_mbclass_stable_samples_national_c1_85_24_v' + version
).map(function(feat) {
    var ref = ee.Number(feat.get('reference'));
    // Remap: 1→2, 2→3, 3→4  (equivalente a +1)
    var classVal = ref.add(1).int();
    var props = feat.toDictionary().remove(['reference']);
    return ee.Feature(feat.geometry(), props).set('class', classVal);
});


// ---- Assets adicionales: leñosas complementarias ----
// Ya tienen class = 2 (Leñoso); se incorporan sin transformación.
// 🔁 REPLACE: Names of the collaborator-contributed complementary sample
// assets, under `dirout` above.
var additionalNames = ['fer_leniosas', 'Pablo_leniosas', 'Javier_leniosas', 'Camila_leniosas'];

var additionalCollections = additionalNames.map(function(name) {
    var fc = ee.FeatureCollection(dirout + '/' + name);
    return fc.map(function(feat) {
        return feat.set('class', ee.Number(feat.get('class')).int());
    });
});


// ---- Unión de todas las colecciones ----
var merged = samplesBase;
additionalCollections.forEach(function(fc) {
    merged = merged.merge(fc);
});


// ---- Exportación a asset ----
var outputName = 'mbclass_all_samples_v' + version;

Export.table.toAsset(
    merged,
    outputName,
    // 🔁 REPLACE: Update to your own GEE asset folder (see `dirout` above).
    dirout + '/' + outputName
);
