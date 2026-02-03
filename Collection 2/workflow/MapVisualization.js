//Final map visualization

Map.setOptions("satellite")

var visClass = {
    'bands':['classification_2022'],
    'min': 0,
    'max': 75,
    'palette': ['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a5900','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','ffffff','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','ebf8b5','000000','000000','a89358','f79c02','000000','000000','000000','000000','000000','000000','000000','1a88bf']
}

Map.addLayer(ClasFinal_v2, visClass, 'Clas filtro-v2',false)
Map.addLayer(ClasFinal_v3, visClass, 'Clas filtro-v3', false)
Map.addLayer(ClasFinal_v4, visClass, 'Clas filtro-v4')
Map.addLayer(Zonas.style({color:'black', fillColor:'FF000000'}), null, 'Zonas')



//////////////////////////////////////////////////////////////////////////////////////////////////////////

var years = [
    1985, 1986, 1987, 1988, 1989, 1990,
    1991, 1992, 1993, 1994, 1995,
    1996, 1997, 
    1998, 1999, 2000,
    2001, 2002, 2003, 2004, 2005,
    2006, 2007, 2008, 2009, 2010,
    2011, 2012, 2013, 2014, 2015,
    2016, 2017, 2018, 2019, 2020,
    2021, 2022, 2023, 2024
];

var utils = require("users/bagnato/PAT:utils.js")
var ts_tools = require("users/bagnato/PAT:time_series.js")

var panel = null;
var chk_refresh_plot_flag = null;
var get_panel_chart_ts = function(){
  
  Map.onClick(function(point){
    var punto = ee.Geometry.Point([point["lon"], point["lat"]]);
    
    if(chk_refresh_plot_flag.getValue()){
      panel.remove(panel.widgets().get(1))
      panel.remove(panel.widgets().get(1))
      panel.remove(panel.widgets().get(1))
      
      panel.insert(1,ts_tools.get_time_serie_plot(punto))
      
      var serieClases = ui.Chart.image.regions({
        image: ee.Image(ClasFinal_v4).unmask(0),
        regions: punto,
        reducer: ee.Reducer.first(),
        scale: 30,
        xLabels : years
      }).setOptions(
        { colors: ['black'],
        title: 'Clasif. con muestras ESTABLES',
        })
        .setChartType('ColumnChart');
      
      panel.insert(2, serieClases)
      
      // var serieClases2 = ui.Chart.image.regions({
      //   image: ee.Image(classifiedStack).unmask(0),
      //   regions: punto,
      //   reducer: ee.Reducer.first(),
      //   scale: 30,
      //   xLabels : years
      // }).setOptions(
      //   { colors: ['darkgray'],
      //   title: 'Clasif. con muestras ESTABLES y COMPLEMENTARIAS',
      //   })
      //   .setChartType('ColumnChart');
      
      // panel.insert(3, serieClases2)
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


//Para ver dos mapas sincronizados lado a lado. Comentar o descomentar de acá para abajo
// var leftMap = ui.Map();
// var rightMap = ui.Map();


// // Capas en mapa izquirda
// leftMap.addLayer(ClasFinal_v2, visClass, 'ClasFinal');
// leftMap.addLayer(ClasFinal_v3, visClass, 'ClasFinal_v3');
// leftMap.addLayer(Zonas.style({color:'black', fillColor:'FF000000'}), null, 'Zonas')

// leftMap.setOptions("satellite")
// // Capas en mapa derecha
// rightMap.addLayer(ClasFinal_v3, visClass, 'ClasFinal_v3');
// rightMap.addLayer(Zonas.style({color:'black', fillColor:'FF000000'}), null, 'Zonas')
// rightMap.setOptions("satellite")

// leftMap.centerObject(ClasFinal_v2, 5);

// // Link maps
// var linker = ui.Map.Linker([leftMap, rightMap]);

// // Create the SplitPanel
// var splitPanel = ui.SplitPanel({
//   firstPanel: leftMap,
//   secondPanel: rightMap,
//   orientation: 'horizontal',
//   wipe: false
// });


// ui.root.widgets().reset([splitPanel]);