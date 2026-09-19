// ============================================================
// Patagonia Collection 3 | Script 04a — Create Stable Point Samples
// ============================================================
//
// DESCRIPTION:
//   For each of the 13 zones, draws a stratified random sample of points
//   from that zone's stable map (script 03 output), sized per class by
//   the `n_samples` table also produced by script 03. Then, for every
//   year in the time series, extracts the predictor mosaic + topographic
//   bands at those points and exports one feature table per (zone, year).
//
// METHODOLOGY:
//   1. Load the zone's stable map and its per-class sample-count table.
//   2. Draw a stratified sample of points from the stable map
//      (`ee.Image.stratifiedSample`), sized per class by the table.
//   3. Compute static topographic bands once (elevation, slope, aspect,
//      folded aspect, heat load index (HLI), northing/easting).
//   4. For each year (1986, then 1998–2025): build that year's Landsat
//      mosaic, add the topographic bands, extract predictor values at the
//      sample points via `reduceRegions`, drop rows with nulls, and
//      export the year's feature table.
//
// INPUT:
//   - Per-zone stable map and per-class sample-count table (script 03
//     output).
//   - Zones FeatureCollection (13 Patagonia zones).
//   - Annual Landsat mosaics for Argentina.
//   - ALOS World 3D-30m terrain model (public, `JAXA/ALOS/AW3D30_V1_1`).
//
// OUTPUT:
//   - Per (zone, year) FeatureCollection of predictor values at the
//     stable-class sample points, band `class` holding the reference
//     class. Exported as `samples-stable-<year>-<regionId>-v<version>`.
//
// TIP: this script queues 13 zones × 40 years = 520 export tasks. In the
// GEE Code Editor Tasks panel, scroll to load all tasks, then use a
// browser console snippet to bulk-click "Run" and confirm the resulting
// dialogs (search for "GEE run all tasks" for a template) instead of
// clicking each one by hand.
//
// PREVIOUS STEP: 03-stable-classes.js (produces the stable map and
//                sample-count table consumed here)
// NEXT STEP:     04b-create-stable-classification.js (uses these
//                per-year samples to classify the stable-class map)
//
// AUTHORS: MapBiomas Argentina — Patagonia team
// ============================================================


// ============================================================
// SECTION 1 — CONFIGURATION PARAMETERS
// ============================================================
var version = {
      'classification': '1',
      'output_stable_map': '3',
  };

// Zones to process (all 13 Patagonia zones, run in a single script call).
var zonas = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

// Years to extract predictor values for. 1986 plus every year 1998–2025
// (1987–1997, except 1986, were excluded from this workflow).
var years = [
     1986, 1998, 1999, 2000,
     2001, 2002, 2003, 2004, 2005,
     2006, 2007, 2008, 2009, 2010,
     2011, 2012, 2013, 2014, 2015,
     2016, 2017, 2018, 2019, 2020,
     2021, 2022, 2023, 2024, 2025
];


// ============================================================
// SECTION 3 — INPUT DATA
// ============================================================
// 🔁 REPLACE: Zones FeatureCollection (13 Patagonia zones).
var assetRegions = 'projects/YOUR-PROJECT/assets/ANCILLARY_DATA/VECTOR/PAT/Zonificacion-PAT';
// 🔁 REPLACE: Update to your own GEE asset folder for the point-sample
// outputs.
var outputFolder = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/SAMPLES/RANDOM_STABLE/PAT';
// 🔁 REPLACE: Per-zone stable map + sample-count table (script 03 output).
var assetStable = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/STABLEMAP/PAT';
// 🔁 REPLACE: Annual Landsat mosaics for Argentina.
var assetMosaics = 'projects/YOUR-PROJECT/LANDSAT/ARGENTINA/mosaics-1';

var regions = ee.FeatureCollection(assetRegions);
var mosaics = ee.ImageCollection(assetMosaics);


