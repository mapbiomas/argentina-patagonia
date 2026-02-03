//13-reclass

//var zonif = ee.FeatureCollection('projects/mapbiomas-argentina/assets/ANCILLARY_DATA/VECTOR/Zonificacion-PAT')


/// FILTROS GENERALES
// ALTURA MYOR A X, ROCA; ALTURA MENOR A X ERIAL
// PENDIENTE MAYOR A X AGUA PASA A ....
// PENDIENTE MAYOR A X HUMEDAL PASA A ....

// GEOMORFOLOGIA


var DEM = ee.Image("NASA/NASADEM_HGT/001").select("elevation")
var altura = DEM.clip(zonif).rename("altura")
var slope =  ee.Terrain.slope (DEM).clip(zonif).rename("slope")
var aspect =  ee.Terrain.aspect (DEM).clip(zonif).rename("aspect")



var bandas_dem = altura.addBands(slope).addBands(aspect)
//print(bandas_dem, "bandas_dem")


//Paleta 
var mapbiomasPalette = require('users/mapbiomas/modules:Palettes.js').get('classification8');
 
var visClass = {
    'bands':['classification_2022'],
    'min': 0,
    'max': 75,
    'palette': ['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a5900','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','ffffff','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','ebf8b5','000000','000000','a89358','f79c02','000000','000000','000000','000000','000000','000000','000000','1a88bf']
} 
 
var integ = ee.Image('projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-INTEGRACION-v3')
var clasifSF = ee.Image('projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Spatial_Filter-v3')
var clasifT3 = ee.Image('projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-3years-v3')
var clasifT4 = ee.Image('projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-4years-v3')
var clasifT5 = ee.Image('projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-5years-v3')
var clasifif = ee.Image('projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-98and24-v3')
//var clasifFINALsFu = ee.Image('projects/mapbiomas-argentina/assets/COLLECTION1/CLASSIFICATION/FINAL_CLASSIFICATION/PAT-INTEGRACION-2_sFuyp')
var clasifFINALcFu = ee.Image('projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FINAL_CLASSIFICATION/PAT/PAT-INTEGRACION-FINAL-v3')

//print('Clas Final', clasifFINALcFu)

// reclasificaciones
// agua en pendientes sombrías


// REMAPEOS COLECCION 2

var ClasReHuaMU = clasifFINALcFu.clip(HuaMU).where(clasifFINALcFu.eq(11),21).clip(HuaMU)
var ClasRePaaEs = clasifFINALcFu.clip(PaaEs).where(clasifFINALcFu.eq(12),63).clip(PaaEs)
var ClasReBoaFo = clasifFINALcFu.clip(variosaFo).where(clasifFINALcFu.eq(3),9).clip(variosaFo)
var ClasReArbaFo = ClasReBoaFo.clip(variosaFo).where(ClasReBoaFo.eq(66),9).clip(variosaFo)
var ClasReHuaFo = ClasReArbaFo.clip(variosaFo).where(ClasReArbaFo.eq(11),9).clip(variosaFo)
var ClasReBoaArb = clasifFINALcFu.clip(BoaArb).where(clasifFINALcFu.eq(3),66).clip(BoaArb)
var ClasReBoaHu = clasifFINALcFu.clip(BoaHu).where(clasifFINALcFu.eq(3),11).clip(BoaHu)
//var ClasReEsaArb = clasifFINALcFu.clip(EsaArb).where(clasifFINALcFu.eq(63),66).clip(EsaArb)
var ClasReHuaArb = clasifFINALcFu.clip(HuaArb).where(clasifFINALcFu.eq(11),66).clip(HuaArb)
var ClasRePaArb = clasifFINALcFu.clip(PaArb).where(clasifFINALcFu.eq(12),66).clip(PaArb)


var ClasReHuaTu = clasifFINALcFu.clip(HuaTu).where(clasifFINALcFu.eq(11),75).clip(HuaTu)
// acumulados
var ClasReHuaBo = clasifFINALcFu.clip(HuaBo).where(clasifFINALcFu.eq(11),3).clip(HuaBo)
var ClasReHuaBo2 = ClasReHuaBo.clip(HuaBo).where(ClasReHuaBo.eq(12),63).clip(HuaBo)


// Este es de COLECCION 1 pero lkopongo antes por que hay poligonos superpuestos
//var ClasRe13 = clasifFINALcFu.clip(SurTF).mask(slope.gt(5)).where(clasifFINALcFu.eq(33),27).clip(SurTF)



// REMAPEOS COLECCION 1
var ClasRe13 = clasifFINALcFu.clip(SurTF).mask(slope.gt(5)).where(clasifFINALcFu.eq(33),27).clip(SurTF)
var ClasReSaA = clasifFINALcFu.clip(sombraAagua).where(clasifFINALcFu.eq(27),33).clip(sombraAagua)
var ClasReMuaE = clasifFINALcFu.clip(MUaEstepa).where(clasifFINALcFu.eq(21),63).clip(MUaEstepa)

