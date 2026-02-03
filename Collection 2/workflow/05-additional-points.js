//05-additional-points

//Mosaico           
var assetMosaics = 'projects/nexgenmap/MapBiomas2/LANDSAT/ARGENTINA/mosaics-1';
//Regiones para dividir el territorio
var assetRegions = "projects/mapbiomas-argentina/assets/ANCILLARY_DATA/VECTOR/PAT/Zonificacion-PAT"
// 'users/bagnato/MBP/Zonificacion/Zonificacion-UV_AtrF_Smpl'; 
//Muestras estables 
var assetStableSamples = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/SAMPLES/RANDOM_STABLE/PAT';
// Muestras complementarias
var assetAdditionalSamples = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/SAMPLES/ADDITIONAL/PAT'
// Directorio para guardar las muestras adicionales
var assetSamples = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/SAMPLES/COMPLEMENT/PAT/';
// Directorio para guardar la clasificación 
var assetClass = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT';
// define a region id
var regionId = 1; 



// cuando exportamos la primera clasif con muestras estables, el output es 1
// cuando incorporamos muestras complementarias, el output arranca desde 2 y 
// vamos a poner de fondo el asset de la clasificación previa (complement_classification... v1)
var version = {         
    'classification': '1',
    'stable_map': '1',
    'stable_samples': '1',
    'output': '3', // cambiar por 2 para incluir muestras complementarias
};

// descomentar para la toma de muestras complementaria
// chequear que funcione el map add layer sin tenre que poner todos los años 
var assetStable1 = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/'
    + 'PAT-REGION-'
    + regionId.toString() + '-v'
    + version.stable_map;

var nTrainingPoints = 2000;   // Number of points to training
var nValidationPoints = 500;   // Number of points to validate

// number of complementary points
var complementary = [
    [3, 1000], // 
    [6, 1000], // 
    [9, 1000], //
    [66, 1000], //
    [11, 1000], // 
    [12, 1000], // 
    [63, 1000], // 
    [21, 1000], // 
    [25, 1000], // 
    [27, 1000], // 
    [29, 1000], //
    [33, 1000], // 
    [34, 1000], // 
    [75, 1000], // 
];

// Landsat images that will be added to Layers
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

// random forest parameters
var rfParams = {
    'numberOfTrees': 100, //100
    'variablesPerSplit': 4,
    'minLeafPopulation': 25,
    'seed': 1
};

//
var featureSpace = ["blue_median",
"blue_median_wet",
"blue_median_dry",
"blue_stdDev",
"green_median",
"green_median_dry",
"green_median_wet",
"green_median_texture",
"green_stdDev",
"red_median",
"red_median_dry",
"red_median_wet",
"red_stdDev",
"nir_median",
"nir_median_dry",
"nir_median_wet",
"nir_stdDev",
"swir1_median",
"swir1_median_dry",
"swir1_median_wet",
"swir1_stdDev",
"swir2_median",
"swir2_median_wet",
"swir2_median_dry",
"swir2_stdDev",
"ndvi_median_dry",
"ndvi_median_wet",
"ndvi_median",
"ndvi_amp",
"ndwi_median",
"ndwi_median_dry",
"ndwi_median_wet",
"ndwi_amp",
"evi2_median",
"evi2_median_dry",
"evi2_median_wet",
"evi2_amp",
"savi_median_dry",
"savi_median_wet",
"savi_median",
"pri_median_dry",
"pri_median",
"pri_median_wet",
"gcvi_median",
"gcvi_median_dry",
"gcvi_median_wet",
"gcvi_stdDev",
"cai_median",
"cai_median_dry",
"cai_stdDev",
"gv_median",
"gv_median_dry",
"gv_median_wet",
"gv_amp",
"gvs_median",
"gvs_median_dry",
"gvs_median_wet",
"gvs_amp",
"npv_median",
"npv_median_dry",
"npv_median_wet",
"npv_amp",
"soil_median",
"soil_median_dry",
"soil_median_wet",
"soil_amp",
"cloud_median",
"cloud_max",
"cloud_min",
"cloud_amp",
"shade_median",
"shade_max",
"shade_min",
"shade_amp",
"ndfi_median",
"ndfi_median_dry",
"ndfi_median_wet",
"ndfi_amp",
"sefi_median",
"sefi_stdDev",
"sefi_median_dry",
"wefi_median",
"wefi_median_wet",
"wefi_amp",
"wefi_stdDev",
];
//
var palettes = require('users/mapbiomas/modules:Palettes.js');