// ============================================================
// SECTION 4 — PER-ZONE PROCESSING
// ============================================================
zonas.forEach(function(regionId) {

  var stableName = 'PAT-STABLE-REGION-' + regionId.toString() + '-v' + version.output_stable_map;

  // --- IMPORTACIÓN DE MUESTRAS ---
  var assetSamplesPath = assetStable + '/' + stableName + '_n_muestras';
  var tablaMuestras = ee.FeatureCollection(assetSamplesPath);

  var nSamplesPerClass = tablaMuestras.toList(1000).map(function(feature) {
    feature = ee.Feature(feature);
    return ee.Dictionary({
      'class_id': feature.get('class_id'),
      'n_samples': feature.get('n_samples')
    });
  });

  var classValues = nSamplesPerClass.map(function(item) {
      return ee.Dictionary(item).get('class_id');
  });

  var classPoints = nSamplesPerClass.map(function(item) {
      return ee.Dictionary(item).get('n_samples');
  });

  var assetStableImage = assetStable + '/' + stableName;
  var stable = ee.Image(assetStableImage).rename('reference');

  // --- VARIABLES TOPOGRÁFICAS ---
  var elevation = ee.Image("JAXA/ALOS/AW3D30_V1_1").select("AVE").rename('altitude'),
      slope = ee.Terrain.slope(elevation),
      aspect = ee.Terrain.aspect(elevation),
      aspect_rad = aspect.multiply(Math.PI/180).rename('aspect_rad'),
      aspect_folded = ee.Image.constant(Math.PI).subtract(aspect_rad.subtract(Math.PI).abs()).rename('aspect_folded'),
      slope_rad = slope.multiply(Math.PI/180).rename('slope_rad'),
      latitude_rad = ee.Image.pixelLonLat().select('latitude').abs().multiply(Math.PI/180).rename('latitude_rad');

  var topo =  elevation.addBands(slope).addBands(aspect).addBands(aspect_rad)
    .addBands(aspect_folded).addBands(slope_rad).addBands(latitude_rad);

  var log_HLI = ee.Image.constant(0.339).add(latitude_rad.cos().multiply(slope_rad.cos()).multiply(0.808))
      .add(latitude_rad.sin().multiply(slope_rad.sin()).multiply(-0.196))
      .add(aspect_folded.cos().multiply(slope_rad.sin()).multiply(0.482));
  var HLI = log_HLI.exp().rename("HLI");

  var northing_raw = aspect_rad.cos(), easting_raw = aspect_rad.sin();
  var slope_weight = slope.expression('1 / (1 + exp(-(-5 + 0.35 * s)))', { 's': slope });
  var northing = northing_raw.multiply(slope_weight).rename("northing"),
      easting = easting_raw.multiply(slope_weight).rename("easting");

  var topo_extra = HLI.addBands(northing).addBands(easting).addBands(topo);

  // --- MUESTREO ESTRATIFICADO ---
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

  // --- BUCLE DE AÑOS Y EXPORTACIÓN ---
  years.forEach(function (year) {

      var mosaicYear = mosaics
          .filter(ee.Filter.eq('year', year))
          .filter(ee.Filter.bounds(regions))
          .mosaic()
          .addBands(topo_extra);

      var trainedSamples = stable
          .rename('class')
          .addBands(mosaicYear)
          .reduceRegions({
              'collection': stableSamples,
              'reducer': ee.Reducer.first(),
              'scale': 30,
          });

      trainedSamples = trainedSamples.filter(ee.Filter.notNull(['green_median_texture'])); // Ajusta si el nombre de banda varía

      var outputName = 'samples-stable-' + year.toString() + '-' + regionId.toString() + '-v' + version.output_stable_map;

      Export.table.toAsset({
          'collection': trainedSamples,
          'description': outputName,
          // 🔁 REPLACE: Update to your own GEE asset folder (see
          // `outputFolder` above).
          'assetId': outputFolder + '/' + outputName
      });
  });

});