var ClasRe11 = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',11))).mask(slope.gt(10)).where(clasifFINALcFu.eq(33),27).clip(zonif.filter(ee.Filter.eq('Id',11)))
var ClasRe4Ag = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',4))).mask(slope.gt(10)).where(clasifFINALcFu.eq(33),27).clip(zonif.filter(ee.Filter.eq('Id',4)))
var ClasRe4MU = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',4))).mask(altura.gt(1000)).where(clasifFINALcFu.eq(21),66).clip(zonif.filter(ee.Filter.eq('Id',4)))
var ClasRe7MU = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',7))).mask(altura.gt(700)).where(clasifFINALcFu.eq(21),66).clip(zonif.filter(ee.Filter.eq('Id',7)))
var ClasRe2MU = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',2))).mask(slope.gt(10)).where(clasifFINALcFu.eq(21),66).clip(zonif.filter(ee.Filter.eq('Id',2)))
// var ClasRe4Hu = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',4))).mask(slope.gt(10)).where(clasifFINALcFu.eq(11),66).clip(zonif.filter(ee.Filter.eq('Id',4)))
// var ClasRe7Hu = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',7))).mask(slope.gt(10)).where(clasifFINALcFu.eq(11),66).clip(zonif.filter(ee.Filter.eq('Id',7)))
// var ClasRe8Hu = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',8))).mask(slope.gt(10)).where(clasifFINALcFu.eq(11),66).clip(zonif.filter(ee.Filter.eq('Id',8)))

// var ClasRe = clasifFINALcFu.blend(ClasReMuaE).blend(ClasRe11).blend(ClasRe4Ag).blend(ClasRe4MU)
// .blend(ClasRe7MU).blend(ClasRe2MU).blend(ClasRe4Hu).blend(ClasRe7Hu).blend(ClasRe8Hu)//.blend(ClasReMuaE)

var ClasMo = ee.ImageCollection([clasifFINALcFu,ClasRe11,ClasRe4Ag,ClasRe4MU
,ClasRe7MU,ClasRe2MU, ClasReHuaMU,ClasRePaaEs,ClasReBoaFo,ClasReArbaFo,ClasReHuaFo,ClasReBoaArb,ClasReBoaHu,
ClasReHuaArb,ClasRePaArb,ClasReHuaTu,ClasReHuaBo2,ClasReSaA,ClasReMuaE,ClasRe13  ]).mosaic() //,ClasRe4Hu,ClasRe7Hu,ClasRe8Hu,,ClasRe13,ClasReEsaArb


// .clip(zonif.filter(ee.Filter.eq('Id',11)))

// Roca Alto andinda y eriales reclasificados por altura mayor a unmbral segun zonas
var norte = zonif.filter(ee.Filter.lt('Id',10))
var sur = zonif.filter(ee.Filter.and(ee.Filter.gte('Id',10),ee.Filter.lte('Id',12)))
var tf = zonif.filter(ee.Filter.gte('Id',13))
var ClasReRoaErN = ClasMo.clip(norte).mask(altura.lt(1150)).where(ClasMo.eq(29),25).clip(norte)//.clip(zonif.filter(ee.Filter.eq('Id',11)))
var ClasReRoaErS = ClasMo.clip(sur).mask(altura.lt(800)).where(ClasMo.eq(29),25).clip(sur)//.clip(zonif.filter(ee.Filter.eq('Id',11)))
var ClasReRoaErtf = ClasMo.clip(tf).mask(altura.lt(300)).where(ClasMo.eq(29),25).clip(tf)//.clip(zonif.filter(ee.Filter.eq('Id',11)))

var ClasReRoaErM = ee.ImageCollection([ClasReRoaErN,ClasReRoaErS,ClasReRoaErtf]).mosaic()

//var ClasReRoaEr = ee.ImageCollection([clasifFINALcFu,ClasReRoaErM]).mosaic()


var ClasReEraRoN = ClasMo.clip(norte).mask(altura.gt(1150)).where(ClasMo.eq(25),29).clip(norte)//.clip(zonif.filter(ee.Filter.eq('Id',11)))
var ClasReEraRoS = ClasMo.clip(sur).mask(altura.gt(800)).where(ClasMo.eq(25),29).clip(sur)//.clip(zonif.filter(ee.Filter.eq('Id',11)))
var ClasReEraRotf = ClasMo.clip(tf).mask(altura.gt(300)).where(ClasMo.eq(25),29).clip(tf)//.clip(zonif.filter(ee.Filter.eq('Id',11)))

