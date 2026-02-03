//08-temporal-3years

Map.setOptions("HYBRID");

var version = {         
    'output': '3',
}; // Versión Filtro temporal



//Paleta 
var mapbiomasPalette = require('users/mapbiomas/modules:Palettes.js').get('classification8');

var visClass = {
    'bands':['classification_2022'],
    'min': 0,
    'max': 75,
    'palette': ['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a5900','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','ffffff','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','ebf8b5','000000','000000','a89358','f79c02','000000','000000','000000','000000','000000','000000','000000','1a88bf']
}

var visClass2 = {
    'bands':['classification_2015'],
    'min': 0,
    'max': 75,
    'palette': ['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a5900','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','ffffff','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','ebf8b5','000000','000000','a89358','f79c02','000000','000000','000000','000000','000000','000000','000000','1a88bf']
}


//Carga la clasificación con filtro espacial 
var spatialFilter = ee.Image('projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Spatial_Filter-v'+version.output)
                  
print(spatialFilter)
//corrige antrópico 
var anos = [
   2023,2022,2021,2020,2019,2018,2017,2016,2015,2014,2013,
   2012,2011,2010,2009,2008,2007,2006,2005,2004,2003,2002,2001,
   2000,1999
            ];


var window3years = function(imagem, classe){
   var class_final = imagem.select('classification_2024')
   
   for (var i_ano=0;i_ano<anos.length; i_ano++){
     var ano = anos[i_ano];
     var class_ano = imagem.select('classification_'+ano)
     var mask_3 = imagem.select('classification_'+ (ano + 1)).neq(classe)
                .and(imagem.select('classification_'+ (ano)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 1)).neq(classe))
     mask_3 = imagem.select('classification_'+ (ano - 1))
    // para que no limpie las clases de agua (33)
     .remap([3,66,6,12,11,75,63,21,9,29,25,27,34],[3,66,6,12,11,75,63,21,9,29,25,27,34])
     .updateMask(mask_3)
     
     var class_corr = class_ano.blend(mask_3.rename('classification_'+ (ano)))
     class_final = class_final.addBands(class_corr)
   }
   class_final = class_final.addBands(imagem.select('classification_1998'))
   return class_final
}

// ACA reemplazar por las clases presentes en la iniciativa
// hay jerarquia?
var filtered = window3years(spatialFilter, 3) //Bosque
filtered = window3years(filtered, 63) // Estepa
filtered = window3years(filtered, 66) // Arbustal
filtered = window3years(filtered, 12) // Pastizal
filtered = window3years(filtered, 21) // Mosaico Uso
filtered = window3years(filtered, 9)  // Plantaciones Forestales
filtered = window3years(filtered, 6) // Leñosas Inundables
filtered = window3years(filtered, 11) // Humedales
filtered = window3years(filtered, 75) // Turberas
filtered = window3years(filtered, 29) // Roca Altoandino
filtered = window3years(filtered, 25) // Desiertos y Eriales
filtered = window3years(filtered, 34) // Nieve
filtered = window3years(filtered, 27) // No observado
//filtered = window3years(filtered, 33) // Agua



var anos = ['1998','1999','2000','2001','2002','2003','2004','2005','2006',
            '2007','2008','2009','2010','2011','2012','2013','2014','2015','2016','2017',
            '2018','2019','2020','2021','2022','2023','2024'];

for (var i_ano=0;i_ano<anos.length; i_ano++){  
  var ano = anos[i_ano]; 
  
  var filtered_ano = filtered.select('classification_'+ano)
  if (i_ano == 0){ var class_outTotal = filtered_ano }  
  else {class_outTotal = class_outTotal.addBands(filtered_ano); }

}


Map.addLayer(spatialFilter, visClass, 'Filtro espacial todos', false);
Map.addLayer(class_outTotal, visClass, 'Filtro Temporal de 3 años todos', false);

Map.addLayer(spatialFilter.select('classification_2015'), visClass2, 'spatialFilter 2015', true);
Map.addLayer(class_outTotal.select('classification_2015'), visClass2, 'class_final2 2015', true);

var assetClass = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/';

print(class_outTotal)
Export.image.toAsset({
    "image": class_outTotal,
    "description": 'PAT-INTEGRACION-Temporal_Filter-3years-' + version.output,
    "assetId": assetClass + 'PAT-INTEGRACION-Temporal_Filter-3years-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": AExp
}); 
