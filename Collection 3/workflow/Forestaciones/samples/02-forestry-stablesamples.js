// ============================================================
// PASO 2 — MUESTREO DE FORESTACIONES ESTABLES — Pino Secanoa
// MapBiomas Argentina — Colección 3 — Clase 9 (Forestaciones)
// ============================================================
// Lee el mapa de píxeles estables generado en el Paso 1 y
// extrae nSamples puntos estratificados sobre la clase 9,
// dentro de los polígonos del vector plantaciones-secano-pino-edad.
// Cada punto hereda el valor de `anio_plant` del polígono en
// que cae, para identificar su grupo de edad de plantación.
// ============================================================


// ---- Parámetros configurables ----
// IMPORTANTE: version y coleccion deben coincidir exactamente
// con los valores usados en el Paso 1.
var version   = '1';
var coleccion = '1';
var nSamples  = 5000;
var seed      = 1;   // semilla para reproducibilidad del muestreo

// Carpeta raíz de assets (sin barra final)
// 🔁 REPLACE: Update to your own GEE asset folder for the sample outputs.
var dirout = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/SAMPLES';


// ---- Asset del Paso 1 (construido con las mismas variables) ----
var stableMapName = 'forestaciones_pino_edad_mapas_estables_C' + coleccion + '_v' + version;
var stableMap = ee.Image(dirout + '/' + stableMapName);


// ---- Vector de plantaciones ----
// 🔁 REPLACE: Same pine-plantation polygons used in step 01.
var forestaciones = ee.FeatureCollection(
    'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/SAMPLES/plantaciones-secano-pino-edad');

// La columna anio_plant viene como string; se convierte a número
// para que reduceToImage y los filtros posteriores funcionen correctamente.
var forestacionesNum = forestaciones.map(function(feat) {
    return feat.set('anio_plant', ee.Number.parse(feat.get('anio_plant')));
});


// ---- Imagen de anio_plant por píxel ----
// Cada polígono se pinta con su propio valor de anio_plant para
// que cada punto muestreado herede el año de plantación sin
// necesidad de joins posteriores.
var anioPlantMap = forestacionesNum
    .reduceToImage(['anio_plant'], ee.Reducer.first())
    .rename('anio_plant')
    .toInt16();


// ---- Muestreo estratificado ----
// anioPlantMap se agrega como banda para que cada punto lleve
// el año de plantación como propiedad, evitando joins server-side.
var imageToSample = stableMap.addBands(anioPlantMap);

var training = imageToSample.stratifiedSample({
    scale:       30,
    classBand:   'reference',
    numPoints:   0,
    seed:        seed,
    geometries:  true,
    classValues: [9],
    classPoints: [nSamples]
});

// Filtrar puntos con anio_plant inválido (píxeles de borde que
// puedan caer fuera de cualquier polígono del vector).
training = training.filter(ee.Filter.gte('anio_plant', 1998));


// ---- Exportación a asset ----
var outputName = 'forestaciones_pino_edad_stable_samples_C' + coleccion + '_v' + version;
Export.table.toAsset(
    training,
    outputName,
    // 🔁 REPLACE: Update to your own GEE asset folder (see `dirout` above).
    dirout + '/' + outputName
);


// ---- Exportación a Drive (opcional, descomentar si se necesita SHP) ----
// Export.table.toDrive({
//   collection:     training,
//   description:    'DRIVE_' + outputName,
//   folder:         'Shapes_puntos_C' + coleccion,
//   fileNamePrefix: outputName,
//   fileFormat:     'SHP'
// });
