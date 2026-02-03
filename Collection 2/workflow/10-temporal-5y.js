//10-temporal-5years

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

//Carga la clasificación con filtro temporal en ventanas de 4 años
var Filter_4years = ee.Image('projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-4years-v'+version.output)


//corrige antrópico 
var anos = [
   2023,2020,2017,2014,
   2011,2008,2005,2002,
            ];

var window5years = function(imagem, classe){
   var class_final = imagem.select('classification_2024')
   //class_final = class_final.addBands(imagem.select('classification_2023'))
   
   for (var i_ano=0;i_ano<anos.length; i_ano++){
     var ano = anos[i_ano];
     var class_ano = imagem.select('classification_'+ano)
     var mask_3 = imagem.select('classification_'+ (ano + 1)).neq(classe)
                .and(imagem.select('classification_'+ (ano)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 1)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 2)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 3)).neq(classe))
     mask_3 = imagem.select('classification_'+ (ano - 3)).updateMask(mask_3)
          .remap([3,67,12,11,63,21,9,22,27,34],[3,67,12,11,63,21,9,22,27,34])//.remap([3,9,29,34],[3,9,29,34])
     var class_corr = class_ano.blend(mask_3.rename('classification_'+ ano))
     class_final = class_final.addBands(class_corr)
     var class_corr2 = imagem.select('classification_'+ (ano - 1)).blend(mask_3.rename('classification_'+ (ano - 1)))
     class_final = class_final.addBands(class_corr2)
     var class_corr3 = imagem.select('classification_'+ (ano - 2)).blend(mask_3.rename('classification_'+ (ano - 2)))
     class_final = class_final.addBands(class_corr3)
   }
   class_final = class_final.addBands(imagem.select('classification_1999'))
   class_final = class_final.addBands(imagem.select('classification_1998'))
   return class_final
}

// ACA reemplazar por las clases presentes en la iniciativa
// hay jerarquia?

var filtered = window5years(Filter_4years, 3) //Bosque
filtered = window5years(filtered, 63) // Estepa
filtered = window5years(filtered, 66) // Arbustal
filtered = window5years(filtered, 12) // Pastizal
filtered = window5years(filtered, 21) // Mosaico Uso
filtered = window5years(filtered, 9)  // Plantaciones Forestales
filtered = window5years(filtered, 6) // Leñosas Inundables
filtered = window5years(filtered, 11) // Humedales
filtered = window5years(filtered, 75) // Turberas
filtered = window5years(filtered, 29) // Roca Altoandino
filtered = window5years(filtered, 25) // Desiertos y Eriales
filtered = window5years(filtered, 34) // Nieve
filtered = window5years(filtered, 27) // No observado
//filtered = window4years(filtered, 33) // Agua

print('pares',filtered)

//corrige antrópico 
var anos = [
   2022,2019,2016,2013,
   2010,2007,2004,2001,
            ];

//var anos = [2020];

var window5years = function(imagem, classe){
   var class_final2 = imagem.select('classification_2024')
   class_final2 = class_final2.addBands(imagem.select('classification_2023'))
   //class_final2 = class_final2.addBands(imagem.select('classification_2022'))
   
   for (var i_ano=0;i_ano<anos.length; i_ano++){
     var ano = anos[i_ano];
     var class_ano = imagem.select('classification_'+ano)
     var mask_3 = imagem.select('classification_'+ (ano + 1)).neq(classe)
                .and(imagem.select('classification_'+ (ano)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 1)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 2)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 3)).neq(classe))
     mask_3 = imagem.select('classification_'+ (ano - 3)).updateMask(mask_3)
          .remap([3,67,12,11,63,21,9,22,27,34],[3,67,12,11,63,21,9,22,27,34])//.remap([3,9,29,34,66,11,18],[3,9,29,34,66,11,18]) //aplico solo a mis clases de interés
     var class_corr = class_ano.blend(mask_3.rename('classification_'+ ano))
     class_final2 = class_final2.addBands(class_corr)
     var class_corr2 = imagem.select('classification_'+ (ano - 1)).blend(mask_3.rename('classification_'+ (ano - 1)))
     class_final2 = class_final2.addBands(class_corr2)
     var class_corr3 = imagem.select('classification_'+ (ano - 2)).blend(mask_3.rename('classification_'+ (ano - 2)))
     class_final2 = class_final2.addBands(class_corr3)
   }
   class_final2 = class_final2.addBands(imagem.select('classification_1998'))
   return class_final2
}

filtered = window5years(Filter_4years, 3) //Bosque
filtered = window5years(filtered, 63) // Estepa
filtered = window5years(filtered, 66) // Arbustal
filtered = window5years(filtered, 12) // Pastizal
filtered = window5years(filtered, 21) // Mosaico Uso
filtered = window5years(filtered, 9)  // Plantaciones Forestales
filtered = window5years(filtered, 6) // Leñosas Inundables
filtered = window5years(filtered, 11) // Humedales
filtered = window5years(filtered, 75) // Turberas
filtered = window5years(filtered, 29) // Roca Altoandino
filtered = window5years(filtered, 25) // Desiertos y Eriales
filtered = window5years(filtered, 34) // Nieve
filtered = window5years(filtered, 27) // No observado
//filtered = window4years(filtered, 33) // Agua

