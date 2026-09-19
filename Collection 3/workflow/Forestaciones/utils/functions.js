/*
  functions — Landsat preprocessing and forestry feature extraction.
  ─────────────────────────────────────────────────────────────────────────────
  🔁 REPLACE: Update the path below to the GEE script URL where you have
  saved this file.
    var F = require('users/YOUR-GEE-USERNAME/YOUR-REPO:forestaciones/utils/functions.js');
  ─────────────────────────────────────────────────────────────────────────────
*/

// ── Make terrain image (elevation and slope) ─────────────────────────────────

// FABDEM (Forest And Buildings removed Copernicus DEM) is a global
// bare-earth DEM that removes building and vegetation bias.
// Dataset: projects/sat-io/open-datasets/FABDEM
function makeTerrain() {
  // 🔁 REPLACE: Update to the GEE script URL where you saved constants.js.
  var C = require('users/YOUR-GEE-USERNAME/YOUR-REPO:forestaciones/utils/constants.js');

  // Reproject before slope: .mosaic() defaults to 1-degree WGS84, making
  // ee.Terrain.slope() return near-zero values everywhere.
  var fabdem = ee.ImageCollection('projects/sat-io/open-datasets/FABDEM')
    .mosaic()
    .rename('elevation')
    .reproject({crs: C.crs, scale: C.scale});

  var slope = ee.Terrain.slope(fabdem).rename('slope');

  return fabdem.addBands(slope);
}

// ── Harmonization coefficients (Roy et al. 2016): ETM+ scaled to OLI ─────────
var coefficients = {
  slopes: ee.Image.constant([0.8474, 0.8483, 0.9047, 0.8462, 0.8937, 0.9071]),
  itcps:  ee.Image.constant([0.0003, 0.0088, 0.0061, 0.0412, 0.0254, 0.0172])
};

var optBandNames = ['blue', 'green', 'red', 'nir', 'swir1', 'swir2'];

// ── Seasonal feature layout ─────────────────────────────────────────────────
// Within-year date windows. Shared by summarizeSeasons and seasonalCounts.
var SEASONS = [
  {suffix: '_v', from: '-01-01', to: '-04-01'},  // verano
  {suffix: '_o', from: '-04-01', to: '-07-01'},  // otoño
  {suffix: '_p', from: '-08-15', to: '-12-22'}   // primavera
];


// Per-image bands produced before seasonal suffixing.
var BASE_BANDS = ['blue', 'green', 'red', 'nir', 'swir1', 'swir2', 'ndvi', 'nirv', 'evi2', 'ndmi'];

// Inclusive client-side list of years [year-half … year+half].
function poolYears(year, half) {
  var years = [];
  for (var y = year - half; y <= year + half; y++) { years.push(y); }
  return years;
}

function renameL5L7(img) {
  return img.select(
    ['SR_B1', 'SR_B2', 'SR_B3', 'SR_B4', 'SR_B5', 'SR_B7', 'QA_PIXEL'],
    ['blue',  'green', 'red',   'nir',   'swir1', 'swir2', 'QA_PIXEL']
  );
}

function renameL8L9(img) {
  return img.select(
    ['SR_B2', 'SR_B3', 'SR_B4', 'SR_B5', 'SR_B6', 'SR_B7', 'QA_PIXEL'],
    ['blue',  'green', 'red',   'nir',   'swir1', 'swir2', 'QA_PIXEL']
  );
}

// ── Quality mask ──────────────────────────────────────────────────────────────
// Masks dilated cloud (1), cirrus (2), cloud (3), shadow (4), snow (5).
// Cirrus bit added to the standard MapBiomas mask following Lencinas (2025).
// Water (bit 7) is deliberately NOT masked: the RF is multiclass (water /
// non-woody / woody / plantation), so water observations must survive to the
// features. Water prevalence is recorded separately as QA by seasonalWaterCounts.
function maskq(img) {
  var qa = img.select('QA_PIXEL');
  var badPixels = qa.bitwiseAnd(1 << 1)   // dilated cloud
    .or(qa.bitwiseAnd(1 << 2))            // cirrus
    .or(qa.bitwiseAnd(1 << 3))            // cloud
    .or(qa.bitwiseAnd(1 << 4))            // shadow
    .or(qa.bitwiseAnd(1 << 5));           // snow
  return img.updateMask(badPixels.not());
}

