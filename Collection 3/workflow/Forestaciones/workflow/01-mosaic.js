/*
  01 — Annual Landsat mosaics (SNIC object-means + QA counts)
  ─────────────────────────────────────────────────────────────────────────────
  Builds TWO SNIC object-means mosaics per year for object-based classification in
  02-rf_prediction. Both segment from the SAME shared seed grid (F.makeSeeds), so
  their objects are comparable; they differ only in the per-pixel feature stack fed
  to SNIC.

  mosaic_season: preferred. Per-SEASON medians (verano/otoño/primavera) plus
    texture, deltas and QA counts (obs_v/o/p, water_v/o/p).

  mosaic_year: fallback. Whole-year metrics (median, sd, min, max per band)
    plus texture-on-median and QA counts (obs, water). The sd/min/max
    dispersion bands are fed unconditionally: where obs are too few
    they go degenerate (sd→0, min=max=median), constant within a
    segment, so the RF gains nothing splitting on them. Raw (not
    soft) min/max: with sparse data extremes rarely pick an outlier
    and carry real seasonal range.

  Pipeline per year, per mosaic:
    summarize → addTexture → [addDeltas, select(bandSelect)] + terrain
    → applySNIC(seeds) → [updateMask(validity)] → addBands(QA counts)

    The mask is not applied for mosaic_season. Fernando and Jose preferred the
    zero-filled layers from SNIC instead of mosaic_year in 2024.

  · NO cross-year temporal gap-fill here. Borrowing a single season from a
    neighbouring year would fabricate within-year deltas (e.g. verano 2000 −
    otoño 1999), and bandSelect keeps those _vo deltas. Temporal gap-fill is
    deferred to the probability stage, where p(plantation) — the temporally
    persistent quantity — is what gets interpolated.
  · summarize* still pools data-starved baseline years symmetrically
    (C.poolHalfWidth; 1986 pools 1985–1987), which keeps within-year deltas
    coherent because every season pools over the same window.
  · QA counts
      season: obs_v/o/p, water_v/o/p   |   year: obs, water
    Water is NOT cloud-masked (see maskq): the RF is multiclass, so water must
    survive to the features; the water_* bands record its prevalence.

  Exports to ImageCollections (must exist):
    COLLECTION-3/GENERAL/FORESTRY/MOSAIC/mosaic_season
    COLLECTION-3/GENERAL/FORESTRY/MOSAIC/mosaic_year
  ─────────────────────────────────────────────────────────────────────────────
*/

// 🔁 REPLACE: Update to the GEE script URLs where you saved
// forestaciones/utils/constants.js and forestaciones/utils/functions.js.
var C = require('users/YOUR-GEE-USERNAME/YOUR-REPO:forestaciones/utils/constants.js');
var F = require('users/YOUR-GEE-USERNAME/YOUR-REPO:forestaciones/utils/functions.js');

// ── Script parameters ─────────────────────────────────────────────────────────
var roi      = C.roi.bounds();
var yearList = C.yearList;

// ── Year-invariant inputs ─────────────────────────────────────────────────────
var terrain = F.makeTerrain();
var seeds   = F.makeSeeds(C.snicParams);   // shared seed grid for both mosaics

// ── Build and export both mosaics per year ────────────────────────────────────
for (var i = 0; i < yearList.length; i++) {
  var year     = yearList[i];
  var poolHalf = C.poolHalfWidth[year] || 0;   // > 0 pools year±poolHalf

  // ── Season mosaic ───────────────────────────────────────────────────────────
  var seasons   = F.summarizeSeasons(roi, year, poolHalf);
  var obsCounts = F.seasonalCounts(roi, year, poolHalf);        // obs_v/o/p
  var waterCnts = F.seasonalWaterCounts(roi, year, poolHalf);   // water_v/o/p (QA)

  var seasonFull = F.addDeltas(F.addTexture(seasons))
    .select(C.bandSelect)
    .addBands(terrain);

  var mosaicSeason = F.applySNIC(seasonFull, C.snicParams, seeds)
    // .updateMask(F.seasonMask(seasons)) // Do not mask pixels with missing seasons
    .addBands(obsCounts)
    .addBands(waterCnts)
    .set('year', year)
    .set('pool_half_width', poolHalf)
    .set('mosaic_type', 'season')
    .set('system:time_start', ee.Date.fromYMD(year, 7, 1).millis());

  // ── Year mosaic ─────────────────────────────────────────────────────────────
  var yearSumm  = F.summarizeYear(roi, year, poolHalf);         // median/sd/min/max
  var yearObs   = F.yearCounts(roi, year, poolHalf);            // obs
  var yearWater = F.yearWaterCounts(roi, year, poolHalf);       // water (QA)

  var yearFull = F.addTextureYear(yearSumm)
    .select(C.bandSelectYear)     // drops NDVI; SNIC and RF share these inputs
    .addBands(terrain);

  var mosaicYear = F.applySNIC(yearFull, C.snicParams, seeds)
    .updateMask(F.yearMask(yearSumm))
    .addBands(yearObs)
    .addBands(yearWater)
    .set('year', year)
    .set('pool_half_width', poolHalf)
    .set('mosaic_type', 'year')
    .set('system:time_start', ee.Date.fromYMD(year, 7, 1).millis());

  // ── Export both ─────────────────────────────────────────────────────────────
  Export.image.toAsset({
    image:       mosaicSeason,
    description: 'mosaic_season_' + year,
    assetId:     C.mosaicSeasonDir + 'mosaic_season_' + year,
    region:      roi,
    crs:         C.crs,
    scale:       C.scale,
    maxPixels:   1e13,
    overwrite:   true
  });

  Export.image.toAsset({
    image:       mosaicYear,
    description: 'mosaic_year_' + year,
    assetId:     C.mosaicYearDir + 'mosaic_year_' + year,
    region:      roi,
    crs:         C.crs,
    scale:       C.scale,
    maxPixels:   1e13,
    overwrite:   true
  });
}
