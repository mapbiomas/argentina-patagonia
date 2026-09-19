// ============================================================
// MAPA Y MUESTREO — Pino Secano anio_plant 1986
// MapBiomas Argentina — Colección 3 — Clase 9 (Forestaciones)
// ============================================================
// Para los polígonos de pino secano con anio_plant = 1986,
// extrae los píxeles clasificados como clase 9 en 1986 y
// muestrea 1000 puntos dentro de esa área.
// ============================================================


// ---- Parámetros configurables ----
var version    = '1';
var coleccion  = '1';
var nSamples   = 5000;
var seed       = 1;
var targetYear = 1986;

// 🔁 REPLACE: Update to your own GEE asset folder for the sample outputs.
var dirout = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/SAMPLES';


// ---- Vector de plantaciones: solo anio_plant = 1986 ----
// 🔁 REPLACE: Same pine-plantation polygons used in step 01.
var forestaciones = ee.FeatureCollection(
    'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/SAMPLES/plantaciones-secano-pino-edad');

var forestaciones1986 = forestaciones.filter(
    ee.Filter.eq('anio_plant', String(targetYear))
);


// ---- Píxeles clase 9 en 1986, recortados a polígonos 1986 ----
// 🔁 REPLACE: National multi-year classification image (same as step 01).
var coleccion_Argentina = ee.Image(
    'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/INTEGRATION/mapbiomas_argentina_collection1_integration_v8');

var referenceMap = coleccion_Argentina
    .select('classification_' + targetYear)
    .eq(9)
    .multiply(9)
    .selfMask()
    .clip(forestaciones1986.geometry())
    .rename('class')
    .toInt8();


// ---- Imagen de anio_plant por píxel ----
// Se agrega como banda para que cada punto muestreado herede el año.
var forestacionesNum = forestaciones1986.map(function(feat) {
    return feat.set('anio_plant', ee.Number.parse(feat.get('anio_plant')));
});

var anioPlantMap = forestacionesNum
    .reduceToImage(['anio_plant'], ee.Reducer.first())
    .rename('anio_plant')
    .toInt16();

var imageToSample = referenceMap.addBands(anioPlantMap);


// ---- Muestreo ----
var training = imageToSample.stratifiedSample({
    scale:       30,
    classBand:   'class',
    numPoints:   0,
    seed:        seed,
    geometries:  true,
    classValues: [9],
    classPoints: [nSamples]
});

// Filtrar puntos de borde sin anio_plant asignado
training = training.filter(ee.Filter.eq('anio_plant', targetYear));


// ---- Exportación a asset ----
var outputName = 'forestry_samples_1986';

Export.table.toAsset(
    training,
    outputName,
    // 🔁 REPLACE: Update to your own GEE asset folder (see `dirout` above).
    dirout + '/' + outputName
);


// ---- Exportación a Drive (CSV) ----
Export.table.toDrive({
    collection:     training,
    description:    'DRIVE_' + outputName,
    folder:         'MapBiomas_C' + coleccion + '_Forestaciones',
    fileNamePrefix: outputName,
    fileFormat:     'CSV'
});
