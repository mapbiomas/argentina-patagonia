// ============================================================
// MAPA DE CLASES ESTABLES (NO FORESTACIÓN) — Patagonia
// MapBiomas Argentina — Colección 3 — Área de Forestaciones
// ============================================================
// Genera un mapa de píxeles estables de clases ajenas a la
// clase 9 (Silvicultura/Forestaciones) dentro del polígono
// forestaciones_buffer.
//
// La clase 9 queda enmascarada (valor 0). El resto se agrupa:
//   1 = Leñoso   (bosques, arbustales, silvicultura excluida)
//   2 = Otras    (herbáceas, pasturas, agricultura, urbano…)
//   3 = Agua     (ríos, lagos, hielo/nieve)
//
// Un píxel es "estable" si mantuvo la misma clase remapeada
// durante al menos `frecuencia` años del período 1985–2024.
//
// NOTA firstNonNull: si un píxel alcanza el umbral en más de
// una clase (ej. 20 años leñoso + 20 años pastura), se le
// asigna la clase de menor número (1 > 2 > 3). Esto refleja
// una prioridad implícita a favor de la clase leñosa.
// ============================================================


// ---- Parámetros configurables ----
var version   = '1';
var coleccion = '2';
var frecuencia = 20;   // años mínimos con la misma clase para ser "estable"
var sufix     = '_85_24';

// Carpeta raíz de assets (sin barra final)
// 🔁 REPLACE: Update to your own GEE asset folder for the sample outputs.
var dirout = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/SAMPLES';


// ---- Assets de entrada ----
// 🔁 REPLACE: National multi-year classification image.
var colecao = ee.Image(
    'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/INTEGRATION/mapbiomas_argentina_collection1_integration_v8');

// 🔁 REPLACE: Buffered plantation-area polygon (defines the extent
// considered here).
var forestaciones_buffer = ee.FeatureCollection(
    'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/AUXILIARY_DATA/VECTOR/plantaciones_patagonia_buffers_10000');


// ---- Período 1985–2024 ----
var anos = [
    '1985','1986','1987','1988','1989','1990','1991','1992','1993','1994',
    '1995','1996','1997','1998','1999','2000','2001','2002','2003','2004',
    '2005','2006','2007','2008','2009','2010','2011','2012','2013','2014',
    '2015','2016','2017','2018','2019','2020','2021','2022','2023','2024'
];
var freq_lim = frecuencia;


// ---- Máscara espacial: recortar al área de forestaciones_buffer ----
var maskBuffer = forestaciones_buffer.reduceToImage(['OBJECTID'], ee.Reducer.first());
var colecao_masked = colecao.updateMask(maskBuffer);


// ---- Remapeo unificado (Colección 2) ----
// Leñoso (1):  3=Bosques cerrados, 4=Bosques abiertos, 6=Bosques inundables,
//              66=Arbustales cerrados, 77=Arbustales abiertos
// Otras (2):   11=Herbáceas inundables, 12=Herbáceas, 15=Pasturas,
//              18=Agricultura, 19=Cultivos temporarios, 36=Cultivos perennes,
//              21=Mosaico de usos, 63=Mosaico arbustos/herbáceas,
//              73=Turberas, 24=Áreas urbanas, 25=Otras no vegetadas
// Agua (3):    33=Ríos/lagunas/lagos, 34=Hielo/nieve permanente
// Máscara (0): 9=Silvicultura (excluida), 27=No observado
var fromClasses = [3, 4, 6, 9, 66, 77, 11, 12, 15, 63, 73, 24, 25, 33, 34, 18, 19, 36, 21, 27];
var toClasses   = [1, 1, 1, 0,  1,  1,  2,  2,  2,  2,  2,  2,  2,  3,  3,  2,  2,  2,  2,  0];


// ---- Construcción de colección anual remapeada ----
var colList = ee.List([]);

for (var i = 0; i < anos.length; i++) {
    var colflor = colecao_masked
        .select('classification_' + anos[i])
        .remap(fromClasses, toClasses);
    colList = colList.add(colflor.int8());
}

var collection = ee.ImageCollection(colList);


// ---- Función: máscara de frecuencia por clase ----
// Cuenta los años en que cada píxel tuvo la clase `classId`
// y devuelve una imagen con ese valor donde se supera el umbral.
var classFrequency = { '1': freq_lim, '2': freq_lim, '3': freq_lim };

var getFrequencyMask = function(classId) {
    var classIdInt = parseInt(classId, 10);

    var frequency = collection.map(function(image) {
        return image.eq(classIdInt);
    }).reduce(ee.Reducer.sum());

    var mask = frequency
        .gte(classFrequency[classId])
        .multiply(classIdInt)
        .toByte();

    return mask.mask(mask.eq(classIdInt)).rename('frequency').set('class_id', classId);
};


// ---- Mapa de referencia ----
// firstNonNull evalúa en orden 1 → 2 → 3, por lo que en caso de
// overlap (píxel estable en dos clases) gana la clase de menor número.
var frequencyMasks = ee.ImageCollection.fromImages(
    Object.keys(classFrequency).map(getFrequencyMask)
);

var referenceMap = frequencyMasks
    .reduce(ee.Reducer.firstNonNull())
    .rename('reference')
    .clip(forestaciones_buffer.geometry().bounds())
    .toInt8();


// ---- Exportación ----
var assetName = 'forestry_mbclass_stable_map_national_C' + coleccion + sufix + '_v' + version;
Export.image.toAsset({
    image:            referenceMap,
    description:      assetName,
    // 🔁 REPLACE: Update to your own GEE asset folder (see `dirout` above).
    assetId:          dirout + '/' + assetName,
    scale:            30,
    pyramidingPolicy: { '.default': 'mode' },
    maxPixels:        1e13,
    region:           forestaciones_buffer.geometry().bounds()
});
