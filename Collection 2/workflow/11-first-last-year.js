//11-first-last-year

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
var Filter_5years = ee.Image('projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-5years-v'+version.output)


// the first number will have priority
var ordem_exec_first = [3,66,12,11,75,6,63,21,9,29,25,27,34]; //[3, 33, 21, 13, 25];[3,67,12,11,63,21,9,22,27,34]
var ordem_exec_last = [66,12,11,75,6,63,21,9,29,25,27,34]; //[21];
//var ordem_exec_middle = [33,3, 11,12,15, 19, 22]

var filtered = Filter_5years 

var mask3first = function(valor, imagem){
  var mask = imagem.select('classification_1998').neq (valor)
        .and(imagem.select('classification_1999').eq(valor))
        .and(imagem.select('classification_2000').eq (valor))
  var muda_img = imagem.select('classification_1998').mask(mask.eq(1)).where(mask.eq(1), valor);  
  var img_out = imagem.select('classification_1998').blend(muda_img)
  img_out = img_out.addBands([//imagem.select('classification_1998'),
                              imagem.select('classification_1999'),
                              imagem.select('classification_2000'),
                              imagem.select('classification_2001'),
                              imagem.select('classification_2002'),
                              imagem.select('classification_2003'),
                              imagem.select('classification_2004'),
                              imagem.select('classification_2005'),
                              imagem.select('classification_2006'),
                              imagem.select('classification_2007'),
                              imagem.select('classification_2008'),
                              imagem.select('classification_2009'),
                              imagem.select('classification_2010'),
                              imagem.select('classification_2011'),
                              imagem.select('classification_2012'),
                              imagem.select('classification_2013'),
                              imagem.select('classification_2014'),
                              imagem.select('classification_2015'),
                              imagem.select('classification_2016'),
                              imagem.select('classification_2017'),
                              imagem.select('classification_2018'),
                              imagem.select('classification_2019'),
                              imagem.select('classification_2020'),
                              imagem.select('classification_2021'),
                              imagem.select('classification_2022'),
                              imagem.select('classification_2023'),
                              imagem.select('classification_2024')])
  return img_out;
}

var mask3last = function(valor, imagem){
  var mask = imagem.select('classification_2022').eq (valor)
        .and(imagem.select('classification_2023').eq(valor))
        .and(imagem.select('classification_2024').neq (valor))
  var muda_img = imagem.select('classification_2024').mask(mask.eq(1)).where(mask.eq(1), valor);  
  var img_out = imagem.select('classification_1998')
  img_out = img_out.addBands([//imagem.select('classification_1998'),
                              imagem.select('classification_1999'),
                              imagem.select('classification_2000'),
                              imagem.select('classification_2001'),
                              imagem.select('classification_2002'),
                              imagem.select('classification_2003'),
                              imagem.select('classification_2004'),
                              imagem.select('classification_2005'),
                              imagem.select('classification_2006'),
                              imagem.select('classification_2007'),
                              imagem.select('classification_2008'),
                              imagem.select('classification_2009'),
                              imagem.select('classification_2010'),
                              imagem.select('classification_2011'),
                              imagem.select('classification_2012'),
                              imagem.select('classification_2013'),
                              imagem.select('classification_2014'),
                              imagem.select('classification_2015'),
                              imagem.select('classification_2016'),
                              imagem.select('classification_2017'),
                              imagem.select('classification_2018'),
                              imagem.select('classification_2019'),
                              imagem.select('classification_2020'),
                              imagem.select('classification_2021'),
                              imagem.select('classification_2022'),
                              imagem.select('classification_2023'),])
  var img_out = img_out.addBands(imagem.select('classification_2024').blend(muda_img))
  return img_out;
}

for (var i_class=0;i_class<ordem_exec_first.length; i_class++){  
   var id_class = ordem_exec_first[i_class]; 
   filtered = mask3first(id_class, filtered)
}

for (var i_class=0;i_class<ordem_exec_last.length; i_class++){  
   var id_class = ordem_exec_last[i_class]; 
   filtered = mask3last(id_class, filtered)
}