var mosaics = ee.ImageCollection(assetMosaics);
var regions = ee.FeatureCollection(assetRegions);

var selectedRegion = regions.filter(ee.Filter.eq('Id', regionId));

var region = typeof (userRegion) !== 'undefined' ? userRegion : selectedRegion;

var mapbiomasPalette = ee.List(['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a5900','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','ffffff','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','ebf8b5','000000','000000','a89358','f79c02','000000','000000','000000','000000','000000','000000','000000','1a88bf']) //palettes.get('classification8');
// print(mapbiomasPalette, "mapbiomasPalette")

//
var visClass = {
    'min': 0,
    'max': 75,
    'palette': ['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a5900','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','ffffff','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','ebf8b5','000000','000000','a89358','f79c02','000000','000000','000000','000000','000000','000000','000000','1a88bf']
}

// print(visClass.palette, "visClassPalette")
/** var visMos = {
    'bands': [
        'swir1_median',
        'nir_median',
        'red_median'
    ],
    'min':0,
    'max':5000,
    'gamma': 0.85
};
*/

//------------------------------------------------------------------
// Modificación para ver los mosaicos con infrarojo cercano y medio (Fenando)
//------------------------------------------------------------------
// print(visClass.palette, "visClassPalette")
var visMos = {
    'bands': [
        'nir_median',
        'swir1_median',
        'swir2_median',
    ],
    'min':0,
    'max':5000,
    'gamma': 0.85
};


//------------------------------------------------------------------
// User defined functions
//------------------------------------------------------------------
/*
 * Create a function to collect random point inside the polygons
 * @param {*} polygons 
 * @param {*} nPoints 
 * @returns 
 */
var generateAditionalPoints = function (polygons, classValues, classPoints) {

    // convert polygons to raster
    var polygonsRaster = ee.Image().paint({
        featureCollection: polygons,
        color: 'class'
    }).rename('class');

    // Generate N random points inside the polygons
    var points = polygonsRaster.stratifiedSample({
        'numPoints': 1,
        'classBand': 'class',
        'classValues': classValues,
        'classPoints': classPoints,
        'region': polygons,
        'scale': 30,
        'seed': 1,
        'dropNulls': true,
        'geometries': true,
    });

    return points;
};

/**
 * Create a function to collect random point inside the polygons
 * @param {*} polygons 
 * @param {*} nPoints 
 * @returns 
 */
var stratifiedPoints = function (image, nPoints, region) {

    image = image.rename('class');

    // Generate N random points inside the polygons
    var points = image.stratifiedSample({
        'numPoints': nPoints,
        'classBand': 'class',
        'region': region,
        'scale': 30,
        'seed': 1,
        'dropNulls': true,
        'geometries': true
    });

    return points;
};
/**
 * 
 * @param {*} collection 
 * @param {*} seed 
 */
var shuffle = function (collection, seed) {

    // Adds a column of deterministic pseudorandom numbers to a collection.
    // The range 0 (inclusive) to 1000000000 (exclusive).
    collection = collection.randomColumn('random', seed || 1)
        .sort('random', true)
        .map(
            function (feature) {
                var rescaled = ee.Number(feature.get('random'))
                    .multiply(1000000000)
                    .round();
                return feature.set('new_id', rescaled);
            }
        );

    // list of random ids
    var randomIdList = ee.List(
        collection.reduceColumns(ee.Reducer.toList(), ['new_id'])
            .get('list'));

    // list of sequential ids
    var sequentialIdList = ee.List.sequence(1, collection.size());

    // set new ids
    var shuffled = collection.remap(randomIdList, sequentialIdList, 'new_id');

    return shuffled;
};

