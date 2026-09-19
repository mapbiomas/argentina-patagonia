// ============================================================
// Patagonia Collection 3 | Script 04b — Stable-Samples Classification
// ============================================================
//
// DESCRIPTION:
//   For each zone and each year, trains a Random Forest on that
//   (zone, year)'s stable-class sample points (script 04a output) and
//   classifies the year's Landsat mosaic. This produces a preliminary,
//   "stable-samples-only" classification stack per zone, later refined
//   with the additional/complementary points added in script 05.
//
// METHODOLOGY:
//   1. Compute the static topographic bands once (same as script 04a).
//   2. For each zone, for each year:
//      a. Load that (zone, year)'s stable sample points.
//      b. Build the year's predictor mosaic (spectral feature space +
//         topographic bands).
//      c. Train `ee.Classifier.smileRandomForest` on the sample points and
//         classify the mosaic.
//   3. Stack all years into one multi-band image per zone and export it.
//
// INPUT:
//   - Per (zone, year) stable sample points (script 04a output).
//   - Zones FeatureCollection (13 Patagonia zones).
//   - Annual Landsat mosaics for Argentina.
//   - ALOS World 3D-30m terrain model (public, `JAXA/ALOS/AW3D30_V1_1`).
//
// OUTPUT:
//   - Per-zone multi-year classification image, one
//     `classification_<year>` band per year. Exported as
//     `PAT-REGION-<currentId>-v<version>`.
//
// PREVIOUS STEP: 04a-create-stable-samples.js (produces the per-year
//                sample points used as training input here)
// NEXT STEP:     05-additional-points.js (adds manually placed
//                complementary points per zone and re-classifies)
//
// AUTHORS: MapBiomas Argentina — Patagonia team
// ============================================================


// ============================================================
// SECTION 1 — CONFIGURATION PARAMETERS
// ============================================================
var version = {
    'classification': '1',
    'stable_map': '3',
    'stable_samples': '3',
    'output': '3',
};

var rfParams = {
    'numberOfTrees': 100,
    'variablesPerSplit': 4,
    'minLeafPopulation': 25,
    'seed': 1
};

// Years to classify. 1986 plus every year 1998–2025.
var years = [
    1986, 1998, 1999, 2000,
    2001, 2002, 2003, 2004, 2005,
    2006, 2007, 2008, 2009, 2010,
    2011, 2012, 2013, 2014, 2015,
    2016, 2017, 2018, 2019, 2020,
     2021, 2022, 2023, 2024, 2025
];

var featureSpace = [
    "blue_median", "blue_median_wet", "blue_median_dry", "blue_stdDev",
    "green_median", "green_median_dry", "green_median_wet", "green_median_texture", "green_stdDev",
    "red_median", "red_median_dry", "red_median_wet", "red_stdDev",
    "nir_median", "nir_median_dry", "nir_median_wet", "nir_stdDev",
    "swir1_median", "swir1_median_dry", "swir1_median_wet", "swir1_stdDev",
    "swir2_median", "swir2_median_wet", "swir2_median_dry", "swir2_stdDev",
    "ndvi_median_dry", "ndvi_median_wet", "ndvi_median", "ndvi_amp",
    "ndwi_median", "ndwi_median_dry", "ndwi_median_wet", "ndwi_amp",
    "evi2_median", "evi2_median_dry", "evi2_median_wet", "evi2_amp",
    "savi_median_dry", "savi_median_wet", "savi_median",
    "pri_median_dry", "pri_median", "pri_median_wet",
    "gcvi_median", "gcvi_median_dry", "gcvi_median_wet", "gcvi_stdDev",
    "cai_median", "cai_median_dry", "cai_stdDev",
    "gv_median", "gv_median_dry", "gv_median_wet", "gv_amp",
    "gvs_median", "gvs_median_dry", "gvs_median_wet", "gvs_amp",
    "npv_median", "npv_median_dry", "npv_median_wet", "npv_amp",
    "soil_median", "soil_median_dry", "soil_median_wet", "soil_amp",
    "cloud_median", "cloud_max", "cloud_min", "cloud_amp",
    "shade_median", "shade_max", "shade_min", "shade_amp",
    "ndfi_median", "ndfi_median_dry", "ndfi_median_wet", "ndfi_amp",
    "sefi_median", "sefi_stdDev", "sefi_median_dry",
    "wefi_median", "wefi_median_wet", "wefi_amp", "wefi_stdDev",
];


