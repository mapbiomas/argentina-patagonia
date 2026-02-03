/*
1. Formaciones Leñosas Naturales (ID=1)
1.1 Bosque (ID=3)
1.2 Arbustal (ID=63)
1.3 Leñosas Inundables (ID=6)

2. Formaciones Herbaceas Naturales (ID = 10)
2.1 Pastizales (ID=12)
2.2 Vegas/mallines (ID=11)
2.3 Turberas (ID=75)
2.4 Estepa (ID=63)

3. Áreas agropecuarias (ID=14)
3.1 Mosaico de Usos (ID=21)
3.2 Plantaciones Forestales (ID=9)

4. Áreas no vegetadas (ID=22)
4.1 Roca alto andina (ID=29)
4.2 Desiertos y Eriales (ID=25)
4.3 Areas Urbanas (ID=24)

5. Cuerpos de agua (ID=26)
5.1 Ríos, lagunas y lagos (ID=33)
5.2 Hielo y nieve en superficie (ID=34)

6. No Observado (ID=27)

*/
// save the script with the name of the grid_name in the FOLDER of your institution
//




/*
1. Formaciones Leñosas Naturales (ID=1)
1.1 Bosque (ID=3)
1.2 Arbustal (ID=63)
1.3 Leñosas Inundables (ID=6)

2. Formaciones Herbaceas Naturales (ID = 10)
2.1 Pastizales (ID=12)
2.2 Vegas/mallines (ID=11)
2.3 Turberas (ID=75)
2.4 Estepa (ID=63)

3. Áreas agropecuarias (ID=14)
3.1 Mosaico de Usos (ID=21)
3.2 Plantaciones Forestales (ID=9)

4. Áreas no vegetadas (ID=22)
4.1 Roca alto andina (ID=29)
4.2 Desiertos y Eriales (ID=25)
4.3 Areas Urbanas (ID=24)

5. Cuerpos de agua (ID=26)
5.1 Ríos, lagunas y lagos (ID=33)
5.2 Hielo y nieve en superficie (ID=34)

6. No Observado (ID=27)

*/
// save the script with the name of the grid_name in the FOLDER of your institution
//



// Define a regionId (1... 13) y celdaId según figura en la Planilla
// GUARDAR EL SCRIPT CON EL NOMBRE 01-collect_samples_"celdaId" antes de comenzar la toma de muestras.
var regionId = 1;
var celdaId = '1-1'
var nTrainingPoints = 2000   // Number of points to training
var nValidationPoints = 500   // Number of points to validate



// Landsat images that will be added to Layers
var years = [
    // 1985, 1986, 1987, 1988, 1989, 1990,
    // 1991, 1992, 1993, 1994, 1995,
    // 1996, 1997,  
    1986, 1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005,
    2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013, 
    2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 
    2022, 2023, 2024
];

// Version that will be saved
var versionOutput = 1;

//
var assetMosaics = 'projects/nexgenmap/MapBiomas2/LANDSAT/ARGENTINA/mosaics-1';
print('Espacio de atributis', ee.Image(ee.ImageCollection(assetMosaics).first()).bandNames())
print(ee.ImageCollection(assetMosaics).limit(5))
//
//var assetRegions = 'users/bagnato/MBP/Zonificacion/Zonificacion-UV_AtrF_Smpl';
var assetRegions = 'users/bagnato/MBP/Zonificacion/ZonaGrilla';
var celda = ee.FeatureCollection(assetRegions).filter(ee.Filter.eq('ZonaGri',celdaId));

print('Numero de Muestras por clase para esta Celda', celda.first().get('nMuestras'))


// Classes that will be exported
var assetSamples = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/SAMPLES/STABLE/PAT';

//
var featureSpace = [
    'slope',
    'green_median_texture',
    'gcvi_median_wet',
    'gcvi_median',
    'gcvi_median_dry',
    "blue_median",
    "evi2_median",
    "green_median",
    "red_median",
    "nir_median",
    "swir1_median",
    "swir2_median",
    "gv_median",
    "gvs_median",
    "npv_median",
    "soil_median",
    "shade_median",
    "ndfi_median",
    "ndfi_median_wet",
    "ndvi_median",
    "ndvi_median_dry",
    "ndvi_median_wet",
    "ndwi_median",
    "ndwi_median_wet",
    "savi_median",
    "sefi_median",
    "ndfi_stdDev",
    "sefi_stdDev",
    "soil_stdDev",
    "npv_stdDev",
    "ndwi_amp"
];