// ── Scaling and harmonization ─────────────────────────────────────────────────
function harmonizeETM(img) {
  var orig = img;
  img = renameL5L7(img).select(optBandNames)
    .multiply(0.0000275).add(-0.2)
    .multiply(coefficients.slopes)
    .add(coefficients.itcps)
    .toFloat();
  return img.addBands(orig.select('QA_PIXEL'))
            .copyProperties(orig, orig.propertyNames());
}

function prepOLI(img) {
  var orig = img;
  img = renameL8L9(img).select(optBandNames)
    .multiply(0.0000275).add(-0.2)
    .toFloat();
  return img.addBands(orig.select('QA_PIXEL'))
            .copyProperties(orig, orig.propertyNames());
}

// ── getLandsatRaw ───────────────────────────────────────────────────────────
// Quality-masked, harmonized Landsat C2 SR (L5 + L7 + L8 + L9), keeping QA_PIXEL
// alongside the optical bands so callers can read flags (e.g. water) on the same
// cloud-masked observations. All sensors renamed to blue/green/red/nir/swir1/swir2.
function getLandsatRaw(roi, startDate, endDate) {
  var colFilter = ee.Filter.and(
    ee.Filter.bounds(roi),
    ee.Filter.date(startDate, endDate)
  );
  var ls5 = ee.ImageCollection('LANDSAT/LT05/C02/T1_L2').filter(colFilter).map(maskq).map(harmonizeETM);
  var ls7 = ee.ImageCollection('LANDSAT/LE07/C02/T1_L2').filter(colFilter).map(maskq).map(harmonizeETM);
  var ls8 = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2').filter(colFilter).map(maskq).map(prepOLI);
  var ls9 = ee.ImageCollection('LANDSAT/LC09/C02/T1_L2').filter(colFilter).map(maskq).map(prepOLI);
  return ls5.merge(ls7).merge(ls8).merge(ls9).select(optBandNames.concat(['QA_PIXEL']));
}

// ── getLandsat ────────────────────────────────────────────────────────────────
// As getLandsatRaw, but optical bands only — the default feature-building source.
function getLandsat(roi, startDate, endDate) {
  return getLandsatRaw(roi, startDate, endDate).select(optBandNames);
}

// ── addForestryIndices ────────────────────────────────────────────────────────
// Adds NDVI, NIRv, EVI2, and NDMI to a single Landsat image.
// Apply to a collection with: landsatCol.map(F.addForestryIndices)
function addForestryIndices(img) {
  var ndvi = img.normalizedDifference(['nir', 'red']).rename('ndvi');
  var nirv = ndvi.multiply(img.select('nir')).rename('nirv');
  var evi2 = img.expression('2.5 * (N - R) / (N + 2.4 * R + 1)', {
    'N': img.select('nir'),
    'R': img.select('red')
  }).rename('evi2');
  var ndmi = img.normalizedDifference(['nir', 'swir1']).rename('ndmi');
  return img.addBands([ndvi, nirv, evi2, ndmi]);
}

// ── summarizeSeasons ──────────────────────────────────────────────────────────
// Collapses an annual ImageCollection into a single image of seasonal features.
// Median-last: indices are computed per image first, then seasonal medians.
// Output bands carry suffix: _v (verano), _o (otoño), _p (primavera) — 30 bands.
//
// poolHalf widens the median window: when > 0, each season pools observations
// from year±poolHalf (e.g. poolHalf=1 → [year-1, year, year+1]). Use this only
// for data-starved baseline years where a single year has too few clear scenes
// to build a stable median; for those years the cross-year blend is negligible.
function summarizeSeasons(roi, year, poolHalf) {
  poolHalf = poolHalf || 0;
  var years = poolYears(year, poolHalf);

  var seasonImgs = SEASONS.map(function(s) {
    // Merge this season's indexed images across all pooled years, then median.
    var cols = years.map(function(y) {
      return getLandsat(roi, y + s.from, y + s.to).map(addForestryIndices);
    });
    var merged = cols.reduce(function(a, b) { return a.merge(b); });
    return merged.median().rename(BASE_BANDS.map(function(b) { return b + s.suffix; }));
  });

  return ee.Image.cat(seasonImgs);
}

