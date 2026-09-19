// ============================================================
// Patagonia Collection 3 | Script 05b — Additional Points (Multi-Probability variant)
// ============================================================
//
// DESCRIPTION:
//   Variant of script 05 that, instead of exporting a single hard
//   classification per year, exports the top-3 most probable classes per
//   pixel (with their probabilities) from a Random Forest trained in
//   MULTIPROBABILITY mode. Uses the same stable + complementary training
//   samples as script 05. Intended to run AFTER script 05 for the same
//   zone (it reuses the complementary points/polygons already exported by
//   05, and does not re-export them).
//
// METHODOLOGY:
//   Same as script 05 (SECTIONS 1–5): build the complementary training
//   points from digitized polygons, then for each year:
//   1. Train a standard classifier (hard classification, kept for
//      reference) and a second classifier in `MULTIPROBABILITY` output
//      mode on the same merged sample set.
//   2. Classify the year's mosaic with the probability classifier, which
//      returns one probability per distinct training class, ordered by
//      ascending class value.
//   3. Reconstruct the (probability, class id) pairing, sort by
//      probability descending, and keep the top 3 as a single (3,2) array
//      band per pixel: `classMultiProb_<year>`.
//   4. Stack all years' probability arrays and export.
//
// INPUT:
//   Same as script 05 — manually digitized per-class correction polygons,
//   per (zone, year) stable sample points (script 04a output), zones
//   FeatureCollection, annual Landsat mosaics, ALOS terrain model.
//
// OUTPUT:
//   - Multi-year array-band image for the zone, one
//     `classMultiProb_<year>` band per year (each pixel holds a (3,2)
//     array: top-3 [probability, class id] pairs). Exported as
//     `PAT-ClassCompMultiProb-REGION-<regionId>-v<version.output>`.
//     Uses pyramiding policy 'sample' (required for array bands).
//
// USAGE NOTE: this script processes ONE zone per run, like script 05. Run
// script 05 for the zone FIRST (it exports the complementary points and
// polygons this script assumes already exist) — this variant does not
// re-export them.
//
// PREVIOUS STEP: 05-additional-points.js (produces the complementary
//                points/polygons re-used here; run first, per zone)
// NEXT STEP:     none — this is an alternative, informational output
//                (top-N class probabilities), not consumed by the
//                downstream gap-fill/filter steps
//
// AUTHORS: MapBiomas Argentina — Patagonia team
// ============================================================


// ============================================================
// SECTION 1 — CONFIGURATION PARAMETERS
// ============================================================
var regionId = 6; // Identificador de zona (1 a 13) — un script por zona.

var version = {
    'classification': '1',
    'stable_map': '3',
    'stable_samples': '3',
    'output': '2',
};

// Number of complementary points to draw per class (class_id, n_points).
// A class only receives points where a matching digitized polygon exists
// (see SECTION 2) — classes listed here without a polygon yield 0 points.
var complementary = [
    [3, 1000],  // Bosque Nativo Primario
    [6, 1000],  // Leñosas Inundables
    [9, 1000],  // Bosque Plantado/Silvicultura
    [66, 1000], // Arbustal
    [11, 1000], // Vegas/Mallines
    [12, 1000], // Pastizales
    [63, 1000], // Estepa
    [21, 1000], // Mosaico de Agricultura y Pastura
    [25, 1000], // Desiertos y Eriales
    [27, 1000], // No observado (Sombras)
    [29, 1000], // Roca Alto Andina
    [33, 1000], // Rios, Lagos y Oceanos
    [34, 1000], // Nieve y Hielo
    [75, 1000], // Turberas
];

// Years to classify. 1986 plus every year 1998–2025.
var years = [
    1986, 1998, 1999, 2000,
    2001, 2002, 2003, 2004, 2005,
    2006, 2007, 2008, 2009, 2010,
    2011, 2012, 2013, 2014, 2015,
    2016, 2017, 2018, 2019, 2020,
     2021, 2022, 2023, 2024, 2025
];

var rfParams = {
    'numberOfTrees': 100,
    'variablesPerSplit': 4,
    'minLeafPopulation': 25,
    'seed': 1
};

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


// ============================================================
// SECTION 2 — MANUALLY DIGITIZED CORRECTION POLYGONS
// ============================================================
// 🔁 REPLACE: Same polygons used by script 05 for this zone (see that
// script's SECTION 2 for details).
var c03 = ee.FeatureCollection([]); // Bosque Nativo Primario
var c66 = ee.FeatureCollection([]); // Arbustal
var c06 = ee.FeatureCollection([]); // Leñosas Inundables
var c12 = ee.FeatureCollection([]); // Pastizales
var c11 = ee.FeatureCollection([]); // Vegas/Mallines
var c75 = ee.FeatureCollection([]); // Turberas
var c63 = ee.FeatureCollection([]); // Estepa
var c21 = ee.FeatureCollection([]); // Mosaico de Agricultura y Pastura
// var c09 = ee.FeatureCollection([]); // Bosque Plantado/Silvicultura
var c29 = ee.FeatureCollection([]); // Roca Alto Andina
var c25 = ee.FeatureCollection([]); // Desiertos y Eriales
var c33 = ee.FeatureCollection([]); // Rios, Lagos y Oceanos
// var c34 = ee.FeatureCollection([]); // Nieve y Hielo
// var c27 = ee.FeatureCollection([]); // No observado (Sombras)