var visClass = {
    'min': 0,
    'max': 49,
    'palette': mapbiomasPalette
};

var visMos = {
  'min':0, 'max':5000,
    'bands': [
        'nir_median',
        'swir1_median',
        'red_median'
    ],
    //'gain': [0.06, 0.08, 0.2],
    'gamma': 1
};

var palettes = require('users/mapbiomas/modules:Palettes.js');

var mosaics = ee.ImageCollection(assetMosaics);
var regions = ee.FeatureCollection(assetRegions);
//print("mosaics",mosaics)
print("regions",regions)

var selectedRegion = regions.filter(ee.Filter.eq('ZonaGri', celdaId));

var mapbiomasPalette = palettes.get('classification6');

/**
 * List of feature collection you must should for sample collection
 */
var region = typeof (userRegion) !== 'undefined' ? userRegion : selectedRegion;


var samplesList = [
    typeof (Bosque) !== 'undefined' ? Bosque : ee.FeatureCollection([]),
    typeof (Arbustal) !== 'undefined' ? Arbustal : ee.FeatureCollection([]),
    typeof (LenosasInundables) !== 'undefined' ? LenosasInundables : ee.FeatureCollection([]),
    typeof (Pastizales) !== 'undefined' ? Pastizales : ee.FeatureCollection([]),
    typeof (Vegas_Mallines) !== 'undefined' ? Vegas_Mallines : ee.FeatureCollection([]),
    typeof (Turberas) !== 'undefined' ? Turberas : ee.FeatureCollection([]),
    typeof (Estepa) !== 'undefined' ? Estepa : ee.FeatureCollection([]),
    typeof (MosaicoUsos) !== 'undefined' ? MosaicoUsos : ee.FeatureCollection([]),
    typeof (PlantacionesForestales) !== 'undefined' ? PlantacionesForestales : ee.FeatureCollection([]),
    typeof (RocaAltoAndina) !== 'undefined' ? RocaAltoAndina : ee.FeatureCollection([]),
    typeof (DesiertosyEriales) !== 'undefined' ? DesiertosyEriales : ee.FeatureCollection([]),
    typeof (RiosLagosOceano) !== 'undefined' ? RiosLagosOceano : ee.FeatureCollection([]),
    typeof (GlaciarNieveHielo) !== 'undefined' ? GlaciarNieveHielo : ee.FeatureCollection([]),
    typeof (NoObservado) !== 'undefined' ? NoObservado : ee.FeatureCollection([]),
];

print(samplesList);
//------------------------------------------------------------------
// User defined functions
//------------------------------------------------------------------

/**
 * Create a function to collect random point inside the polygons
 * @param {*} polygons 
 * @param {*} nPoints 
 * @returns 
 */
var generatePoints = function (polygons, nPoints) {

    // convert polygons to raster
    var polygonsRaster = ee.Image().paint({
        featureCollection: polygons,
        color: 'class'
    }).rename('class');

    // Generate N random points inside the polygons
    var points = polygonsRaster.stratifiedSample({
        'numPoints': nPoints,
        'classBand': 'class',
        'region': polygons,
        'scale': 30,
        'seed': 1,
        'dropNulls': true,
        'geometries': true
    });

    return points;
};
//------------------------------------------------------------------
// User defined functions
//------------------------------------------------------------------
// merges all polygons
var samplesPolygons = ee.List(samplesList).iterate(
    function (sample, samplesPolygon) {
        return ee.FeatureCollection(samplesPolygon).merge(sample);
    },
    ee.FeatureCollection([])
);

// filter by user defined region "userRegion" if exists
samplesPolygons = ee.FeatureCollection(samplesPolygons)
    .filter(ee.Filter.bounds(region));

// avoid geodesic operation error
samplesPolygons = samplesPolygons.map(
    function (polygon) {
        return polygon.buffer(1, 10);
    }
);