// ── seasonalCounts ──────────────────────────────────────────────────────────
// Per-season count of valid (unmasked) observations: obs_v, obs_o, obs_p.
// All optical bands share one mask (maskq), so counting a single band per
// season is representative. Unmasked (0 where no data) so the QA layer exists
// everywhere — including pixels the final mosaic masks out.
// poolHalf matches summarizeSeasons: counts reflect the same pooled window.
function seasonalCounts(roi, year, poolHalf) {
  poolHalf = poolHalf || 0;
  var years = poolYears(year, poolHalf);

  var counts = SEASONS.map(function(s) {
    var cols = years.map(function(y) {
      return getLandsat(roi, y + s.from, y + s.to);
    });
    var merged = cols.reduce(function(a, b) { return a.merge(b); });
    return merged.select('blue').count().unmask(0).rename('obs' + s.suffix);
  });

  return ee.Image.cat(counts).toUint8();
}

// ── summarizeYear ─────────────────────────────────────────────────────────────
// Year-long alternative to summarizeSeasons for pixel-years where some season has
// no clear data (chiefly the data-starved 1986/1998/1999 over large areas). Instead
// of per-season medians it pools every clear observation of the whole calendar year
// and reduces each band to four metrics: median, sd (stdDev), min, max — 40 bands
// (4 × 10 BASE_BANDS). Median-last: indices are computed per image first. NDVI is
// dropped later by C.bandSelectYear (replaced by NIRv), mirroring the season mosaic.
//
// We keep raw min/max (not soft min/max): soft extremes guard against outliers when
// data is dense, but here data is sparse, so raw min/max rarely pick an outlier and
// carry real seasonal range. The sd/min/max bands ride into the RF unconditionally;
// where obs are too few they go degenerate (sd→0, min=max=median) and the RF simply
// gains nothing from them.
//
// poolHalf widens the window exactly as in summarizeSeasons (year±poolHalf).
function summarizeYear(roi, year, poolHalf) {
  poolHalf = poolHalf || 0;
  var years = poolYears(year, poolHalf);

  var cols = years.map(function(y) {
    return getLandsat(roi, y + '-01-01', (y + 1) + '-01-01').map(addForestryIndices);
  });
  var merged = cols.reduce(function(a, b) { return a.merge(b); });

  var reducer = ee.Reducer.median()
    .combine({reducer2: ee.Reducer.stdDev(), sharedInputs: true})
    .combine({reducer2: ee.Reducer.min(),    sharedInputs: true})
    .combine({reducer2: ee.Reducer.max(),    sharedInputs: true});

  // Reducer suffixes bands as <band>_median/_stdDev/_min/_max; rename _stdDev → _sd.
  var summ = merged.select(BASE_BANDS).reduce(reducer);
  return summ.rename(summ.bandNames().map(function(b) {
    return ee.String(b).replace('_stdDev$', '_sd');
  }));
}

// ── yearCounts ────────────────────────────────────────────────────────────────
// Count of valid (unmasked) observations over the whole calendar year: obs.
// Year-long analogue of seasonalCounts. Unmasked (0 where no data) so the QA layer
// exists everywhere. poolHalf matches summarizeYear. Quality-only — a provenance /
// support flag for the whole-year metrics; not an RF predictor.
function yearCounts(roi, year, poolHalf) {
  poolHalf = poolHalf || 0;
  var years = poolYears(year, poolHalf);

  var cols = years.map(function(y) {
    return getLandsat(roi, y + '-01-01', (y + 1) + '-01-01');
  });
  var merged = cols.reduce(function(a, b) { return a.merge(b); });

  return merged.select('blue').count().unmask(0).rename('obs').toUint8();
}

// ── yearWaterCounts ───────────────────────────────────────────────────────────
// Count of CLEAR observations flagged as water (QA_PIXEL bit 7) over the whole
// calendar year: water. Year-long analogue of seasonalWaterCounts; quality-only.
// Unmasked (0 where no data). poolHalf matches summarizeYear.
function yearWaterCounts(roi, year, poolHalf) {
  poolHalf = poolHalf || 0;
  var years = poolYears(year, poolHalf);

  var cols = years.map(function(y) {
    return getLandsatRaw(roi, y + '-01-01', (y + 1) + '-01-01');
  });
  var merged = cols.reduce(function(a, b) { return a.merge(b); });

  var waterFlag = merged.map(function(img) {
    return img.select('QA_PIXEL').bitwiseAnd(1 << 7).neq(0).rename('water');
  });
  return waterFlag.sum().unmask(0).rename('water').toUint8();
}

