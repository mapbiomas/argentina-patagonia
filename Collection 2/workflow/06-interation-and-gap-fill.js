//06-interation-and-gap-fill

var version = {   
  'input':'3',
  'output': '3',
}; 

var palettes = require('users/mapbiomas/modules:Palettes.js');
var mapbiomasPalette = palettes.get('classification8');

var visMos = {
    'bands': [
        'swir1_median',
        'nir_median',
        'red_median'
    ],
    'gain': [0.08, 0.06, 0.2],
    'gamma': 0.85
};

// var visClass = {
//     'bands':['classification_2022'],
//     'min': 0,
//     'max': 67,
//     'palette':['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a6c00','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','000000','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','f8d81a','000000','000000','000000','f79c02'],
//     'format': 'png'
// };

var visClass = {
    'bands':['classification_2022'],
    'min': 0,
    'max': 75,
    'palette': ['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a5900','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','ffffff','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','ebf8b5','000000','000000','a89358','f79c02','000000','000000','000000','000000','000000','000000','000000','1a88bf']
}

// ACA es la zonificacion sin buffer no?
var assetRegions = "projects/mapbiomas-argentina/assets/ANCILLARY_DATA/VECTOR/PAT/ZonificacionesPatagonia_Buffer5km"
// ;'projects/mapbiomas-argentina/assets/ANCILLARY_DATA/VECTOR/ZonificacionesPatagonia_Buffer5km'
var assetPat = 'projects/mapbiomas-argentina/assets/ANCILLARY_DATA/VECTOR/PAT/regional-assets_patagonia-argcol2_buffer2km';

var ZonaBuf50 = Zonas.map(function(f){return f.buffer(30)})
var regions = ee.FeatureCollection(ZonaBuf50);
var regionsBu5k = ee.FeatureCollection(assetRegions);
var pat = ee.FeatureCollection(assetPat);

var assetMosaics = ee.ImageCollection('projects/nexgenmap/MapBiomas2/LANDSAT/ARGENTINA/mosaics-1');
var mosaico2022 = assetMosaics.filter(ee.Filter.eq('year', 2022)).mosaic()

var ClasZ1 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-1-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',1))),
    ClasZ2 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-2-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',2))),
    ClasZ3 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-3-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',3))),
    ClasZ4 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-4-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',4))),
    ClasZ5 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-5-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',5))),
    ClasZ6 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-6-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',6))),
    ClasZ7 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-7-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',7))),
    ClasZ8 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-8-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',8))),
    ClasZ9 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-9-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',9))),
    ClasZ10 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-10-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',10))),
    ClasZ11 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-11-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',11))),
    ClasZ12 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-12-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',12))),
    ClasZ13 = ee.Image("projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-13-v"+version.input),//.clip(regions.filter(ee.Filter.eq('Id',13)));


ClasZ13 = ClasZ13.select(0).rename('classification_1986').addBands(ClasZ13) 
ClasZ13 = ClasZ13.select([0,1,2,3,4,5,6,7,8,9,10,11,12,13]).addBands([
  ClasZ13.select(14).rename("classification_2011"),
  ClasZ13.select([15,16,17,18,19,20,21,22,23,24,25,26,27])
])

print(ClasZ13)



var integracion = ee.ImageCollection([
  ClasZ1.clip(regions.filter(ee.Filter.eq('Id',1))),
  ClasZ2.clip(regions.filter(ee.Filter.eq('Id',2))),
  ClasZ3.clip(regions.filter(ee.Filter.eq('Id',3))),
  ClasZ4.clip(regions.filter(ee.Filter.eq('Id',4))),
  ClasZ5.clip(regions.filter(ee.Filter.eq('Id',5))),
  ClasZ6.clip(regions.filter(ee.Filter.eq('Id',6))),
  ClasZ7.clip(regions.filter(ee.Filter.eq('Id',7))),
  ClasZ8.clip(regions.filter(ee.Filter.eq('Id',8))),
  ClasZ9.clip(regions.filter(ee.Filter.eq('Id',9))),
  ClasZ10.clip(regions.filter(ee.Filter.eq('Id',10))),
  ClasZ11.clip(regions.filter(ee.Filter.eq('Id',11))),
  ClasZ12.clip(regions.filter(ee.Filter.eq('Id',12))),
  ClasZ13.clip(regions.filter(ee.Filter.eq('Id',13)))
]).min()

var integracionBu5k = ee.ImageCollection([
  ClasZ1.clip(regionsBu5k.filter(ee.Filter.eq('Id',1))),
  ClasZ2.clip(regionsBu5k.filter(ee.Filter.eq('Id',2))),
  ClasZ3.clip(regionsBu5k.filter(ee.Filter.eq('Id',3))),
  ClasZ4.clip(regionsBu5k.filter(ee.Filter.eq('Id',4))),
  ClasZ5.clip(regionsBu5k.filter(ee.Filter.eq('Id',5))),
  ClasZ6.clip(regionsBu5k.filter(ee.Filter.eq('Id',6))),
  ClasZ7.clip(regionsBu5k.filter(ee.Filter.eq('Id',7))),
  ClasZ8.clip(regionsBu5k.filter(ee.Filter.eq('Id',8))),
  ClasZ9.clip(regionsBu5k.filter(ee.Filter.eq('Id',9))),
  ClasZ10.clip(regionsBu5k.filter(ee.Filter.eq('Id',10))),
  ClasZ11.clip(regionsBu5k.filter(ee.Filter.eq('Id',11))),
  ClasZ12.clip(regionsBu5k.filter(ee.Filter.eq('Id',12))),
  ClasZ13.clip(regionsBu5k.filter(ee.Filter.eq('Id',13)))
]).min()