var ClasReEraRoM = ee.ImageCollection([ClasReEraRoN,ClasReEraRoS,ClasReEraRotf]).mosaic()

var ClasReRoaEr = ee.ImageCollection([ClasMo,ClasReRoaErM,ClasReEraRoM]).mosaic()

var ClasReHuaArb = ClasReRoaEr.mask(slope.gt(5)).where(ClasReRoaEr.eq(11),66)//.clip(zonif.filter(ee.Filter.eq('Id',8)))
var ClasReAgaNobs = ClasReRoaEr.mask(slope.gt(10)).where(ClasReRoaEr.eq(33),27)


var ClasRe = ee.ImageCollection([ClasReRoaEr,ClasReHuaArb,ClasReAgaNobs]).mosaic()

/// Agregar 1987 - 1997

var Clas86 = ClasRe.select(['classification_1986'])
var Clas85_97 = ee.ImageCollection([Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86]).toBands().rename(['classification_1985','classification_1986','classification_1987','classification_1988','classification_1989','classification_1990','classification_1991','classification_1992','classification_1993','classification_1994','classification_1995','classification_1996','classification_1997'])
var Clas98_24 = ClasRe.select(ClasRe.bandNames().slice(1))
var ClasFinal = Clas85_97.addBands(Clas98_24)

print(Clas85_97)
print(Clas98_24)
print(ClasFinal)



//MASCARAS RECLASIFICACIONES
// Map.addLayer(integ.select(".*conn"), {min:0, max:15}, "filtro espacial connectividad", false)
// Map.addLayer(altura, pvH, "altura", false)
// Map.addLayer(altura.gt(1000).selfMask(), null , "Mascara altura", false)
// Map.addLayer(slope, pvPend, "pendiente", false)
// Map.addLayer(slope.gt(10).selfMask(), null, "Mascara pendiente", false)


Map.addLayer(clasifSF, visClass, "filtro espacial", false)
// Map.addLayer(clasifT3, visClass, "filtro 3a", false)
// Map.addLayer(clasifT4, visClass, "filtro 4a", false)
//Map.addLayer(clasifT5, visClass, "Filtros Temporales", false)
//Map.addLayer(clasifif, visClass, "Filtro ultimo y 1er año", false)
//Map.addLayer(clasifFINALsFu, visClass, "FINAL sin filtro ultimo año", false)
Map.addLayer(clasifFINALcFu, visClass, "FINAL con filtro ultimo año", false)


// Map.addLayer(clasifFINALcFu.eq(33).selfMask(), pvAgua, "Agua", false)
// Map.addLayer(clasifFINALcFu.eq(27).selfMask(), pvSombra, "Sombra", false)
// Map.addLayer(clasifFINALcFu.eq(11).selfMask(), pvMU, "Humedales", false)
// Map.addLayer(ClasRe11, visClass, "Remap Zona 11", false)

// Map.addLayer(ClasRe13, visClass, "Remap Sur Tierra del Fuego", false)
// Map.addLayer(ClasReSaA, visClass, "Remap SaA", false)
// Map.addLayer(ClasReMuaE, visClass, "Remap MuaE", false)



// Map.addLayer(ClasRe4Ag, visClass, "Remap Zona 4 Agua", false)
// Map.addLayer(ClasRe4MU, visClass, "Remap Zona 4 MU", false)
// Map.addLayer(ClasRe7MU, visClass, "Remap Zona 7 MU", false)
// Map.addLayer(ClasRe2MU, visClass, "Remap Zona 2 MU", false)
// Map.addLayer(ClasRe4Hu, visClass, "Remap Zona 4 Hu", false)
// Map.addLayer(ClasRe7Hu, visClass, "Remap Zona 7 Hu", false)
// Map.addLayer(ClasRe8Hu, visClass, "Remap Zona 8 Hu", false)

//Map.addLayer(ClasRe, visClass, "FINAL con Blend", false)
Map.addLayer(ClasMo, visClass, "FINAL con Mosaic", false)
Map.addLayer(ClasReRoaEr, visClass, "FINAL f Altura", false)
Map.addLayer(ClasRe, visClass, "FINAL f Pendiente", false)
Map.addLayer(ClasRe.eq(27).selfMask(), pvNobs, "No Observado", false)
Map.addLayer(ClasFinal, visClass, "Clas 1985-2024", false)

//Map.addLayer(Fo.style({color:'black', fillColor:'black'}),null, 'Info Auxiliar: Forestaciones', false)

Map.addLayer(slope, pvPen, 'Pendiente', false)
Map.addLayer(slope.lt(3).selfMask(),{palette:['black']}, '3°', false)
Map.addLayer(slope.gt(4).selfMask(),{palette:['black']}, '4°', false)

