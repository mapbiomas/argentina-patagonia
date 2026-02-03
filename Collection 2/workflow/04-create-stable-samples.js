/**
 * 
 */
var assetRegions = 'projects/mapbiomas-argentina/assets/ANCILLARY_DATA/VECTOR/PAT/Zonificacion-PAT';

var outputFolder = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/SAMPLES/RANDOM_STABLE/PAT';

var regionId = 1;

var version = {
    'stable_map': '1',
    'output_samples': '1'
};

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

var nSamplesPerClass = [
    { 'class_id': 3, 'n_samples': 408 },
    { 'class_id': 9, 'n_samples': 201 },//1000
    { 'class_id': 11, 'n_samples': 352 },
    { 'class_id': 12, 'n_samples': 1250 },//200
    { 'class_id': 21, 'n_samples': 1016 }, //1000
    //{ 'class_id': 22, 'n_samples': 306 },//1000
	{ 'class_id': 25, 'n_samples': 365 }, //2000
    { 'class_id': 33, 'n_samples': 624 }, //2000
	{ 'class_id': 6, 'n_samples': 225 }, //2000

    //{ 'class_id': 34, 'n_samples': 0 },//500
    { 'class_id': 63, 'n_samples': 2000 },//2000
    { 'class_id': 66, 'n_samples': 1159 }, //2000

    //{ 'class_id': 67, 'n_samples': 1282 }//1000
];




var assetStable = 'projects/mapbiomas-argentina/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/STABLEMAP/PAT/PAT-STABLE-REGION-'
    + regionId.toString()
    + '-v' +
    version.stable_map;

var assetMosaics = 'projects/nexgenmap/MapBiomas2/LANDSAT/ARGENTINA/mosaics-1';

// var assetGedi = 'users/potapovpeter/GEDI_V27/GEDI_SAM_v27';

var regions = ee.FeatureCollection(assetRegions);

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

var classValues = nSamplesPerClass.map(
    function (item) {
        return item.class_id;
    }
);

var classPoints = nSamplesPerClass.map(
    function (item) {
        return item.n_samples;
    }
);

var palettes = require('users/mapbiomas/modules:Palettes.js');

var vis = {
    'min': 0,
    'max': 75,
    'palette': ['ffffff','32a65e','32a65e','1f8d49','7dc975','04381d','026975','000000','000000','7a5900','ad975a','519799','d6bc74','d89f5c','ffffb2','edde8e','000000','000000','f5b3c8','c27ba0','db7093','ffefc3','db4d4f','ffa07a','d4271e','db4d4f','0000ff','ffffff','000000','ffaa5f','9c0027','091077','fc8114','2532e4','93dfe6','9065d0','d082de','000000','000000','f5b3c8','c71585','f54ca9','000000','000000','000000','000000','d68fe2','9932cc','e6ccff','02d659','ad5100','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','000000','ff69b4','ebf8b5','000000','000000','a89358','f79c02','000000','000000','000000','000000','000000','000000','000000','1a88bf']
};

var mosaics = ee.ImageCollection(assetMosaics);

var stable = ee.Image(assetStable).rename('reference');

Map.addLayer(stable, vis, 'Stable', true);

//// ACA BORRE TODO LO DE GEDI PARA QUE NO JODA

/////////////////////////////////////////////////// VARUABLES TOPOGRAFICAS DE IVAN /////////////////////////////////////////////777777

// Map.addLayer(stableGedi, vis, 'Stable + GEDI', true);
Map.addLayer(regions, {}, 'regions');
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

//
var stableSamples = stable.stratifiedSample({
    'numPoints': 0,
    'classBand': 'reference',
    'region': regions.filter(ee.Filter.eq('Id', regionId)).geometry(),
    'classValues': classValues,
    'classPoints': classPoints,
    'scale': 30,
    'seed': 1,
    'geometries': true
});

// print(obj[0], stableSamples.aggregate_histogram('reference'));

years.forEach(
    function (year) {

        var mosaicYear = mosaics
            .filter(ee.Filter.eq('year', year))
            .filter(ee.Filter.bounds(regions))
            .mosaic()
            .addBands(topo_extra)

       // mosaicYear = mosaicYear.select(featureSpace);

        // Collect the spectral information to get the trained samples
        var trainedSamples = stable
            .rename('class')
            .addBands(mosaicYear)
            .reduceRegions({
                'collection': stableSamples,
                'reducer': ee.Reducer.first(),
                'scale': 30,
            });

        trainedSamples = trainedSamples.filter(ee.Filter.notNull(['green_median_texture']));

        var outputName = 'samples-stable-' + year.toString() + '-' + regionId.toString() + '-v' + version.output_samples;

        Export.table.toAsset(
            {
                'collection': trainedSamples,
                'description': outputName,
                'assetId': outputFolder + '/' + outputName
            }
        );
    }
);