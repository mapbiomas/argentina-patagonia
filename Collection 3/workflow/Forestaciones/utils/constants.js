/*
  constants — Single source of truth for asset paths, parameters, and class codes.
  ─────────────────────────────────────────────────────────────────────────────
  🔁 REPLACE: Update the path below to the GEE script URL where you have
  saved this file.
    var C = require('users/YOUR-GEE-USERNAME/YOUR-REPO:forestaciones/utils/constants.js');
  ─────────────────────────────────────────────────────────────────────────────
*/

// ── Region of interest ────────────────────────────────────────────────────────
// 🔁 REPLACE: Update to your own region-of-interest asset.
var roi = ee.FeatureCollection(
  'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/AUXILIARY_DATA/VECTOR/plantaciones_patagonia_buffers_10000'
).geometry();

// ── Years to process ──────────────────────────────────────────────────────────
// No Landsat imagery available 1987–1997.
var yearList = [
  1986,
  1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005,
  2006, 2007, 2008, 2009, 2010, 2011, 2012, 2013,
  2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021,
  2022, 2023, 2024, 2025
];

// ── Pooling configuration ─────────────────────────────────────────────────────
// poolHalfWidth (stage 01-mosaic): for data-starved baseline years, pool
// observations across year±N when building each seasonal median. Blends years,
// but with so few clear scenes the cross-year contamination is negligible — and
// it yields a far more stable median than a single year. 1986 pools 1985–1987
// (sparsest early Landsat coverage over Patagonia). All seasons pool over the
// same symmetric window, so the within-year deltas stay coherent.
//
// No cross-year hole-filling at mosaic level: borrowing a single season from a
// neighbouring year would fabricate within-year deltas (e.g. verano 2000 −
// otoño 1999). Temporal gap-fill is deferred to the probability stage, where the
// interpolated quantity — p(plantation) — is the temporally persistent one.
var poolHalfWidth = { 1986: 1 };

// ── Export parameters ─────────────────────────────────────────────────────────
// EPSG:4326 at 30 m matches MapBiomas collection 2.
var crs   = 'EPSG:4326';
var scale = 30;

// ── SNIC segmentation parameters ─────────────────────────────────────────────
var snicParams = {
  size: 5, compactness: 0.8, connectivity: 4, neighborhoodSize: 50
};

// ── RF classifier input bands ─────────────────────────────────────────────────
// Subset of the 46 SNIC _mean bands used as predictor variables.
// Mirrors Lencinas (2025): optical × 3 seasons, texture × 2, NIRv/EVI2/NDMI
// × 2 seasons + deltas. Otoño only enters through the _vo delta bands.
// NDVI is excluded because we replace it with NIRv.
// Otoño index bands are excluded.
var bandSelect = [
  'blue_v',  'green_v',  'red_v',  'nir_v',  'swir1_v',  'swir2_v',
  'blue_p',  'green_p',  'red_p',  'nir_p',  'swir1_p',  'swir2_p',
  'blue_o',  'green_o',  'red_o',  'nir_o',  'swir1_o',  'swir2_o',
  'nirv_v_asm', 'nirv_v_contrast', 'nirv_v_corr',
  'nirv_v_ent', 'nirv_v_idm',      'nirv_v_var',
  'nirv_p_asm', 'nirv_p_contrast', 'nirv_p_corr',
  'nirv_p_ent', 'nirv_p_idm',      'nirv_p_var',
  'nirv_v',       'nirv_p',
  'evi2_v',       'evi2_p',       'delta_evi2_vp',
  'ndmi_v',       'ndmi_p',       'delta_ndmi_vp',
  'delta_evi2_vo', 'delta_ndmi_vo'
];

// ── RF classifier input bands — YEAR mosaic ───────────────────────────────────
// Feature space of mosaic_year, applied before SNIC so SNIC and the RF share the
// SAME inputs (object-mean of exactly these bands, + terrain added after).
// Each of 9 bands gets all four whole-year metrics (median/sd/min/max); NDVI is
// excluded for the same reason as in bandSelect (replaced by NIRv). The sd/min/max
// dispersion bands are kept unconditionally: where observations are too few they go
// degenerate (sd→0, min=max=median), so they are constant within a segment and the
// RF gains nothing splitting on them — no obs-density gating needed.
// Texture (6 GLCM metrics) is computed on the annual median NIRv (nirv_median).
var bandSelectYear = [
  'blue_median',  'blue_sd',  'blue_min',  'blue_max',
  'green_median', 'green_sd', 'green_min', 'green_max',
  'red_median',   'red_sd',   'red_min',   'red_max',
  'nir_median',   'nir_sd',   'nir_min',   'nir_max',
  'swir1_median', 'swir1_sd', 'swir1_min', 'swir1_max',
  'swir2_median', 'swir2_sd', 'swir2_min', 'swir2_max',
  'nirv_median',  'nirv_sd',  'nirv_min',  'nirv_max',
  'evi2_median',  'evi2_sd',  'evi2_min',  'evi2_max',
  'ndmi_median',  'ndmi_sd',  'ndmi_min',  'ndmi_max',
  'nirv_median_asm', 'nirv_median_contrast', 'nirv_median_corr',
  'nirv_median_ent', 'nirv_median_idm',      'nirv_median_var'
];

