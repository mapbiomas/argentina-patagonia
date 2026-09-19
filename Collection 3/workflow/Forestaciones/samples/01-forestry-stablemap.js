// ============================================================
// MAPA DE FORESTACIONES ESTABLES — Pino Secano por Edad
// MapBiomas Argentina — Colección 3 — Clase 9 (Forestaciones)
// ============================================================
// Genera un mapa de píxeles "estables" dentro del vector de
// plantaciones de pino secano con edad asignada.
//
// Para cada grupo de polígonos con el mismo `anio_plant`
// (1998–2005) se construye una ventana temporal que va desde
// ese año hasta 2024. Un píxel es "estable" si fue clasificado
// como clase 9 durante al menos `frecuencia` años dentro de
// esa ventana, y el resultado se recorta a los polígonos del
// grupo correspondiente.
//
// Ventanas por grupo:
//   anio_plant 1998 → 1998–2024 (27 años disponibles)
//   anio_plant 1999 → 1999–2024 (26 años disponibles)
//   ...
//   anio_plant 2005 → 2005–2024 (20 años disponibles)
//
// LEYENDA: Clase 9 → Silvicultura / Forestaciones
// ============================================================


// ---- Parámetro editable ----
// Mínimo de años con clase 9 para que un píxel sea "estable".
var frecuencia = 20;


// ---- Parámetros internos (no modificar) ----
var version     = '1';
var coleccion   = '1';
var endYear     = 2024;
var anos_inicio = [1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005];
// 🔁 REPLACE: Update to your own GEE asset folder for the sample outputs.
var dirout      = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/SAMPLES/';


// ---- Vector de plantaciones ----
// 🔁 REPLACE: Pine-plantation polygons with assigned planting year
// (property `anio_plant`).
var forestaciones = ee.FeatureCollection(
    'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/SAMPLES/plantaciones-secano-pino-edad');


// ---- Clasificación nacional (imagen multi-banda, una banda por año) ----
// 🔁 REPLACE: National multi-year classification image.
var coleccion_Argentina = ee.Image(
    'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/INTEGRATION/mapbiomas_argentina_collection1_integration_v8');


// ---- Conversión de anio_plant a numérico ----
// La columna anio_plant viene como string en el vector; se convierte
// a número para que las comparaciones .eq(startYear) funcionen correctamente.
var forestacionesNum = forestaciones.map(function(feat) {
    return feat.set('anio_plant', ee.Number.parse(feat.get('anio_plant')));
});

// ---- Máscara raster de anio_plant ----
// Pintar los polígonos como imagen evita el error de geometría vacía
// que ocurre cuando algún grupo de anio_plant no tiene polígonos.
var anioPlantRaster = forestacionesNum
    .reduceToImage(['anio_plant'], ee.Reducer.first())
    .rename('anio_plant')
    .toInt16();


// ---- Construcción del mapa estable por grupo anio_plant ----
// Para cada año de inicio se usa la máscara raster para restringir
// los píxeles al grupo correspondiente, sin depender de geometrías
// de colecciones que pueden estar vacías.
var stableImagesList = anos_inicio.map(function(startYear) {

    // Máscara binaria: 1 donde anio_plant == startYear
    var groupMask = anioPlantRaster.eq(startYear);

    // Lista de años de la ventana temporal [startYear … 2024]
    var yearsList = [];
    for (var y = startYear; y <= endYear; y++) {
        yearsList.push(String(y));
    }

    // Imágenes binarias: 1 si clase 9 en ese año, 0 en caso contrario
    var binImages = yearsList.map(function(yr) {
        return coleccion_Argentina
            .select('classification_' + yr)
            .eq(9)
            .rename('classification')
            .int8();
    });

    // Suma de años con clase 9 → frecuencia por píxel
    var frequency = ee.ImageCollection(binImages).reduce(ee.Reducer.sum());

    // Píxeles estables dentro del grupo: frecuencia >= umbral AND anio_plant == startYear
    var stable = frequency
        .gte(frecuencia)
        .and(groupMask)
        .multiply(9)
        .selfMask()
        .rename('reference');

    return stable;
});


// ---- Combinar todos los grupos en un único mapa de referencia ----
var referenceMap = ee.ImageCollection(stableImagesList)
    .mosaic()
    .rename('reference');


// ---- Exportar como asset ----
var assetName = 'forestaciones_pino_edad_mapas_estables_C' + coleccion + '_v' + version;
Export.image.toAsset({
    image:            referenceMap.toInt8(),
    description:      assetName,
    // 🔁 REPLACE: Update to your own GEE asset folder (see `dirout` above).
    assetId:          dirout + assetName,
    scale:            30,
    pyramidingPolicy: { '.default': 'mode' },
    maxPixels:        1e13,
    region:           forestaciones.geometry().bounds()
});
