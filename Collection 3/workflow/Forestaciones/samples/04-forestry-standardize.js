// ============================================================
// PASO 4 - ESTANDARIZACIÓN Y UNIÓN DE MUESTRAS PINO
// MapBiomas Argentina — Colección 3 — Clase 9 (Forestaciones)
// ============================================================
// Unifica las muestras del Paso 3 (pino con edad, años extraídos
// de MapBiomas) con los assets adicionales de referencia
// (fer_pino, Pablo_pino, Javier_pino, Camila_pino).
//
// Los assets adicionales tienen una columna "reference" (valor 9)
// que se reemplaza por "class" = 9. Los campos de año se asignan:
//   yr_YYYY = 1  si YYYY >= 2010
//   yr_YYYY = 0  si YYYY <  2010
//   n_years_forestry = 15  (años 2010–2024)
//
// Salida: colección unificada con atributos estandarizados
//   class            → 9
//   yr_1998–yr_2024  → 0/1 según origen
//   n_years_forestry → total de años con valor 1
// ============================================================


// ---- Parámetros configurables ----
var version   = '1';

// 🔁 REPLACE: Update to your own GEE asset folder for the sample outputs.
var dirout = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/SAMPLES';


// ---- Años del período ----
var anos = [
    '1998','1999','2000','2001','2002','2003','2004',
    '2005','2006','2007','2008','2009','2010','2011','2012','2013','2014',
    '2015','2016','2017','2018','2019','2020','2021','2022','2023','2024'
];


// ---- Muestras base: forestaciones estables con años mapeados ----
var samplesBase = ee.FeatureCollection(
    dirout + '/forestry_stable_samples_years_v' + version
).map(function(feat) {
    return feat.set('class', 9);
});


// ---- Assets adicionales ----
// Cada asset tiene columna "reference" = 9. Se agrega "class" = 9
// y los campos yr_YYYY por regla fija (>=2010 → 1, <2010 → 0).
// feat.set() conserva la geometría y las propiedades originales.
// 🔁 REPLACE: Names of the collaborator-contributed complementary sample
// assets, under `dirout` above.
var additionalNames = ['fer_pino', 'Pablo_pino', 'Javier_pino', 'Camila_pino'];

// Cantidad de años con forestación asignada (2010–2024 = 15)
var nYearsFixed = anos.filter(function(yr) { return parseInt(yr) >= 2010; }).length;

var additionalCollections = additionalNames.map(function(name) {
    var fc = ee.FeatureCollection(dirout + '/' + name);

    return fc.map(function(feat) {
        var newProps = { 'class': 9, 'n_years_forestry': nYearsFixed, 'anio_plant': 2010 };
        anos.forEach(function(yr) {
            newProps['yr_' + yr] = parseInt(yr) >= 2010 ? 1 : 0;
        });
        return feat.set(newProps);
    });
});


// ---- Unión de todas las colecciones ----
var merged = samplesBase;
additionalCollections.forEach(function(fc) {
    merged = merged.merge(fc);
});


// ---- Exportación a asset ----
var outputName = 'forestry_all_samples_years_v1';

Export.table.toAsset(
    merged,
    outputName,
    // 🔁 REPLACE: Update to your own GEE asset folder (see `dirout` above).
    dirout + '/' + outputName
);