// Add mosaic for each year
years.forEach(
    function (year) {
        var mosaicYear = mosaics
            .filter(ee.Filter.eq('year', year))
            .filter(ee.Filter.bounds(region))
            .mosaic();

        Map.addLayer(mosaicYear, visMos, 'Mosaic-'+year + '-' + regionId, false);
    }
);

var samplesList = [
    typeof (c03) !== 'undefined' ? c03 : ee.FeatureCollection([]), // 1.1 Bosque Nativo Primario
    typeof (c66) !== 'undefined' ? c66 : ee.FeatureCollection([]), // 1.2 Arbustal
    typeof (c06) !== 'undefined' ? c06 : ee.FeatureCollection([]), // 1.3 Leñosas Inundables 
    typeof (c12) !== 'undefined' ? c12 : ee.FeatureCollection([]), // 2.1 Pastizales
    typeof (c11) !== 'undefined' ? c11 : ee.FeatureCollection([]), // 2.2 Vegas/Mallines
    typeof (c75) !== 'undefined' ? c75 : ee.FeatureCollection([]), // 2.3 Turberas 
    typeof (c63) !== 'undefined' ? c63 : ee.FeatureCollection([]), // 2.3 Estepa
    typeof (c21) !== 'undefined' ? c21 : ee.FeatureCollection([]), // 3.1 Mosaico de Agricultura y Pastura
    typeof (c09) !== 'undefined' ? c09 : ee.FeatureCollection([]), // 3.2 Bosque Plantado/Silvicultura
    typeof (c29) !== 'undefined' ? c29 : ee.FeatureCollection([]), // 4.1 Roca Alto Andina
    typeof (c25) !== 'undefined' ? c25 : ee.FeatureCollection([]), // 4.2 Desiertos y Eriales
    typeof (c33) !== 'undefined' ? c33 : ee.FeatureCollection([]), // 5.1 Rios, Lagos y Oceanos
    typeof (c34) !== 'undefined' ? c34 : ee.FeatureCollection([]), // 5.2 Nieve y Hielo
    typeof (c27) !== 'undefined' ? c27 : ee.FeatureCollection([]), // 6. No observado (Sombras)

];

print(samplesList);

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

var classValues = complementary.map(
    function (array) {
        return array[0];
    }
);

var classPoints = complementary.map(
    function (array) {
        return array[1];
    }
);

// generate training points
var aditionalTrainingPoints = generateAditionalPoints(samplesPolygons, classValues, classPoints);

// generate validation points
var aditionalValidationPoints = generateAditionalPoints(samplesPolygons, classValues, classPoints);

print('complementary trainingPoints', aditionalTrainingPoints.aggregate_histogram('class'));
print('complementary validationPoints', aditionalValidationPoints.aggregate_histogram('class'));

// set sample type
aditionalTrainingPoints = aditionalTrainingPoints.map(
    function (sample) {
        return sample.set('sample_type', 'training');
    }
);

aditionalValidationPoints = aditionalValidationPoints.map(
    function (sample) {
        return sample.set('sample_type', 'validation');
    }
);

// merge training and validation points
var aditionalSamplesPoints = aditionalTrainingPoints.merge(aditionalValidationPoints);

// visualize points using mapbiomas color palette
var samplesPointsVis = aditionalSamplesPoints.map(
    function (feature) {
        return feature.set('style', {
            'color': ee.List(mapbiomasPalette).get(feature.get('class')),
            'width': 1,
        });
    }
);

//
// Compute a few topographic variables to add in the feature space -----
// VARIABLES IVAN
var elevation = ee.Image("JAXA/ALOS/AW3D30_V1_1").select("AVE").rename('altitude'),
    slope = ee.Terrain.slope(elevation),
    aspect = ee.Terrain.aspect(elevation),
    aspect_rad = aspect.multiply(Math.PI/180).rename('aspect_rad'), // turn into radians
    aspect_folded = ee.Image.constant(Math.PI)
                      .subtract(aspect_rad.subtract(Math.PI).abs()).rename('aspect_folded'),
    slope_rad = slope.multiply(Math.PI/180).rename('slope_rad'),
    latitude_rad = ee.Image.pixelLonLat().select('latitude').abs()
                     .multiply(Math.PI/180).rename('latitude_rad');

