// ============================================================
// PASO 3 - AÑOS MAPEADOS COMO FORESTACIÓN POR MUESTRA (PINO — EDAD)
// MapBiomas Argentina — Colección 3 — Clase 9 (Forestaciones)
// ============================================================
// Para cada punto de muestra estable de pino con año de plantación,
// extrae el valor anual del mapa MapBiomas y registra en qué años
// ese punto fue clasificado como clase 9 (Silvicultura / Forestaciones).
// Los campos originales del asset de entrada (incluido el año de
// plantación) se conservan en la colección de salida.
//
// Salida por punto:
//   yr_YYYY          → 1 si clase 9 ese año, 0 si otra clase (YYYY = 1998–2024)
//   n_years_forestry → total de años mapeados como clase 9
//   (+ todos los campos originales, incluido el año de plantación)
// ============================================================


// ---- Parámetros configurables ----
var version   = '1';
var coleccion = '1';

// Carpeta raíz de assets (sin barra final)
// 🔁 REPLACE: Update to your own GEE asset folder for the sample outputs.
var dirout = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/SAMPLES';


// ---- Assets de entrada ----
// Asset de muestras estables de pino con campo de año de plantación
var samplesAsset = dirout + '/forestaciones_pino_edad_stable_samples_C' + coleccion + '_v' + version;
var samples = ee.FeatureCollection(samplesAsset);

// 🔁 REPLACE: National multi-year classification image (same as step 01).
var colecao = ee.Image(
    'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/INTEGRATION/mapbiomas_argentina_collection1_integration_v8');


// ---- Período 1998–2024 ----
var anos = [
    '1998','1999','2000','2001','2002','2003','2004',
    '2005','2006','2007','2008','2009','2010','2011','2012','2013','2014',
    '2015','2016','2017','2018','2019','2020','2021','2022','2023','2024'
];


// ---- Imagen multi-banda de años ----
// Por cada año: banda binaria con valor 1 si la cobertura es clase 9
// (forestación), 0 si es cualquier otra clase o NoData.
var yearBands = anos.map(function(yr) {
    return colecao
        .select('classification_' + yr)
        .unmask(0)
        .eq(9)
        .rename('yr_' + yr)
        .toByte();
});

var yearStack = ee.Image.cat(yearBands);

var countBand = yearStack
    .reduce(ee.Reducer.sum())
    .rename('n_years_forestry')
    .toByte();

var fullStack = yearStack.addBands(countBand);


// ---- Extracción de valores por punto de muestra ----
// sampleRegions conserva todas las propiedades originales (incluyendo
// el campo de año de plantación) y agrega las bandas como nuevas propiedades.
var sampledYears = fullStack.sampleRegions({
    collection: samples,
    scale:      30,
    geometries: true
});


// ---- Exportación a asset ----
var outputName = 'forestaciones_pino_edad_stable_samples_years_C' + coleccion + '_v' + version;

Export.table.toAsset(
    sampledYears,
    outputName,
    // 🔁 REPLACE: Update to your own GEE asset folder (see `dirout` above).
    dirout + '/' + outputName
);


// ---- Exportación a Drive (CSV) ----
Export.table.toDrive({
    collection:     sampledYears,
    description:    'DRIVE_' + outputName,
    folder:         'MapBiomas_C' + coleccion + '_Forestaciones',
    fileNamePrefix: outputName,
    fileFormat:     'CSV'
});