// ============================================================
// SECTION 3 — INPUT DATA
// ============================================================
// 🔁 REPLACE: Annual Landsat mosaics for Argentina.
var assetMosaics = 'projects/YOUR-PROJECT/LANDSAT/ARGENTINA/mosaics-1';
// 🔁 REPLACE: Zones FeatureCollection (13 Patagonia zones).
var assetRegions = "projects/YOUR-PROJECT/assets/ANCILLARY_DATA/VECTOR/PAT/Zonificacion-PAT";
// 🔁 REPLACE: Per (zone, year) stable sample points (script 04a output).
var assetStableSamples = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/SAMPLES/RANDOM_STABLE/PAT';
// 🔁 REPLACE: Update to your own GEE asset folder for the refined
// classification output.
var assetComplClass = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT';

var mosaics = ee.ImageCollection(assetMosaics);
var regions = ee.FeatureCollection(assetRegions);

var selectedRegion = regions.filter(ee.Filter.eq('Id', regionId));
var region = typeof (userRegion) !== 'undefined' ? userRegion : selectedRegion;


// ============================================================
// SECTION 4 — GENERATE COMPLEMENTARY TRAINING POINTS
// ============================================================
var generateAditionalPoints = function (polygons, classValues, classPoints) {

    var polygonsRaster = ee.Image().paint({
        featureCollection: polygons,
        color: 'class'
    }).rename('class');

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

var samplesList = [
    typeof (c03) !== 'undefined' ? c03 : ee.FeatureCollection([]),
    typeof (c66) !== 'undefined' ? c66 : ee.FeatureCollection([]),
    typeof (c06) !== 'undefined' ? c06 : ee.FeatureCollection([]),
    typeof (c12) !== 'undefined' ? c12 : ee.FeatureCollection([]),
    typeof (c11) !== 'undefined' ? c11 : ee.FeatureCollection([]),
    typeof (c75) !== 'undefined' ? c75 : ee.FeatureCollection([]),
    typeof (c63) !== 'undefined' ? c63 : ee.FeatureCollection([]),
    typeof (c21) !== 'undefined' ? c21 : ee.FeatureCollection([]),
    typeof (c29) !== 'undefined' ? c29 : ee.FeatureCollection([]),
    typeof (c25) !== 'undefined' ? c25 : ee.FeatureCollection([]),
    typeof (c33) !== 'undefined' ? c33 : ee.FeatureCollection([]),
];

var samplesPolygons = ee.List(samplesList).iterate(
    function (sample, samplesPolygon) {
        return ee.FeatureCollection(samplesPolygon).merge(sample);
    },
    ee.FeatureCollection([])
);

samplesPolygons = ee.FeatureCollection(samplesPolygons)
    .filter(ee.Filter.bounds(region));

samplesPolygons = samplesPolygons.map(
    function (polygon) {
        return polygon.buffer(1, 10);
    }
);

var classValues = complementary.map(function (array) { return array[0]; });
var classPoints = complementary.map(function (array) { return array[1]; });

var aditionalTrainingPoints = generateAditionalPoints(samplesPolygons, classValues, classPoints);

aditionalTrainingPoints = aditionalTrainingPoints.map(
    function (sample) {
        return sample.set('sample_type', 'training');
    }
);


// ============================================================
// SECTION 5 — TOPOGRAPHIC BANDS
// ============================================================
var elevation = ee.Image("JAXA/ALOS/AW3D30_V1_1").select("AVE").rename('altitude'),
    slope = ee.Terrain.slope(elevation),
    aspect = ee.Terrain.aspect(elevation),
    aspect_rad = aspect.multiply(Math.PI/180).rename('aspect_rad'),
    aspect_folded = ee.Image.constant(Math.PI)
                      .subtract(aspect_rad.subtract(Math.PI).abs()).rename('aspect_folded'),
    slope_rad = slope.multiply(Math.PI/180).rename('slope_rad'),
    latitude_rad = ee.Image.pixelLonLat().select('latitude').abs()
                     .multiply(Math.PI/180).rename('latitude_rad');

var topo =  elevation.addBands(slope).addBands(aspect).addBands(aspect_rad)
.addBands(aspect_folded).addBands(slope_rad).addBands(latitude_rad);

var log_HLI = ee.Image.constant(0.339).add(
        latitude_rad.cos().multiply(slope_rad.cos()).multiply(0.808)
      ).add(
        latitude_rad.sin().multiply(slope_rad.sin()).multiply(-0.196)
      ).add(
        aspect_folded.cos().multiply(slope_rad.sin()).multiply(0.482)
      ),
    HLI = log_HLI.exp().rename("HLI");

var northing_raw = aspect_rad.cos(),
    easting_raw = aspect_rad.sin();

var slope_weight = slope.expression('1 / (1 + exp(-(-5 + 0.35 * s)))', { 's': slope });

var northing = northing_raw.multiply(slope_weight).rename("northing"),
    easting = easting_raw.multiply(slope_weight).rename("easting");

var topo_extra = HLI.addBands(northing).addBands(easting).addBands(topo);


// ============================================================
// SECTION 6 — PER-YEAR TRAIN + CLASSIFY (top-3 probability)
// ============================================================
var classifiedList = [];
var MultiProbList = [];

years.forEach(
    function (year) {

        var stableSamples = assetStableSamples + '/samples-stable-' + year.toString() + '-' + regionId.toString() + '-v' + version.stable_samples;
        var stableSamplesPoints = ee.FeatureCollection(stableSamples).filter(ee.Filter.neq('class',34)).filter(ee.Filter.neq('class',9)).filter(ee.Filter.neq('class',27));

        var mosaicYear = mosaics
            .filter(ee.Filter.eq('year', year))
            .filter(ee.Filter.bounds(selectedRegion))
            .select(featureSpace)
            .mosaic()
            .addBands(topo_extra);

        var additionalTrainedSamples = mosaicYear.reduceRegions({
            'collection': aditionalTrainingPoints,
            'reducer': ee.Reducer.first(),
            'scale': 30,
        });

        additionalTrainedSamples = additionalTrainedSamples.filter(ee.Filter.notNull(['green_median_texture']));

        var samplesFinal = stableSamplesPoints.merge(additionalTrainedSamples);

        // Standard hard-classification classifier (kept for reference /
        // sanity-checking against the probability classifier below).
        var classifier = ee.Classifier.smileRandomForest(rfParams)
            .train(samplesFinal, 'class', featureSpace);

        // Probability classifier: outputs one probability per distinct
        // training class, ordered by ascending class value.
        var rfProb = ee.Classifier.smileRandomForest(rfParams)
           .setOutputMode('MULTIPROBABILITY')
           .train({
            features: samplesFinal,
            classProperty: 'class',
            inputProperties: featureSpace});

        var classified = ee.Algorithms.If(
            samplesFinal.size().gt(0),
            mosaicYear.classify(classifier),
            ee.Image(0));

        // ---- Top-3 most probable classes from MULTIPROBABILITY ----
        // The MULTIPROBABILITY band is a 1-D array (length = number of distinct
        // classes in samplesFinal), ordered by ASCENDING sorted class value.
        // We reconstruct that order from the same training samples, pair each
        // probability with its class id, sort rows by prob DESC, and keep top 3.
        // Result is a single band holding a (3,2) array per pixel: [prob, classId].
        var classList  = ee.List(samplesFinal.aggregate_array('class')).distinct().sort();
        var probImg    = mosaicYear.classify(rfProb);             // 1-D array, length N
        var classConst = ee.Image.constant(classList).toArray();  // 1-D array, same order
        var probCol    = probImg.toArray(1);                      // (N,1)
        var classCol   = classConst.toArray(1);                   // (N,1)
        var combined   = probCol.arrayCat(classCol, 1);           // (N,2): [prob, classId]
        var top3img    = combined
            .arraySort(probCol.multiply(-1))                      // sort rows by prob DESC
            .arraySlice(0, 0, 3);                                 // (3,2): top 3 rows

        // SANITY CHECK (run once, then re-comment): the class with the highest
        // probability must equal the hard classification on the same pixel.
        // Map.addLayer(top3img.arraySlice(0,0,1).arrayProject([1]).arrayFlatten([['top1_class']]).clip(selectedRegion), {}, year + '-top1class', false);

        var probArray = ee.Algorithms.If(
            samplesFinal.size().gt(0),
            top3img,
            ee.Image(0));

        classified = ee.Image(classified).rename('classification_' + year.toString());
        probArray = ee.Image(probArray).rename('classMultiProb_' + year.toString());

        classifiedList.push(classified);
        MultiProbList.push(probArray);

        // NOTE: unlike script 05, the per-year complementary-points export
        // and the polygons export (below) are skipped here — this variant
        // assumes script 05 already exported them for this zone.
    }
);


// ============================================================
// SECTION 7 — EXPORT
// ============================================================
var classifiedStack = ee.Image.cat(MultiProbList);

classifiedStack = classifiedStack
    .set('collection_id', 1.0)
    .set('region_id', regionId)
    .set('version', version.classification)
    .set('territory', 'PAT');

Export.image.toAsset({
    "image": classifiedStack,
    "description": 'PAT-ClassCompMultiProb-REGION-' + regionId + '-v' + version.output,
    // 🔁 REPLACE: Update to your own GEE asset folder (see
    // `assetComplClass` above).
    "assetId": assetComplClass + 'PAT-ClassCompMultiProb-REGION-' + regionId + '-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {'.default': 'sample'},  // array bands only support 'sample'
    "maxPixels": 1e13,
    "region": region
});