// generate training points
var trainingPoints = generatePoints(samplesPolygons, nTrainingPoints);

// generate validation points
var validationPoints = generatePoints(samplesPolygons, nValidationPoints);

print('trainingPoints', trainingPoints.aggregate_histogram('class'));
print('validationPoints', validationPoints.aggregate_histogram('class'));

// set sample type
trainingPoints = trainingPoints.map(
    function (sample) {
        return sample.set('sample_type', 'training');
    }
);

validationPoints = validationPoints.map(
    function (sample) {
        return sample.set('sample_type', 'validation');
    }
);

// merge training and validation points
var samplesPoints = trainingPoints.merge(validationPoints);

// visualize points using mapbiomas color palette
var samplesPointsVis = samplesPoints.map(
    function (feature) {
        return feature.set('style', {
            'color': ee.List(mapbiomasPalette).get(feature.get('class')),
            'width': 1,
        });
    }
);

var terrain = ee.Image("JAXA/ALOS/AW3D30_V1_1").select("AVE");
print(terrain)
var slope = ee.Terrain.slope(terrain);
var aspect = ee.Terrain.aspect(terrain);
var alt = terrain;

// Add mosaic for each year
years.forEach(
    function (year) {
        var mosaicYear = mosaics
            .filter(ee.Filter.eq('year', year))
            .filter(ee.Filter.bounds(region))
            .mosaic()
            .addBands(slope).addBands(aspect).addBands(alt);

        mosaicYear = mosaicYear//.select(featureSpace);

        Map.addLayer(mosaicYear, visMos, year.toString() + ' region ' + celdaId.toString(), false);

        // Collect the spectral information to get the trained samples
        var trainedSamples = mosaicYear.reduceRegions({
            'collection': samplesPoints,
            'reducer': ee.Reducer.first(),
            'scale': 30,
        });

        trainedSamples = trainedSamples.filter(ee.Filter.notNull(['green_median_texture']));

        // Export points to asset
        var pointsName = 'samples-points-celdaId-' + celdaId.toString() + '-' + year.toString() + '-v' + versionOutput;

        Export.table.toAsset({
            "collection": trainedSamples,
            "description": pointsName,
            "assetId": assetSamples + '/' + pointsName
        });

    }
);

Map.addLayer(CH.clip(regions.filter(ee.Filter.eq('Id', regionId))), pvCH, 'Altura de canopeo', false)
Map.addLayer(Glaciares.style({color: '#93dfe6', fillColor: '#93dfe6'}), null, 'Inventario Nacional de Glaciares', false)
Map.addLayer(regions.filter(ee.Filter.eq('Id', regionId)).style({color:'orange',fillColor:'FF000000'}), {}, 'Zona ' + regionId.toString(), true);
Map.addLayer(selectedRegion.style({color:'black',fillColor:'FF000000'}), {}, 'region ' + celdaId.toString(), true);

Map.addLayer(samplesPointsVis.style({ 'styleProperty': 'style' }), {}, 'samples - points', false);
Map.setOptions('satellite')
Map.centerObject(selectedRegion)
// Export polygons to asset
var polygonsName = 'samples-polygons-celdaId-' + celdaId.toString() + '-v' + versionOutput;

Export.table.toAsset({
    "collection": samplesPolygons,
    "description": polygonsName,
    "assetId": assetSamples + '/' + polygonsName
});


///////////////////////////////////////////////////////////////////////////////////////////

var utils = require("users/bagnato/PAT:utils.js")
var ts_tools = require("users/bagnato/PAT:time_series.js")

var panel = null;
var chk_refresh_plot_flag = null;
var get_panel_chart_ts = function(){
  
  Map.onClick(function(point){
    var punto = ee.Geometry.Point([point["lon"], point["lat"]]);
    
    if(chk_refresh_plot_flag.getValue()){
      panel.remove(panel.widgets().get(1))
      panel.insert(1,ts_tools.get_time_serie_plot(punto));
      
    }
    
  });
  
  chk_refresh_plot_flag = ui.Checkbox("Mostrar Firma Fenologica NDVI")
  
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