// ============================================================
// SECTION 3 — INPUT DATA
// ============================================================
// 🔁 REPLACE: Annual Landsat mosaics for Argentina.
var assetMosaics = 'projects/YOUR-PROJECT/LANDSAT/ARGENTINA/mosaics-1';
// 🔁 REPLACE: Zones FeatureCollection (13 Patagonia zones).
var assetRegions = "projects/YOUR-PROJECT/assets/ANCILLARY_DATA/VECTOR/PAT/Zonificacion-PAT";
// 🔁 REPLACE: Per (zone, year) stable sample points (script 04a output).
var assetStableSamples = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/SAMPLES/RANDOM_STABLE/PAT';
// 🔁 REPLACE: Update to your own GEE asset folder for the classification
// outputs.
var assetClass = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/PRECLASSIFICATION/PAT';

var mosaics = ee.ImageCollection(assetMosaics);
var regions = ee.FeatureCollection(assetRegions);


// ============================================================
// SECTION 4 — TOPOGRAPHIC BANDS (computed once)
// ============================================================
var elevation = ee.Image("JAXA/ALOS/AW3D30_V1_1").select("AVE").rename('altitude'),
    slope = ee.Terrain.slope(elevation),
    aspect = ee.Terrain.aspect(elevation),
    aspect_rad = aspect.multiply(Math.PI/180).rename('aspect_rad'),
    aspect_folded = ee.Image.constant(Math.PI).subtract(aspect_rad.subtract(Math.PI).abs()).rename('aspect_folded'),
    slope_rad = slope.multiply(Math.PI/180).rename('slope_rad'),
    latitude_rad = ee.Image.pixelLonLat().select('latitude').abs().multiply(Math.PI/180).rename('latitude_rad');

var topo =  elevation.addBands(slope).addBands(aspect).addBands(aspect_rad)
    .addBands(aspect_folded).addBands(slope_rad).addBands(latitude_rad);

var log_HLI = ee.Image.constant(0.339).add(
        latitude_rad.cos().multiply(slope_rad.cos()).multiply(0.808)
      ).add(
        latitude_rad.sin().multiply(slope_rad.sin()).multiply(-0.196)
      ).add(
        aspect_folded.cos().multiply(slope_rad.sin()).multiply(0.482)
      );

var HLI = log_HLI.exp().rename("HLI");

var northing_raw = aspect_rad.cos(),
    easting_raw = aspect_rad.sin();

var slope_weight = slope.expression('1 / (1 + exp(-(-5 + 0.35 * s)))',{'s': slope});

var northing = northing_raw.multiply(slope_weight).rename("northing"),
    easting = easting_raw.multiply(slope_weight).rename("easting");

var topo_extra = HLI.addBands(northing).addBands(easting).addBands(topo);


// ============================================================
// SECTION 5 — PER-ZONE, PER-YEAR TRAIN + CLASSIFY
// ============================================================
var zoneIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

zoneIds.forEach(function(currentId) {

    var selectedRegion = regions.filter(ee.Filter.eq('Id', currentId));

    var classifiedList = [];

    years.forEach(function (year) {

        // Construir path de muestras estables
        var stableSamples = assetStableSamples + '/samples-stable-' + year.toString() + '-' + currentId.toString() + '-v' + version.stable_samples;
        var stableSamplesPoints = ee.FeatureCollection(stableSamples);

        var mosaicYear = mosaics
            .filter(ee.Filter.eq('year', year))
            .filter(ee.Filter.bounds(selectedRegion))
            .select(featureSpace)
            .mosaic()
            .addBands(topo_extra);

        var samplesFinal = stableSamplesPoints;

        var classifier = ee.Classifier.smileRandomForest(rfParams)
            .train(samplesFinal, 'class', featureSpace);

        var classified = ee.Algorithms.If(
            samplesFinal.size().gt(0),
            mosaicYear.classify(classifier),
            ee.Image(0)
        );

        classified = ee.Image(classified).rename('classification_' + year.toString());
        classifiedList.push(classified);
    });

    // --- EXPORTACIÓN (se ejecuta para todas las zonas) ---
    var classifiedStack = ee.Image.cat(classifiedList);

    classifiedStack = classifiedStack
        .set('collection_id', 1.0)
        .set('region_id', currentId)
        .set('version', version.classification)
        .set('territory', 'PAT');

    Export.image.toAsset({
        "image": classifiedStack,
        "description": 'PAT-REGION-' + currentId + '-v' + version.output,
        // 🔁 REPLACE: Update to your own GEE asset folder (see
        // `assetClass` above).
        "assetId": assetClass + '/PAT-REGION-' + currentId + '-v' + version.output,
        "scale": 30,
        "pyramidingPolicy": {'.default': 'mode'},
        "maxPixels": 1e13,
        "region": selectedRegion.geometry()
    });

});