// ── yearMask ──────────────────────────────────────────────────────────────────
// Validity mask for the year mosaic: a pixel survives if it has any clear
// observation (the median exists). blue_median is representative since all optical
// bands share the same per-observation mask.
function yearMask(stack) {
  return stack.select('blue_median').mask();
}

// ── seasonalWaterCounts ───────────────────────────────────────────────────────
// Per-season count of CLEAR observations flagged as water (QA_PIXEL bit 7):
// water_v, water_o, water_p. Water is no longer cloud-masked (see maskq), so a
// water flag rides on every clear observation; here we sum those flags per
// season. Quality-only — not fed to the RF — but lets downstream form a water
// fraction (e.g. water_o / obs_o) to flag persistently/seasonally flooded pixels.
// Unmasked (0 where no data). poolHalf matches summarizeSeasons / seasonalCounts.
function seasonalWaterCounts(roi, year, poolHalf) {
  poolHalf = poolHalf || 0;
  var years = poolYears(year, poolHalf);

  var counts = SEASONS.map(function(s) {
    var cols = years.map(function(y) {
      return getLandsatRaw(roi, y + s.from, y + s.to);
    });
    var merged = cols.reduce(function(a, b) { return a.merge(b); });
    // 1 where a clear observation is water, 0 where clear and not water, masked
    // where cloudy — so .sum() counts only clear water observations.
    var waterFlag = merged.map(function(img) {
      return img.select('QA_PIXEL').bitwiseAnd(1 << 7).neq(0).rename('water');
    });
    return waterFlag.sum().unmask(0).rename('water' + s.suffix);
  });

  return ee.Image.cat(counts).toUint8();
}

// ── seasonMask ────────────────────────────────────────────────────────────────
// Validity mask for the final mosaic: a pixel survives only if ALL three seasons
// have data (after gap-fill). Required because bandSelect keeps otoño optical and
// the _vo deltas, so a missing season would otherwise be zero-laundered by SNIC.
// Optical bands share a per-season mask, so blue_* is representative.
function seasonMask(stack) {
  return stack.select('blue_v').mask()
    .and(stack.select('blue_o').mask())
    .and(stack.select('blue_p').mask());
}

// ── addTexture ────────────────────────────────────────────────────────────────
// Adds 12 GLCM texture bands computed on NIRv for verano and primavera.
// Metrics: asm, contrast, corr, ent, idm, var  (6 × 2 seasons).
function addTexture(img) {
  var metrics = ['asm', 'contrast', 'corr', 'ent', 'idm', 'var'];

  var texV = img.select('nirv_v')
               .unitScale(0, 0.4).multiply(255).toByte()
               .glcmTexture({size: 2})
               .select(metrics.map(function(m) { return 'nirv_v_' + m; }));

  var texP = img.select('nirv_p')
               .unitScale(0, 0.4).multiply(255).toByte()
               .glcmTexture({size: 2})
               .select(metrics.map(function(m) { return 'nirv_p_' + m; }));

  return img.addBands(texV).addBands(texP);
}

// ── addTextureYear ────────────────────────────────────────────────────────────
// Year-mosaic analogue of addTexture: 6 GLCM texture bands computed on the annual
// median NIRv (nirv_median). The note requires texture-on-median bands to be kept.
// Same metrics and scaling as addTexture; one season's worth (the whole year).
function addTextureYear(img) {
  var metrics = ['asm', 'contrast', 'corr', 'ent', 'idm', 'var'];

  var tex = img.select('nirv_median')
              .unitScale(0, 0.4).multiply(255).toByte()
              .glcmTexture({size: 2})
              .select(metrics.map(function(m) { return 'nirv_median_' + m; }));

  return img.addBands(tex);
}