var topo =  elevation.addBands(slope).addBands(aspect).addBands(aspect_rad)
.addBands(aspect_folded).addBands(slope_rad).addBands(latitude_rad)

// Heat Load Index (HLI; McCune & Dylan 2002, using eq. 3)
// Note that the equation is made for Northern hemisphere, 
// so the sign of cos(aspect_folded) must be changed
var log_HLI = ee.Image.constant(0.339).add(
        latitude_rad.cos().multiply(slope_rad.cos()).multiply(0.808)
      ).add(
        latitude_rad.sin().multiply(slope_rad.sin()).multiply(-0.196)
      ).add(
        aspect_folded.cos().multiply(slope_rad.sin()).multiply(0.482) 
        // changed the sign for the last coefficient with respect to the 
        // northern formulation
      ),
    HLI = log_HLI.exp().rename("HLI");

// Northing and Eastin, weighted by slope (flat areas approach zero)

var northing_raw = aspect_rad.cos(),
    easting_raw = aspect_rad.sin();

var slope_weight = slope.expression(
  '1 / (1 + exp(-(-5 + 0.35 * s)))',
  {
    's': slope
  }
); // This function approaches zero at low slope, and 1 at high values (>= 30 °)
    
var northing = northing_raw.multiply(slope_weight).rename("northing"),
    easting = easting_raw.multiply(slope_weight).rename("easting");

// merge topographic variables in a single image
var topo_extra = HLI.addBands(northing).addBands(easting).addBands(topo);
//print('Topo extra', topo_extra)


var classifiedList = [];

years.forEach(
    function (year) {

        // read stable samples generated by step 4
        
        var stableSamples = assetStableSamples + '/samples-stable-' + year.toString() + '-' + regionId.toString() + '-v' + version.stable_samples;

        var stableSamplesPoints = ee.FeatureCollection(stableSamples);

        // print('stablePoints', stableSamplesPoints.aggregate_histogram('class'));

        // visualize points using mapbiomas color palette
        var stableSamplesPointsVis = stableSamplesPoints.map(
            function (feature) {
                return feature.set('style', {
                  // ACA cambiar mapbiomasPalette por visClass que tiene la 67??
                  // chequear si es igual a classification8 en las paletas de mb
                    'color': ee.List(visClass.palette).get(feature.getNumber('class')),
                    'width': 1,
                });
            }
        );

        var mosaicYear = mosaics
            .filter(ee.Filter.eq('year', year))
            .filter(ee.Filter.bounds(selectedRegion))
            .select(featureSpace)
            .mosaic()
            .addBands(topo_extra)

        //mosaicYear = mosaicYear.select(featureSpace);

        // Collect the spectral information to get the trained samples
        var additionalTrainedSamples = mosaicYear.reduceRegions({
            'collection': aditionalTrainingPoints,
            'reducer': ee.Reducer.first(),
            'scale': 30,
        });

        additionalTrainedSamples = additionalTrainedSamples.filter(ee.Filter.notNull(['green_median_texture']));
        
       /// ATENCION COMENTADO EL .MERGE PARA QUE NO CONSIDERE LAS MUESTRAS COMPLEMENTARIAS EN EL PRIMER BUCLE DE CLASIFICACION
        /// HAY QUE DESCOMETNARLO PARA V2 EN ADEALNTE PARA QUE APLIQUEN LAS COMPLEMENTARIAS
        
        var samplesFinal = stableSamplesPoints.merge(additionalTrainedSamples);
        // chequear con el script 04 de cada zona que haya tantas muestras estables por clase 
        // como corresponda segun su representatividad en la region
        // print('samplesFinal'+year, samplesFinal.aggregate_histogram('class'));

        var classifier = ee.Classifier.smileRandomForest(rfParams)
            .train(samplesFinal, 'class', featureSpace);
        
        var classified = ee.Algorithms.If(
            samplesFinal.size().gt(0),
            mosaicYear.classify(classifier),
            ee.Image(0)
        );

        classified = ee.Image(classified).rename('classification_' + year.toString());

        classifiedList.push(classified);
        
        Map.addLayer(ee.Image(assetStable1).select('classification_'+year.toString()).clip(selectedRegion), visClass, year.toString() + '-' + regionId.toString() + '-class [stable]', false);
        Map.addLayer(classified.clip(selectedRegion), visClass, year.toString() + '-' + regionId.toString() + '-class [NEW]', false);
        Map.addLayer(stableSamplesPointsVis.style({ 'styleProperty': 'style' }), {}, year.toString() + '-' + regionId.toString() + '-stable sample points', false);

        // // COMENTADO HASTA TERMINAR LA TOMA DE MUESTRAS COMPLEMENTARIAS
        // Exportar muestras complementarias
        // var pointsName = 'samples-stable-additional-' + year.toString() + '-' + regionId.toString() + '-v' + version.output;
        // Export.table.toAsset({
        //     "collection": samplesFinal,
        //     "description": 'additional' + pointsName,
        //     "assetId": assetAdditionalSamples +'/'+ pointsName
        // });
    }
);

