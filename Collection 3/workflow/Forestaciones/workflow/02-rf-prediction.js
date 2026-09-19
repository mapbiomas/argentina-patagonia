/*
  02 — Random Forest classification (3 models per year)
  ─────────────────────────────────────────────────────────────────────────────
  Fits a Random Forest by year and exports a HARD multiclass classification
  ('class' band, uint8) into one ImageCollection. Three models are produced every
  year; they share the RF parameters (C.rfParams) and the year's training points,
  differing only in which mosaic and which observations feed them:

    · season_full — mosaic_season; trained ONLY on points where all three seasons
                    have data (obs_v/o/p > 0). Predicted over the whole season mosaic.
    · season_miss — mosaic_season; trained on ALL points (SNIC-zero-filled seasons
                    kept). Predicted over the whole season mosaic.
    · annual      — mosaic_year. Masked no-data pixels drop out of both training and
                    prediction automatically.

  Output 'class' codes (C.classCodes): 1 plantation · 2 woody · 3 other · 4 water.
  Plantation training samples carry class 9 and are remapped to 1 (F.trainingSamples).

  The pipeline is a sequence of utils/functions steps:
    F.trainingSamples → F.rfExtract → [F.filterCompleteSeasons] → F.balanceConfusable
    → F.trainRF → F.classifyRF   (+ F.classCounts for quality metadata)

  · Balancing: only the confusable pair plantation(1) vs woody(2) is balanced, to a
    count ratio ≤ C.balanceMaxRatio; classes 3/4 stay full-size (plantation is not
    confused with them). Applied per dataset (their per-class N differ with missingness).
  · 2025 has no yr_2025 column. TEAM CHOICE: reuse the 2024 LABELS but train on the 2025
    mosaic (labelYear = 2024; the mosaic stays the year's). To instead train 2025 on the
    2024 mosaic, extract from mosaic_*_2024 (see CLAUDE.md "2025 classification").
  · Quality metadata per image: n1..n4 (realised per-class training count for THAT model)
    + n_total. Use n1/n_total to drop under-supported predictions.

  Each year exports 3 images (child id <model>_<year>) with 'year', 'model' and
  system:time_start (YYYY-07-01), over the prediction ROI (C.roiPredict.bounds()).

  Exports to ImageCollection (must exist):
    COLLECTION-3/GENERAL/FORESTRY/CLASSIFICATION/rf_prediction
  ─────────────────────────────────────────────────────────────────────────────
*/

// 🔁 REPLACE: Update to the GEE script URLs where you saved
// forestaciones/utils/constants.js and forestaciones/utils/functions.js.
var C = require('users/YOUR-GEE-USERNAME/YOUR-REPO:forestaciones/utils/constants.js');
var F = require('users/YOUR-GEE-USERNAME/YOUR-REPO:forestaciones/utils/functions.js');

// ── Script parameters ─────────────────────────────────────────────────────────
// Canonical: export every year in one run (the clean default).
// var yearList = C.yearList;

// To parallelise across 3 GEE accounts, COMMENT the canonical line above and uncomment
// exactly ONE of the lines below per account (29 years split evenly, 10/10/9). Each
// account then submits only its slice of the export tasks.
// var yearList = [1986, 1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005, 2006];  // Ivan
// var yearList = [2007, 2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016];  // Gonza
// var yearList = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];        // Jose
var yearList = [1986];

var exportRegion = C.roiPredict.geometry().bounds();
var predSeason   = C.bandSelect.concat(C.terrainBands);      // season mosaic predictors
var predYear     = C.bandSelectYear.concat(C.terrainBands);  // year mosaic predictors

// ── Loop by year: build samples, fit 3 models, export 3 images ────────────────
for (var i = 0; i < yearList.length; i++) {
  var year      = yearList[i];
  var labelYear = (year === 2025) ? 2024 : year;  // 2025 reuses 2024 labels
  var startTime = ee.Date.fromYMD(year, 7, 1).millis();

  // Get training samples
  var samples   = F.trainingSamples(labelYear);

  // Get mosaics
  var seasonMosaic = ee.Image(C.mosaicSeasonDir + 'mosaic_season_' + year);
  var yearMosaic   = ee.Image(C.mosaicYearDir   + 'mosaic_year_'   + year);

  // Extract data once per mosaic (QA bands ride along);
  // season_full/_miss share the season
  // extraction and differ only by the complete-seasons filter.
  var seasonObs = F.rfExtract(seasonMosaic, samples, C.scale);
  var yearObs   = F.rfExtract(yearMosaic,   samples, C.scale);

  // Balanced training set per model (plantation vs woody ≤ C.balanceMaxRatio).
  var trFull = F.balanceConfusable(F.filterCompleteSeasons(seasonObs), C.balanceMaxRatio, C.rfParams.seed);
  var trMiss = F.balanceConfusable(seasonObs, C.balanceMaxRatio, C.rfParams.seed);
  var trYear = F.balanceConfusable(yearObs,   C.balanceMaxRatio, C.rfParams.seed);

  // Fit one RF per model.
  var rfFull = F.trainRF(trFull, predSeason, C.rfParams);
  var rfMiss = F.trainRF(trMiss, predSeason, C.rfParams);
  var rfYear = F.trainRF(trYear, predYear,   C.rfParams);

  // Predict, then tag with quality metadata (n1..n4, n_total) + identity.
  // Prediction mosaic == training mosaic here; extract from mosaic_*_2024 to train 2025
  // on 2024 instead (see CLAUDE.md "2025 classification").
  var seasonFull = F.classifyRF(seasonMosaic, rfFull, predSeason)
    .set(F.classCounts(trFull))
    .set({year: year, model: 'season_full', 'system:time_start': startTime});

  var seasonMiss = F.classifyRF(seasonMosaic, rfMiss, predSeason)
    .set(F.classCounts(trMiss))
    .set({year: year, model: 'season_miss', 'system:time_start': startTime});

  var annual = F.classifyRF(yearMosaic, rfYear, predYear)
    .set(F.classCounts(trYear))
    .set({year: year, model: 'annual', 'system:time_start': startTime});

  // Export each model to the rf_prediction ImageCollection.
  Export.image.toAsset({
    image:       seasonFull,
    description: 'rf_season_full_' + year,
    assetId:     C.classifDir + 'season_full_' + year,
    region:      exportRegion,
    crs:         C.crs,
    scale:       C.scale,
    maxPixels:   1e13,
    overwrite:   true
  });

  Export.image.toAsset({
    image:       seasonMiss,
    description: 'rf_season_miss_' + year,
    assetId:     C.classifDir + 'season_miss_' + year,
    region:      exportRegion,
    crs:         C.crs,
    scale:       C.scale,
    maxPixels:   1e13,
    overwrite:   true
  });

  Export.image.toAsset({
    image:       annual,
    description: 'rf_annual_' + year,
    assetId:     C.classifDir + 'annual_' + year,
    region:      exportRegion,
    crs:         C.crs,
    scale:       C.scale,
    maxPixels:   1e13,
    overwrite:   true
  });
}