// ── addDeltas ─────────────────────────────────────────────────────────────────
// Adds season-to-season differences for EVI2 and NDMI.
// _vp: verano − primavera  |  _vo: verano − otoño
function addDeltas(img) {
  var deltaEvi2Vp = img.select('evi2_v').subtract(img.select('evi2_p')).rename('delta_evi2_vp');
  var deltaNdmiVp = img.select('ndmi_v').subtract(img.select('ndmi_p')).rename('delta_ndmi_vp');
  var deltaEvi2Vo = img.select('evi2_v').subtract(img.select('evi2_o')).rename('delta_evi2_vo');
  var deltaNdmiVo = img.select('ndmi_v').subtract(img.select('ndmi_o')).rename('delta_ndmi_vo');
  return img.addBands([deltaEvi2Vp, deltaNdmiVp, deltaEvi2Vo, deltaNdmiVo]);
}

// ── makeSeeds ─────────────────────────────────────────────────────────────────
// Builds the SNIC seed grid explicitly so the season and year mosaics segment from
// the SAME seeds (the note requires one shared seed layer). seedGrid spacing equals
// SNIC's `size`; the grid is data-independent and year-invariant, so it is built
// once and passed to both applySNIC calls.
function makeSeeds(params) {
  return ee.Algorithms.Image.Segmentation.seedGrid(params.size);
}

// ── applySNIC ─────────────────────────────────────────────────────────────────
// Segments img into SNIC objects and returns segment-mean bands + clusters.
// params: {size, compactness, connectivity, neighborhoodSize} — use C.snicParams.
// seeds (optional): a shared seed image from makeSeeds; when omitted SNIC seeds from
// `size` internally. It renames bands to remove the _mean suffix.
function applySNIC(img, params, seeds) {
  var snic = ee.Algorithms.Image.Segmentation.SNIC({
    image:            img,
    size:             params.size,
    compactness:      params.compactness,
    connectivity:     params.connectivity,
    neighborhoodSize: params.neighborhoodSize,
    seeds:            seeds || null
  });

  var meanBands = snic.select(['.*_mean']);
  var renamed   = meanBands.rename(
    meanBands.bandNames().map(function(b) {
      return ee.String(b).replace('_mean$', '');
    })
  );

  return renamed.addBands(snic.select('clusters'));
}

// ═══════════════════════════════════════════════════════════════════════════════
//  Random Forest classification (stage 02-rf_prediction)
// ═══════════════════════════════════════════════════════════════════════════════

// ── trainingSamples ─────────────────────────────────────────────────────────────
// Labelled training points for one year: plantation (class 9 → 1) merged with the
// mbclass set (class 2/3/4, used every year). Plantation source by year:
//   1986      → forestry_samples_1986
//   1998–2024 → forestry_all_samples_years filtered to yr_Y==1
//   >2024     → falls back to yr_2024 (no yr_2025 column; the loop passes labelYear,
//               so 2025 reuses the 2024 labels). yr_Y==0 points are dropped — before
//               or after planting their true class is unknown.
function trainingSamples(year) {
  // 🔁 REPLACE: Update to the GEE script URL where you saved constants.js.
  var C = require('users/YOUR-GEE-USERNAME/YOUR-REPO:forestaciones/utils/constants.js');
  var plantation;
  if (year === 1986) {
    plantation = ee.FeatureCollection(C.forestrySamples1986);
  } else {
    var yrCol  = 'yr_' + (year <= 2024 ? year : 2024);
    plantation = ee.FeatureCollection(C.forestrySamplesYears).filter(ee.Filter.eq(yrCol, 1));
  }
  plantation = plantation.map(function(f) { return f.set('class', C.classCodes.plantation); });
  return plantation.merge(ee.FeatureCollection(C.mbclassSamples));
}

// ── rfExtract ───────────────────────────────────────────────────────────────────
// Sample the mosaic at the training points, keeping the 'class' label. ALL mosaic
// bands become feature properties — predictors AND QA (clusters, obs_*, water_*) — so
// callers can filter on QA (see filterCompleteSeasons) before training; the RF uses
// only the bands listed in inputProperties.
function rfExtract(mosaic, samples, scale) {
  return mosaic.sampleRegions({
    collection: samples,
    properties: ['class'],
    scale:      scale,
    tileScale:  4
  });
}