//
// Map.addLayer(classification.select('classification_' + year), visClass, 'classification ' + year, true);

//Map.centerObject(selectedRegion);
var Zona = ee.FeatureCollection('projects/mapbiomas-argentina/assets/ANCILLARY_DATA/VECTOR/PAT/Zonificacion-PAT').filter(ee.Filter.eq('Id',regionId))
var ClasFi = ee.Image('projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FINAL_CLASSIFICATION/PAT/PAT-INTEGRACION-FINAL-v2')
var visClass2 = {
  'bands': 'classification_2024',
    'min': 0,
    'max': 75,
    'palette': ['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a5900','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','ffffff','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','ebf8b5','000000','000000','a89358','f79c02','000000','000000','000000','000000','000000','000000','000000','1a88bf']
}


Map.addLayer(ClasFi, visClass2, 'Clasificación Final')
Map.addLayer(Zona.style({fillColor:"ff000000", color:"black"}), {}, 'region ' + regionId.toString(), true);
Map.addLayer(samplesPointsVis.style({ 'styleProperty': 'style' }), {}, 'muestras complementarias', false);

// // COMENTADO HASTA TERMINAR LA TOMA DE MUESTRAS COMPLEMENTARIAS
// Export polygons to asset
var polygonsName = 'samples-stable-additional-polygons-' + regionId.toString() + '-v' + version.output;

Export.table.toAsset({
    "collection": samplesPolygons,
    "description": polygonsName,
    "assetId": assetSamples + polygonsName
});

var classifiedStack = ee.Image(classifiedList);

classifiedStack = classifiedStack
    .set('collection_id', 1.0)
    .set('region_id', regionId)
    .set('version', version.classification)
    .set('territory', 'PAT');
// COMENTADO HASTA TERMINAR LA TOMA DE MUESTRAS COMPLEMENTARIAS
Export.image.toAsset({
    "image": classifiedStack,
    "description": 'PAT-REGION-' + regionId + '-v' + version.output,
    "assetId": assetClass + '/PAT-REGION-' + regionId + '-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": region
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
      panel.remove(panel.widgets().get(1))
      panel.remove(panel.widgets().get(1))
      
      panel.insert(1,ts_tools.get_time_serie_plot(punto))
      
      var serieClases = ui.Chart.image.regions({
        image: ee.Image(assetStable1),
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
      
      var serieClases2 = ui.Chart.image.regions({
        image: ee.Image(classifiedStack),
        regions: punto,
        reducer: ee.Reducer.first(),
        scale: 30,
        xLabels : years
      }).setOptions(
        { colors: ['darkgray'],
        title: 'Clasif. con muestras ESTABLES y COMPLEMENTARIAS',
        })
        .setChartType('ColumnChart');
      
      panel.insert(3, serieClases2)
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