print('impares',filtered)

//corrige antrópico 
var anos = [
   2021,2018,2015,2012,
   2009,2006,2003,
            ];

//var anos = [2020];

var window5years = function(imagem, classe){
   var class_final3 = imagem.select('classification_2024')
 class_final3 = class_final3.addBands(imagem.select('classification_2023'))
 class_final3 = class_final3.addBands(imagem.select('classification_2022'))
   
   for (var i_ano=0;i_ano<anos.length; i_ano++){
     var ano = anos[i_ano];
     var class_ano = imagem.select('classification_'+ano)
     var mask_3 = imagem.select('classification_'+ (ano + 1)).neq(classe)
                .and(imagem.select('classification_'+ (ano)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 1)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 2)).eq(classe))
                .and(imagem.select('classification_'+ (ano - 3)).neq(classe))
     mask_3 = imagem.select('classification_'+ (ano - 3)).updateMask(mask_3)
     .remap([3,67,12,11,63,21,9,22,27,34],[3,67,12,11,63,21,9,22,27,34])//.remap([3,9,29,34],[3,9,29,34])
     var class_corr = class_ano.blend(mask_3.rename('classification_'+ ano))
     class_final3 = class_final3.addBands(class_corr)
     var class_corr2 = imagem.select('classification_'+ (ano - 1)).blend(mask_3.rename('classification_'+ (ano - 1)))
     class_final3 = class_final3.addBands(class_corr2)
     var class_corr3 = imagem.select('classification_'+ (ano - 2)).blend(mask_3.rename('classification_'+ (ano - 2)))
     class_final3 = class_final3.addBands(class_corr3)
   }
   class_final3 = class_final3.addBands(imagem.select('classification_2000'))
   class_final3 = class_final3.addBands(imagem.select('classification_1999'))
   class_final3 = class_final3.addBands(imagem.select('classification_1998'))
   return class_final3
}

filtered = window5years(Filter_4years, 3) //Bosque
filtered = window5years(filtered, 63) // Estepa
filtered = window5years(filtered, 66) // Arbustal
filtered = window5years(filtered, 12) // Pastizal
filtered = window5years(filtered, 21) // Mosaico Uso
filtered = window5years(filtered, 9)  // Plantaciones Forestales
filtered = window5years(filtered, 6) // Leñosas Inundables
filtered = window5years(filtered, 11) // Humedales
filtered = window5years(filtered, 75) // Turberas
filtered = window5years(filtered, 29) // Roca Altoandino
filtered = window5years(filtered, 25) // Desiertos y Eriales
filtered = window5years(filtered, 34) // Nieve
filtered = window5years(filtered, 27) // No observado
//filtered = window4years(filtered, 33) // Agua


print('3',filtered)

var anos = ['1998','1999','2000','2001','2002','2003','2004','2005','2006',
            '2007','2008','2009','2010','2011','2012','2013','2014','2015','2016','2017',
            '2018','2019','2020','2021','2022','2023','2024'];

for (var i_ano=0;i_ano<anos.length; i_ano++){  
  var ano = anos[i_ano]; 
  
  var filtered_ano = filtered.select('classification_'+ano)
  if (i_ano == 0){ var class_outTotal = filtered_ano }  
  else {class_outTotal = class_outTotal.addBands(filtered_ano); }

}

// ACA no estoy segura de por que esta esto...
var prueba = class_outTotal
var drawinfTools = Map.drawingTools();

var geometryList = drawinfTools.layers().map(
    function (obj) {

        var eeObject = obj.getEeObject();

        return ee.Algorithms.If(
            ee.String(ee.Algorithms.ObjectType(eeObject)).equals('FeatureCollection'),
            eeObject,
            ee.FeatureCollection(eeObject)
        );

    }
);


var featCollection = ee.FeatureCollection(geometryList);

// flatten collection of collections into a single collection and
// removes non-standard data
featCollection = featCollection.flatten()
    .filter(ee.Filter.neq('from', null))
    .filter(ee.Filter.neq('to', null));

print(featCollection);

var imageFrom = ee.Image().paint(featCollection, 'from');
var imageTo = ee.Image().paint(featCollection, 'to');

prueba = prueba.where(prueba.eq(imageFrom), imageTo);

Map.addLayer(Filter_4years, {}, 'Filter_4years', false);
Map.addLayer(class_outTotal, {}, 'filtered_5years', false);

Map.addLayer(Filter_4years.select('classification_2022'), visClass, 'Filter_4years', true);
Map.addLayer(class_outTotal.select('classification_2022'), visClass, 'filtered_5years', false);
Map.addLayer(prueba.select('classification_2022'), visClass, 'remap_5years', true);

print(class_outTotal)
var assetClass = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/';

Export.image.toAsset({
    "image": class_outTotal,
    "description": 'PAT-INTEGRACION-Temporal_Filter-5years-v' + version.output,
    "assetId": assetClass + 'PAT-INTEGRACION-Temporal_Filter-5years-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": AExp
}); 