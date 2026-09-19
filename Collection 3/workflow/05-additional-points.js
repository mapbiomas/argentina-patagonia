// ============================================================
// Patagonia Collection 3 | Script 05 — Add Complementary Points & Reclassify
// ============================================================
//
// DESCRIPTION:
//   Refines one zone's stable-samples-only classification (script 04b
//   output) by adding manually digitized "complementary" correction
//   points for classes that are poorly represented or systematically
//   confused in the stable samples (e.g. silviculture, high-Andean rock,
//   deserts, peatlands, steppe). For each year, merges the stable samples
//   with the complementary points, retrains, and re-classifies.
//
// METHODOLOGY:
//   1. For each land-cover class that needs correction, the analyst
//      manually digitizes one or more polygons in the Code Editor
//      (imported at the top of the script) marking areas of that class.
//   2. Merge all class polygons into one FeatureCollection and draw a
//      stratified sample of training + validation points from them
//      (counts per class set in `complementary`).
//   3. For each year: load that (zone, year)'s stable sample points
//      (script 04a output, excluding a few classes handled only via
//      complementary points — see SECTION 4), extract predictor values
//      at the complementary training points, merge both sample sets,
//      train `ee.Classifier.smileRandomForest`, and classify.
//   4. Export the per-year merged sample set and, once all years are
//      classified, the multi-year classification stack and the digitized
//      correction polygons.
//
// INPUT:
//   - Manually digitized per-class correction polygons (drawn per zone —
//     see SECTION 2).
//   - Per (zone, year) stable sample points (script 04a output).
//   - Zones FeatureCollection (13 Patagonia zones).
//   - Annual Landsat mosaics for Argentina.
//   - ALOS World 3D-30m terrain model (public, `JAXA/ALOS/AW3D30_V1_1`).
//
// OUTPUT:
//   - Per-year merged sample set (stable + complementary), exported as
//     `samples-stable-additional-<year>-<regionId>-v<version.output>`.
//   - Digitized correction polygons, exported as
//     `samples-stable-additional-polygons-<regionId>-v<version.output>`.
//   - Multi-year classification image for the zone, one
//     `classification_<year>` band per year. Exported as
//     `PAT-ClassComplement-REGION-<regionId>-v<version.output>`.
//
// USAGE NOTE: this script processes ONE zone per run — change `regionId`
// (SECTION 1) and redraw the correction polygons (SECTION 2) for each
// zone. A separate variant of this step, `05b-additional-points-multiprob.js`,
// outputs a top-3 class-probability array per pixel instead of the single
// hard classification exported here.
//
// PREVIOUS STEP: 04b-create-stable-classification.js (produces the
//                stable-samples-only classification and per-year sample
//                points refined here)
// NEXT STEP:     06-integration-and-gap-fill.js (mosaics the 13 zones and
//                fills temporal gaps in the classification produced here)
//
// AUTHORS: MapBiomas Argentina — Patagonia team
// ============================================================


// ============================================================
// SECTION 1 — CONFIGURATION PARAMETERS
// ============================================================
var regionId = 6; // Identificador de zona (1 a 13) — un script por zona.

// cuando exportamos la primera clasif con muestras estables, el output es 1
// cuando incorporamos muestras complementarias, el output arranca desde 2 y
// vamos a poner de fondo el asset de la clasificación previa (complement_classification... v1)
var version = {
    'classification': '1',
    'stable_map': '3',
    'stable_samples': '3',
    'output': '2', // cambiar por 2 para incluir muestras complementarias
};

var nTrainingPoints = 2000;   // Number of points to training
var nValidationPoints = 500;   // Number of points to validate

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
// 🔁 REPLACE: For the zone being processed, digitize one FeatureCollection
// of polygons per class that needs correction (draw them as GEE Code
// Editor geometry imports, property `class` = the class code). Any class
// left as an empty FeatureCollection below simply contributes 0 points.
// Optionally define `userRegion` to override the zone's default geometry
// (used only if defined — see SECTION 4).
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
// 🔁 REPLACE: Stable-samples-only classification (script 04b output).
var assetStableClass = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/PRECLASSIFICATION/PAT';
// 🔁 REPLACE: Update to your own GEE asset folder for the complementary
// training points.
var assetAdditionalSamples = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/SAMPLES/COMPLEMENT/PAT';
// 🔁 REPLACE: Update to your own GEE asset folder for the digitized
// correction polygons.
var assetComplSamples = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/SAMPLES/COMPLEMENT/PAT/';
// 🔁 REPLACE: Update to your own GEE asset folder for the refined
// classification output.
var assetComplClass = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT';

// 🔁 REPLACE: Collection 2 final classification, used only as a visual
// reference in the original workflow (Map.addLayer, removed here).
var finalClasCol2 = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FINAL_CLASSIFICATION/PAT/PAT-INTEGRACION-FINAL-v4');

// descomentar para la toma de muestras complementaria
// chequear que funcione el map add layer sin tenre que poner todos los años
var assetStableClassRegion = assetStableClass + '/'
    + 'PAT-REGION-'
    + regionId.toString() + '-v'
    + version.stable_map;

var mosaics = ee.ImageCollection(assetMosaics);
var regions = ee.FeatureCollection(assetRegions);

var selectedRegion = regions.filter(ee.Filter.eq('Id', regionId));
var region = typeof (userRegion) !== 'undefined' ? userRegion : selectedRegion;


