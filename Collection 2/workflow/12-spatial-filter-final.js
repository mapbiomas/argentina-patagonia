//12-spatial-filter-final

Map.setOptions("HYBRID");
var version = {         
    'output': '3',
}; // Versión Filtro temporal
 
var min_connect_pixel = 11 //area minima 6pixels = 0,5ha  
                          //11pixels = 1ha
//Paleta 
var mapbiomasPalette = require('users/mapbiomas/modules:Palettes.js').get('classification8');

var visClass = {
    'bands':['classification_2022'],
    'min': 0,
    'max': 75,
    'palette': ['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a5900','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','ffffff','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','ebf8b5','000000','000000','a89358','f79c02','000000','000000','000000','000000','000000','000000','000000','1a88bf']
}
//Carga la clasificación con filtro temporal en ventanas de 4 años
var Filter_5years_UyP = ee.Image('projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-98and24-v'+version.output)



Map.addLayer(Filter_5years_UyP, visClass, 'Filter_5years');

var anos = ['1986','1998','1999','2000','2001','2002','2003','2004','2005','2006',
            '2007','2008','2009','2010','2011','2012','2013','2014','2015','2016','2017',
            '2018','2019','2020','2021','2022','2023','2024'];

var bandNames = ee.List(
    anos.map(
        function (year) {
            return 'classification_' + String(year);
        }
    )
);

var Clas_86 = Clas86.select('classification_1986')

var Filter_c86 = Filter_5years_UyP.addBands(Clas_86)

// add connected pixels bands
var imageFilledConnected = Filter_c86.addBands(
    Filter_c86
        .connectedPixelCount(100, true)
        .rename(bandNames.map(
            function (band) {
                return ee.String(band).cat('_conn');
            }
        ))
);




for (var i_ano=0;i_ano<anos.length; i_ano++){  
  var ano = anos[i_ano]; 
  
  var moda = imageFilledConnected.select('classification_'+ano).focal_mode(2, 'square', 'pixels')
  moda = moda.mask(imageFilledConnected.select('classification_'+ano+'_conn').lte(min_connect_pixel))
  var class_out = imageFilledConnected.select('classification_'+ano).blend(moda)
  
  if (i_ano == 0){ var class_outTotal = class_out }  
  else {class_outTotal = class_outTotal.addBands(class_out); }
}

var class_final = class_outTotal

print(class_final)
Map.addLayer(class_final, visClass, 'class_final');
// Map.addLayer(class_out2, vis, 'class_out2');


var assetClass = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FINAL_CLASSIFICATION/PAT/';

Export.image.toAsset({
    "image": class_final,
    "description": 'PAT-INTEGRACION-FINAL-v' + version.output,
    "assetId": assetClass + 'PAT-INTEGRACION-FINAL-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": AExp
}); 