// ── filterCompleteSeasons ─────────────────────────────────────────────────────────
// Keep only extracted points with at least one observation in EVERY season
// (obs_v/o/p > 0) — the season_full model's training set. The obs_* counts arrive as
// feature properties from rfExtract.
function filterCompleteSeasons(training) {
  return training
    .filter(ee.Filter.gt('obs_v', 0))
    .filter(ee.Filter.gt('obs_o', 0))
    .filter(ee.Filter.gt('obs_p', 0));
}

// ── balanceConfusable ──────────────────────────────────────────────────────────────
// Balance ONLY the confusable pair — class 1 (plantation) vs 2 (woody) — so the larger/
// smaller count ratio ≤ maxRatio. Both classes are capped at floor(maxRatio·min(n1,n2))
// with a seeded random subset, so the smaller class (shorter than the cap) survives
// whole and only the larger is downsampled. Classes 3 (other/herb) and 4 (water) are
// left at full size: plantation is not confused with them, so trimming them would only
// discard useful boundary samples. Run on the EXTRACTED set, so each of the three
// datasets is balanced on its own realised counts (they differ with seasonal missingness).
function balanceConfusable(training, maxRatio, seed) {
  var c1   = training.filter(ee.Filter.eq('class', 1));
  var c2   = training.filter(ee.Filter.eq('class', 2));
  var rest = training.filter(ee.Filter.inList('class', [1, 2]).not());
  var cap  = c1.size().min(c2.size()).multiply(maxRatio).floor();
  return c1.randomColumn('rnd', seed).limit(cap, 'rnd')
    .merge(c2.randomColumn('rnd', seed).limit(cap, 'rnd'))
    .merge(rest);
}

// ── trainRF ──────────────────────────────────────────────────────────────────────
// Fit a smileRandomForest from parameters pinned in rfParams. Positional signature:
// (numberOfTrees, variablesPerSplit, minLeafPopulation, bagFraction, maxNodes, seed);
// null = library default (variablesPerSplit → sqrt(#bands), maxNodes → unlimited).
function trainRF(training, predictors, rfParams) {
  return ee.Classifier.smileRandomForest(
    rfParams.numberOfTrees, rfParams.variablesPerSplit, rfParams.minLeafPopulation,
    rfParams.bagFraction, rfParams.maxNodes, rfParams.seed
  ).train({
    features:        training,
    classProperty:   'class',
    inputProperties: predictors
  });
}

// ── classifyRF ───────────────────────────────────────────────────────────────────
// Classify an image with a trained RF, returning a single uint8 'class' band.
function classifyRF(mosaic, classifier, predictors) {
  return mosaic.select(predictors).classify(classifier).rename('class').toUint8();
}

// ── classCounts ──────────────────────────────────────────────────────────────────
// Realised per-class training count (n1..n4) + n_total as a Dictionary, to attach as
// quality metadata so under-supported predictions can be filtered downstream. Keys are
// the integer class codes as strings.
function classCounts(training) {
  var hist = ee.Dictionary(training.aggregate_histogram('class'));
  return ee.Dictionary({
    n1:      hist.get('1', 0),
    n2:      hist.get('2', 0),
    n3:      hist.get('3', 0),
    n4:      hist.get('4', 0),
    n_total: training.size()
  });
}

// ── Exports ───────────────────────────────────────────────────────────────────
exports = {
  makeTerrain:         makeTerrain,
  getLandsat:          getLandsat,
  addForestryIndices:  addForestryIndices,
  summarizeSeasons:    summarizeSeasons,
  seasonalCounts:      seasonalCounts,
  seasonalWaterCounts: seasonalWaterCounts,
  seasonMask:          seasonMask,
  summarizeYear:       summarizeYear,
  yearCounts:          yearCounts,
  yearWaterCounts:     yearWaterCounts,
  yearMask:            yearMask,
  addTexture:          addTexture,
  addTextureYear:      addTextureYear,
  addDeltas:           addDeltas,
  makeSeeds:           makeSeeds,
  applySNIC:           applySNIC,
  trainingSamples:       trainingSamples,
  rfExtract:             rfExtract,
  filterCompleteSeasons: filterCompleteSeasons,
  balanceConfusable:     balanceConfusable,
  trainRF:               trainRF,
  classifyRF:            classifyRF,
  classCounts:           classCounts
};
