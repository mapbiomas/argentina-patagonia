//
//
var assetRegions = 'projects/mapbiomas-argentina/assets/ANCILLARY_DATA/VECTOR/Zonificacion-PAT';

//
var assetClass = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/PRECLASSIFICATION/PAT/PAT-REGION-1-v2';

//
var assetStable = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/STABLEMAP/PAT';

// define a region id
var regionId = 1;

var version = {
    'classification': '1',
    'output_stable_map': '2'
};

// 
var palettes = require('users/mapbiomas/modules:Palettes.js');

var regions = ee.FeatureCollection(assetRegions);

var selectedRegion = regions.filter(ee.Filter.eq('Id', regionId));

var region = typeof (userRegion) !== 'undefined' ? userRegion : selectedRegion;

var mapbiomasPalette = palettes.get('classification8');

//
var visClass = {
    'min': 0,
    'max': 67,
    'palette': ['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a5900','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','ffffff','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','ebf8b5','000000','000000','a89358','f79c02','000000','000000','000000','000000','000000','000000','000000','1a88bf'],
    'format': 'png'
};

var visMos = {
    'bands': [
        'swir1_median',
        'nir_median',
        'red_median'
    ],
    'min':0,
    'max':5000,
    'gamma': 0.85
};



var visSerie = {"opacity":1,"bands":["classification_2022"],"min":0,"max":67,"palette":['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a6c00','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','000000','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','f8d81a','000000','000000','000000','f79c02']};

//------------------------------------------------------------------
// User defined functions
//------------------------------------------------------------------
/**
 * 
 * @param {*} image 
 * @returns 
 */
var calculateNumberOfClasses = function (image) {

    var nClasses = image.reduce(ee.Reducer.countDistinctNonNull());

    return nClasses.rename('number_of_classes');
};

//
//
var classification = ee.Image(assetClass)
 //   .filter(ee.Filter.eq('version', version.classification))
//    .filter(ee.Filter.bounds(region))
//    .mosaic()
    .selfMask();

print('classification: ', classification)

// number of classes
var nClasses = calculateNumberOfClasses(classification);

// stable
// cambié select(0) por select(23) porque enmascaraba pixeles sin dato en 1998
// cambiamos a 27 por que es el ultimo año de colección 2. El comentario de arriba es de la col 1
var stable = classification.select(27).multiply(nClasses.eq(1)).selfMask();

// stable con flexibilidad
var modalClass = classification.reduce(ee.Reducer.mode())
var stable2 = modalClass.multiply(nClasses.lt(5))
.multiply(classification.updateMask(classification.eq(modalClass)).gt(0)
                        .reduce(ee.Reducer.sum()).gte(24))
.selfMask(); 
// filtrar por frecuencia... tiene que ser mayor a 88% (por lo menos 24 de los 28 años)

Map.addLayer(classification, visSerie, 'temporal series', false);
Map.addLayer(stable.clip(selectedRegion), visClass, 'stable', true);
Map.addLayer(stable2.clip(selectedRegion), visClass, 'stable', true);

stable = stable2
    .rename('stable')
    .set('collection_id', 1.0)
    .set('version', version.classification)
    .set('region_id', regionId)
    .set('territory', 'PAT');

var stableName = 'PAT-STABLE-REGION-' + regionId.toString() + '-v' + version.output_stable_map;

Export.image.toAsset({
    "image": stable.clip(selectedRegion),
    "description": stableName,
    "assetId": assetStable + '/' + stableName,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": region
}); 


////////////////////////////////////////////////////////////////////////////////////////////////
// calcular tamaño de muestras de acuerdo a la representatividad de cada clase en la zona 

// print(ui.Chart.image.histogram({
//   image: stable.clip(selectedRegion),
//   region: selectedRegion,
//   scale: 30,
//   minBucketWidth: 1,
//   maxPixels:1e13
// }))

var areaZona = selectedRegion.geometry().area().divide(1e4)
print("area zona (ha)", areaZona)

var areaEstable = stable2.gt(0).multiply(ee.Image.pixelArea().divide(1e4))
.reduceRegion({
  reducer:ee.Reducer.sum(), 
  geometry: selectedRegion,
  scale:30, 
  maxPixels:1e13
})
print("area estable (%)", areaEstable.getNumber("mode").divide(areaZona).multiply(100))

var calculateClassProp = function(feature) {
    var props = ee.Image.pixelArea().divide(1e4).divide(areaZona).rename("prop_area")
    .addBands(classification.select(27)) 
    .reduceRegion({
      reducer: ee.Reducer.sum().group({
      groupField: 1,
      groupName: 'class',
    }),
    geometry: feature.geometry(),
    scale: 30,
    maxPixels: 1e13
    })
    
    var classProps = ee.List(props.get('groups'))
    var classPropList = classProps.map(function(item) {
      var dict = ee.Dictionary(item)
      var classNumber = ee.Number(dict.get('class')).format()
      var areaProp = ee.Number(
        dict.get('sum'))
      return ee.List([classNumber, areaProp])
    })
 
    var result = ee.Dictionary(classPropList.flatten())
    
    var Zona = feature.get('Id')
    return ee.Feature(
      feature.geometry(),
      result.set('Id', Zona))
}
 
var class_stable_prop = selectedRegion.map(calculateClassProp).first();

print("proporcion de muestras según representatividad (ref. 2024)", class_stable_prop)

// Numero de muestras por clase
var props = class_stable_prop.toDictionary();

// Get the keys 
var keys = props.keys().filter(ee.Filter.stringStartsWith('item', ''));

// calcular numero de muestras por clase
var N_muestras = ee.Dictionary(
  keys.map(function(key) {
    key = ee.String(key);
    var value = ee.Number(props.get(key));
    var result = value.multiply(1800).divide(0.3).add(200).round();
    return ee.List([key, result]);
  }).flatten()
);

print('Numero de muestras por clase', N_muestras);