// ── Asset directories ─────────────────────────────────────────────────────────
// *Col = ImageCollection asset id (for reading); *Dir = same + '/' for building
// the per-year child image ids on export. 01-mosaic writes BOTH collections every
// year (child ids carry the collection prefix + '_YYYY'):
//   mosaic_season → SNIC object-means of per-SEASON medians (verano/otoño/primavera)
//                   + texture + deltas, masked, + QA counts (obs_v/o/p, water_v/o/p).
//                   The preferred mosaic; supersedes the former mosaic_v2 (differs
//                   only in the seasons' date limits, see SEASONS in functions).
//   mosaic_year   → SNIC object-means of WHOLE-YEAR metrics (median/sd/min/max per
//                   band) + texture-on-median, masked, + QA counts (obs, water).
//                   Fallback for pixel-years where a season has no clear data
//                   (chiefly large areas in 1986/1998/1999).
// Both segment from the SAME seed grid (F.makeSeeds) so segments are comparable.
//
// Legacy collections (mosaic, mosaic_v2, mosaic_pixels, mosaic_objects) are left in
// place but no longer written. Create the mosaic_season and mosaic_year
// ImageCollection assets before running 01-mosaic.
// 🔁 REPLACE: Update to your own GEE asset folders.
var mosaicBase = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/MOSAIC/';
var mosaicSeasonCol = mosaicBase + 'mosaic_season';
var mosaicSeasonDir = mosaicSeasonCol + '/';
var mosaicYearCol   = mosaicBase + 'mosaic_year';
var mosaicYearDir   = mosaicYearCol + '/';
var classifDir  = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/CLASSIFICATION/rf_prediction/';
var samplesDir  = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/SAMPLES/';

// ── Prediction ROI (stage 02-rf_prediction) ───────────────────────────────────
// The classification is fit over the mosaic extent (C.roi) but EXPORTED only over
// this smaller area. Mosaics were built over C.roi; predictions over roiPredict.
// 🔁 REPLACE: Update to your own prediction-extent asset.
var roiPredict = ee.FeatureCollection(
  'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/FORESTRY/AUXILIARY_DATA/VECTOR/ROI_plant_final'
);

// ── Training sample assets ────────────────────────────────────────────────────
// mbclassSamples       : MapBiomas + complementary, class 2/3/4. Used EVERY year.
// forestrySamplesYears : forestry + complementary, class 9, columns yr_1998…yr_2024
//                        (0/1). Used 1998–2025. For year Y keep yr_Y==1 (2025 reuses
//                        yr_2024); complementary points are 1 for all years ≥2010.
// forestrySamples1986  : forestry 1986, class 9. Used ONLY in 1986.
// All plantation samples carry class 9 and are remapped to 1 before training.
var mbclassSamples       = samplesDir + 'mbclass_all_samples_v1';
var forestrySamplesYears = samplesDir + 'forestry_all_samples_years_v1';
var forestrySamples1986  = samplesDir + 'forestry-1986-v2';

// ── Output class codes ────────────────────────────────────────────────────────
// Training labels are remapped to this scheme (plantation 9 → 1) before training.
var classCodes = { plantation: 1, woody: 2, other: 3, water: 4 };

// ── Terrain predictor bands ───────────────────────────────────────────────────
// elevation + slope are fed to SNIC, so they survive as object-means in BOTH
// mosaics and ride into the RF as predictors. Appended to bandSelect / bandSelectYear;
// the QA bands (clusters, obs_*, water_*) are excluded simply by not listing them.
var terrainBands = ['elevation', 'slope'];

// ── Class balancing (stage 02-rf_prediction) ──────────────────────────────────
// Balance ONLY classes 1 (plantation) and 2 (woody) — the most confusable pair — so
// their count ratio (larger/smaller) does not exceed this value. Classes 3 (other/
// herbaceous) and 4 (water) are left at full size: plantation is not confused with
// herbaceous or water, so there is no need to shrink them. Applied per-dataset
// per-year inside 02 (the three datasets lose different points to missingness).
var balanceMaxRatio = 1.1;

// ── Random Forest parameters ──────────────────────────────────────────────────
// smileRandomForest defaults pinned EXPLICITLY so results stay reproducible even if
// GEE changes its library defaults. Positional signature:
//   smileRandomForest(numberOfTrees, variablesPerSplit, minLeafPopulation,
//                     bagFraction, maxNodes, seed)
// null = keep the library default (variablesPerSplit → sqrt(#bands); maxNodes →
// unlimited). The three models share these parameters; only their data differs.
var rfParams = {
  numberOfTrees:     100,
  variablesPerSplit: null,
  minLeafPopulation: 1,
  bagFraction:       0.5,
  maxNodes:          null,
  seed:              1
};

// ── Exports ───────────────────────────────────────────────────────────────────
exports = {
  roi:               roi,
  yearList:          yearList,
  poolHalfWidth:     poolHalfWidth,
  crs:               crs,
  scale:             scale,
  mosaicSeasonCol:   mosaicSeasonCol,
  mosaicSeasonDir:   mosaicSeasonDir,
  mosaicYearCol:     mosaicYearCol,
  mosaicYearDir:     mosaicYearDir,
  classifDir:        classifDir,
  samplesDir:        samplesDir,
  roiPredict:        roiPredict,
  mbclassSamples:       mbclassSamples,
  forestrySamplesYears: forestrySamplesYears,
  forestrySamples1986:  forestrySamples1986,
  classCodes:        classCodes,
  terrainBands:      terrainBands,
  balanceMaxRatio:   balanceMaxRatio,
  rfParams:          rfParams,
  snicParams:        snicParams,
  bandSelect:        bandSelect,
  bandSelectYear:    bandSelectYear
};