// for (var i_class=0;i_class<ordem_exec_middle.length; i_class++){  
//   var id_class = ordem_exec_middle[i_class]; 
//   filtered = window5years(filtered, id_class)
//   filtered = window4years(filtered, id_class)
//   filtered = window3years(filtered, id_class)
// }




Map.addLayer(Filter_5years, visClass, 'Filter_5years', true);
Map.addLayer(filtered, visClass, 'class_final', true);

print(filtered)
var assetClass = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/';

Export.image.toAsset({
    "image": filtered,
    "description": 'PAT-INTEGRACION-Temporal_Filter-98and24-v' + version.output,
    "assetId": assetClass + 'PAT-INTEGRACION-Temporal_Filter-98and24-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": AExp
}); 


/*


var anos = [1998,1999,2000,2001,2002,2003,2004,2005,2006,2007,2008,2009,2010,2011,2012,2013,2014,2015,2016,2017,2018,2019,2020,2021,2022];
for (var i_ano=0;i_ano<anos.length; i_ano++){
  var ano = anos[i_ano];
  
  var class_ano = Filter_5years.select('classification_'+ano)
// CHILE falta atualizar esse REMAP com classes naturais
  var class_nivel0_ano = class_ano.remap([3,67,12,11,63,21,9,22,27,34],[3,67,12,11,63,21,9,22,27,34]).rename('classification_'+ano)

  if (i_ano == 0){ var class_nivel0 = class_nivel0_ano }  
  else {class_nivel0 = class_nivel0.addBands(class_nivel0_ano); }
}

var nivel0_2022 = class_nivel0.select('classification_2022')
var nivel0_2021 = class_nivel0.select('classification_2021')

// corrige desmatamentos pequenos no último ano
var desmat = nivel0_2022.eq(10).and(nivel0_2021.eq(1))
var conectedDesmat = desmat.selfMask().connectedPixelCount(20,true).reproject('epsg:4326', null, 30);
var desmat1ha = conectedDesmat.lte(11)
var ruido_desmat21 = Filter_5years.select('classification_2021').updateMask(desmat1ha)

// corrige REGEN pequenos no último ano
var regen = nivel0_2022.eq(1).and(nivel0_2021.eq(10))
var conectedRegen = regen.selfMask().connectedPixelCount(25,true).reproject('epsg:4326', null, 30);
var regen1ha = conectedRegen.lte(22)
var ruido_regen21 = Filter_5years.select('classification_2021').updateMask(regen1ha)


var nivel0_1998 = class_nivel0.select('classification_1998')
var nivel0_1999 = class_nivel0.select('classification_1999')

// corrige desmatamentos pequenos no primeiro ano
var desmat = nivel0_1998.eq(1).and(nivel0_1999.eq(10))
var conectedDesmat = desmat.selfMask().connectedPixelCount(30,true).reproject('epsg:4326', null, 30);
var desmat1ha = conectedDesmat.lte(22)
var ruido_desmat98 = Filter_5years.select('classification_1999').updateMask(desmat1ha)


// corrige REGEN pequenos no primeiro ano
var regen = nivel0_1998.eq(10).and(nivel0_1999.eq(1))
var conectedregen = regen.selfMask().connectedPixelCount(30,true).reproject('epsg:4326', null, 30);
var regen1ha = conectedregen.lte(11)
var ruido_regen98 = Filter_5years.select('classification_1999').updateMask(regen1ha)


for (var i_ano=0;i_ano<anos.length; i_ano++){
  var ano = anos[i_ano];
  
  var class_ano = Filter_5years.select('classification_'+ano)

  if (ano == 1998) {  var class_corr = class_ano.blend(ruido_desmat98).blend(ruido_regen98)}
  else if (ano == 2022) {  
    class_corr = class_ano.blend(ruido_desmat21).blend(ruido_regen21)  }
  else {class_corr = class_ano}

  if (i_ano == 0){ var class_final = class_corr}  
  else {class_final = class_final.addBands(class_corr)}

}

*/