var integracionMinBu5k = integracionBu5k.blend(integracion)
 
Map.addLayer(mosaico2022, visMos, 'mosaico2022',false);
Map.addLayer(integracion, visClass, 'integracion Minimo', false);
Map.addLayer(integracionBu5k, visClass, 'integracion  Buffer 5 km', false);
Map.addLayer(integracionMinBu5k, visClass, 'integracion MinBu5k', false);
Map.addLayer(regions.style({fillColor:"ff000000"}), {}, "zonas")

//////////////////////////////////////////////////////////////////////////////////////////
// REMAP //
var anos = ['1986','1998','1999','2000','2001','2002','2003','2004','2005','2006',
            '2007','2008','2009','2010','2011','2012','2013','2014','2015','2016','2017',
            '2018','2019','2020','2021','2022','2023','2024'];

for (var i_ano=0;i_ano<anos.length; i_ano++){  
  var ano = anos[i_ano]; 
  
  // ACA el remap de clases que son de chile... se vuelan? hay que remapear algo? 
  // a las clases de arg por ejemplo... o no?
  var integracion_ano = integracionMinBu5k.select('classification_'+ano)
  // .remap([3,59,60,66,67,61,9,11,12,18,23,25,27,29,33,34],
  //       [3, 3, 3,66, 3,61,9,11,12,18,23,25,27,29,33,34])
  .rename('classification_'+ano)

  // var renova_z3_ano = zone3.select('classification_'+ano).remap([60],[3])
  //     .rename('classification_'+ano)//
  // var matorales_z4 = zone4.select('classification_'+ano).remap([66],[66])
  //     .rename('classification_'+ano)//.clip(clip_matorales_z4)
//  Map.addLayer(matorales_z4, {}, 'matorales_z4', true);

  var integracion_out  = integracion_ano//.blend(matorales_z4)//.blend(renova_z3_ano)

  if (i_ano == 0){ var class_outTotal = integracion_out }  
  else {class_outTotal = class_outTotal.addBands(integracion_out); }
}

print('class_outTotal',class_outTotal)
Map.addLayer(class_outTotal, visClass, 'class_outTotal', false);

var image = class_outTotal

// GAP FILLING //
var years = [
    1986, 1998, 1999, 2000,
    2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008,
    2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016,
    2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024
    ];

/**
 * User defined functions
 */
var applyGapFill = function (image) {

    // apply the gap fill form t0 until tn
    var imageFilledt0tn = bandNames.slice(1)
        .iterate(
            function (bandName, previousImage) {

                var currentImage = image.select(ee.String(bandName));

                previousImage = ee.Image(previousImage);

                currentImage = currentImage.unmask(
                    previousImage.select([0]));

                return currentImage.addBands(previousImage);
              // ACA creo que el problema con la previous es que 1998 tiene mucho vacio...
            }, ee.Image(imageAllBands.select([bandNames.get(0)]))
        );

    imageFilledt0tn = ee.Image(imageFilledt0tn);

    // apply the gap fill form tn until t0
    var bandNamesReversed = bandNames.reverse();

    var imageFilledtnt0 = bandNamesReversed.slice(1)
        .iterate(
            function (bandName, previousImage) {

                var currentImage = imageFilledt0tn.select(ee.String(bandName));

                previousImage = ee.Image(previousImage);

                currentImage = currentImage.unmask(
                    previousImage.select(previousImage.bandNames().length().subtract(1)));

                return previousImage.addBands(currentImage);

            }, ee.Image(imageFilledt0tn.select([bandNamesReversed.get(0)]))
        );


    imageFilledtnt0 = ee.Image(imageFilledtnt0).select(bandNames);

    return imageFilledtnt0;
};


// get band names list 
var bandNames = ee.List(
    years.map(
        function (year) {
            return 'classification_' + String(year);
        }
    )
);

// generate a histogram dictionary of [bandNames, image.bandNames()]
var bandsOccurrence = ee.Dictionary(
    bandNames.cat(image.bandNames()).reduce(ee.Reducer.frequencyHistogram())
);

print("bandsOccurrence", bandsOccurrence);

// insert a masked band 
var bandsDictionary = bandsOccurrence.map(
    function (key, value) {
        return ee.Image(
            ee.Algorithms.If(
                ee.Number(value).eq(2),
                image.select([key]).byte(),
                ee.Image().rename([key]).byte().updateMask(image.select(0))
            )
        );
    }
);

// convert dictionary to image
var imageAllBands = ee.Image(
    bandNames.iterate(
        function (band, image) {
            return ee.Image(image).addBands(bandsDictionary.get(ee.String(band)));
        },
        ee.Image().select()
    )
);

// generate image pixel years
var imagePixelYear = ee.Image.constant(years)
    .updateMask(imageAllBands)
    .rename(bandNames);


// apply the gap fill
var imageFilledtnt0 = applyGapFill(imageAllBands);

Map.addLayer(imageFilledtnt0, visClass, 'imageFilledtnt0', true);


// add connected pixels bands
var imageFilledConnected = imageFilledtnt0.addBands(
    imageFilledtnt0
        .connectedPixelCount(100, true)
        .rename(bandNames.map(
            function (band) {
                return ee.String(band).cat('_conn');
            }
        ))
);

print(imageFilledConnected);
Map.addLayer(imageFilledConnected, visClass, 'imageFilledConnected', true);

// Exportar la clasificacion integrada y rellenada 
var assetClass = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/';
Map.addLayer(pat, null, 'PAT', false)

Export.image.toAsset({
    "image": imageFilledConnected,
    "description": 'PAT-INTEGRACION-v' + version.output,
    "assetId": assetClass + 'PAT-INTEGRACION-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": AExp
}); 