// ============================================================
// SECTION 4 — GENERATE COMPLEMENTARY TRAINING/VALIDATION POINTS
// ============================================================
/**
 * Create a function to collect random point inside the polygons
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

var samplesList = [
    typeof (c03) !== 'undefined' ? c03 : ee.FeatureCollection([]), // 1.1 Bosque Nativo Primario
    typeof (c66) !== 'undefined' ? c66 : ee.FeatureCollection([]), // 1.2 Arbustal
    typeof (c06) !== 'undefined' ? c06 : ee.FeatureCollection([]), // 1.3 Leñosas Inundables
    typeof (c12) !== 'undefined' ? c12 : ee.FeatureCollection([]), // 2.1 Pastizales
    typeof (c11) !== 'undefined' ? c11 : ee.FeatureCollection([]), // 2.2 Vegas/Mallines
    typeof (c75) !== 'undefined' ? c75 : ee.FeatureCollection([]), // 2.3 Turberas
    typeof (c63) !== 'undefined' ? c63 : ee.FeatureCollection([]), // 2.3 Estepa
    typeof (c21) !== 'undefined' ? c21 : ee.FeatureCollection([]), // 3.1 Mosaico de Agricultura y Pastura
    //typeof (c09) !== 'undefined' ? c09 : ee.FeatureCollection([]), // 3.2 Bosque Plantado/Silvicultura
    typeof (c29) !== 'undefined' ? c29 : ee.FeatureCollection([]), // 4.1 Roca Alto Andina
    typeof (c25) !== 'undefined' ? c25 : ee.FeatureCollection([]), // 4.2 Desiertos y Eriales
    typeof (c33) !== 'undefined' ? c33 : ee.FeatureCollection([]), // 5.1 Rios, Lagos y Oceanos
    //typeof (c34) !== 'undefined' ? c34 : ee.FeatureCollection([]), // 5.2 Nieve y Hielo
    //typeof (c27) !== 'undefined' ? c27 : ee.FeatureCollection([]), // 6. No observado (Sombras)
];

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

// generate validation points (held out — not used for training in this script)
var aditionalValidationPoints = generateAditionalPoints(samplesPolygons, classValues, classPoints);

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


// ============================================================
// SECTION 5 — TOPOGRAPHIC BANDS
// ============================================================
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
.addBands(aspect_folded).addBands(slope_rad).addBands(latitude_rad);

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

// Northing and Easting, weighted by slope (flat areas approach zero)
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


// ============================================================
// SECTION 6 — PER-YEAR TRAIN + CLASSIFY (stable + complementary)
// ============================================================
var classifiedList = [];

years.forEach(
    function (year) {

        // read stable samples generated by step 4a — classes 34 (snow/ice),
        // 9 (silviculture) and 27 (not observed) are excluded here because
        // they are handled only via the complementary points above.
        var stableSamples = assetStableSamples + '/samples-stable-' + year.toString() + '-' + regionId.toString() + '-v' + version.stable_samples;
        var stableSamplesPoints = ee.FeatureCollection(stableSamples).filter(ee.Filter.neq('class',34)).filter(ee.Filter.neq('class',9)).filter(ee.Filter.neq('class',27));

        var mosaicYear = mosaics
            .filter(ee.Filter.eq('year', year))
            .filter(ee.Filter.bounds(selectedRegion))
            .select(featureSpace)
            .mosaic()
            .addBands(topo_extra);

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

        var classifier = ee.Classifier.smileRandomForest(rfParams)
            .train(samplesFinal, 'class', featureSpace);

        var classified = ee.Algorithms.If(
            samplesFinal.size().gt(0),
            mosaicYear.classify(classifier),
            ee.Image(0)
        );

        classified = ee.Image(classified).rename('classification_' + year.toString());

        classifiedList.push(classified);

        // Exportar muestras complementarias
        var pointsName = 'samples-stable-additional-' + year.toString() + '-' + regionId.toString() + '-v' + version.output;
        Export.table.toAsset({
            "collection": samplesFinal,
            "description": 'additional' + pointsName,
            // 🔁 REPLACE: Update to your own GEE asset folder (see
            // `assetAdditionalSamples` above).
            "assetId": assetAdditionalSamples + '/' + pointsName
        });
    }
);


// ============================================================
// SECTION 7 — EXPORT
// ============================================================
// Export polygons to asset
var polygonsName = 'samples-stable-additional-polygons-' + regionId.toString() + '-v' + version.output;

Export.table.toAsset({
    "collection": samplesPolygons,
    "description": polygonsName,
    // 🔁 REPLACE: Update to your own GEE asset folder (see
    // `assetComplSamples` above).
    "assetId": assetComplSamples + polygonsName
});

var classifiedStack = ee.Image.cat(classifiedList);

classifiedStack = classifiedStack
    .set('collection_id', 1.0)
    .set('region_id', regionId)
    .set('version', version.classification)
    .set('territory', 'PAT');

Export.image.toAsset({
    "image": classifiedStack,
    "description": 'PAT-ClassComplement-REGION-' + regionId + '-v' + version.output,
    // 🔁 REPLACE: Update to your own GEE asset folder (see
    // `assetComplClass` above).
    "assetId": assetComplClass + '/PAT-ClassComplement-REGION-' + regionId + '-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {'.default': 'mode'},
    "maxPixels": 1e13,
    "region": region
});