Map.addLayer(altura.lt(1000).selfMask(), {palette:['black']}, '1000', false)


Map.addLayer(altura.lt(1300).selfMask(), {palette:['black']}, '1300', false)
Map.addLayer(altura.lt(1550).selfMask(), {palette:['black']}, '1550', false)
Map.addLayer(altura, pvAlt, 'Altura', false)
Map.addLayer(Forestaciones.style({color:'black', fillColor:"black"}),null, 'Forestaciones', false)
Map.addLayer(zonif.style({fillColor:"ff000000"}),null, 'Zonas')


Map.setOptions('satellite')
// Map.addLayer(zonif, {}, "zonas", false)



// Exportar la clasificacion integrada y rellenada 
var assetClass = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FINAL_CLASSIFICATION/PAT/';

var version = {   
  'input':'3',
  'output': '4',
};



Export.image.toAsset({
    "image": ClasFinal,
    "description": 'PAT-INTEGRACION-FINAL' + version.output,
    "assetId": assetClass + 'PAT-INTEGRACION-FINAL' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": geometry
}); 





///////////////////////////////////////////////////////////////////////////////////////////
var utils = require("users/bagnato/PAT:utils.js")
var ts_tools = require("users/bagnato/PAT:time_series.js")

var years = [
    // 1985, 1986, 1987, 1988, 1990,
    // 1991, 1992, 1993, 1994, 1995,
    // 1996, 1997, 
    1986, 1998, 1999, 2000,
    2001, 2002, 2003, 2004, 2005,
    2006, 2007, 2008, 2009, 2010,
    2011, 2012, 2013, 2014, 2015,
    2016, 2017, 2018, 2019, 2020,
    2021, 2022, 2023, 2024
];


var years1 = [
    // 1985, 1986, 1987, 1988, 1990,
    // 1991, 1992, 1993, 1994, 1995,
    // 1996, 1997, 
    1998, 1999, 2000,
    2001, 2002, 2003, 2004, 2005,
    2006, 2007, 2008, 2009, 2010,
    2011, 2012, 2013, 2014, 2015,
    2016, 2017, 2018, 2019, 2020,
    2021, 2022, 2023, 2024
];

var panel = null;
var chk_refresh_plot_flag = null;
var get_panel_chart_ts = function(){
  
  Map.onClick(function(point){
    var punto = ee.Geometry.Point([point["lon"], point["lat"]]);
    
    if(chk_refresh_plot_flag.getValue()){
      panel.clear()
      
      panel.insert(1,ts_tools.get_time_serie_plot(punto))
      
      var serieClases = ui.Chart.image.regions({
        image: ee.Image(clasifSF),
        regions: punto,
        reducer: ee.Reducer.first(),
        scale: 30,
        xLabels : years
      }).setOptions(
        { colors: ['black'],
        title: 'Clasif. con filtro Espacial',
        })
        .setChartType('ColumnChart');
      
      panel.insert(2, serieClases)
      
      
       var serieClases4 = ui.Chart.image.regions({
        image: ee.Image(clasifT5),
        regions: punto,
        reducer: ee.Reducer.first(),
        scale: 30,
        xLabels : years1
      }).setOptions(
        { colors: ['darkgray'],
        title: 'Clasif. con filtro Espacial y Temporal (3,4 y 5a)',
        })
        .setChartType('ColumnChart');
      
      panel.insert(5, serieClases4)
      
       var serieClases5 = ui.Chart.image.regions({
        image: ee.Image(clasifFINALcFu),
        regions: punto,
        reducer: ee.Reducer.first(),
        scale: 30,
        xLabels : years
      }).setOptions(
        { colors: ['darkgray'],
        title: 'Clasif. con filtro ultimo año (FINAL)',
        })
        .setChartType('ColumnChart');
      
      panel.insert(6, serieClases5)

var serieClases6 = ui.Chart.image.regions({
        image: ee.Image(clasifFINALcFu),
        regions: punto,
        reducer: ee.Reducer.first(),
        scale: 30,
        xLabels : years
      }).setOptions(
        { colors: ['darkgray'],
        title: 'Clasif. con filtro ultimo año (FINAL)',
        })
        .setChartType('ColumnChart');
      
      panel.insert(7, serieClases6)

      
    }
    
  });
  
  chk_refresh_plot_flag = ui.Checkbox("Mostrar Firma Fenologica NDVI + Serie temporal de clasif estable")
  
  var panel = ui.Panel({
    widgets: [chk_refresh_plot_flag],
    layout: ui.Panel.Layout.Flow('vertical'),
    
  })
  return panel
}
panel = ui.Panel({
  widgets: [utils.get_legend("Clases uso y cobertura del suelo - Patagonia"),
  get_panel_chart_ts()],
  style: {width:'500px'}
  
})
ui.root.add(panel)