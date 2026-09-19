/**
 * MapBiomas Argentina — Patagonia Collection 3
 * Shared filter functions for the classification post-processing pipeline
 * (used by workflow/06 through workflow/12).
 *
 * 🔁 REPLACE: Update the path below to the GEE script URL where you have
 * saved this file.
 *   var F = require('users/YOUR-GEE-USERNAME/YOUR-REPO:utils/functions.js');
 *   var filtered = F.spatialFilter(image, anos, 11);
 *
 * All functions expect a multi-band ee.Image where each band is named
 * 'classification_YEAR' (e.g. 'classification_2022').
 * They return an image with the same band naming convention.
 */

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Reassemble a multi-band image in strict chronological order.
 * Useful after filter functions that accumulate bands in a different order.
 */
var _reassemble = function(image, anoStrList) {
    var result;
    for (var i = 0; i < anoStrList.length; i++) {
        var b = image.select('classification_' + anoStrList[i]);
        if (i === 0) { result = b; } else { result = result.addBands(b); }
    }
    return result;
};

/** Classes to protect from replacement (water is always kept as-is). */
var _safeRemap = function(image, classes) {
    return image.remap(classes, classes);
};

// col-3 classes that can be used as replacement values
// (water class 33 is intentionally absent — it is never used to replace other classes)
var COL3_CLASSES = [3, 66, 6, 12, 11, 75, 63, 21, 9, 29, 25, 27, 34];

// ---------------------------------------------------------------------------
// Gap fill (Step 6)
// ---------------------------------------------------------------------------

/**
 * Fill masked pixels by propagating values from the nearest non-masked year,
 * first forward in time then backward.
 *
 * @param {ee.Image}  image     - multi-band classification image
 * @param {ee.List}   bandNames - ordered ee.List of band names (e.g. 'classification_1986')
 * @returns {ee.Image} gap-filled image with the same bands
 */
exports.gapFill = function(image, bandNames) {

    // Forward pass: carry each year's value into the next masked year
    var forward = bandNames.slice(1).iterate(function(bandName, prev) {
        var cur = image.select(ee.String(bandName));
        prev = ee.Image(prev);
        return cur.unmask(prev.select([0])).addBands(prev);
    }, ee.Image(image.select([bandNames.get(0)])));
    forward = ee.Image(forward);

    // Backward pass: carry the last year's value into earlier masked years
    var bandNamesRev = bandNames.reverse();
    var backward = bandNamesRev.slice(1).iterate(function(bandName, prev) {
        var cur = forward.select(ee.String(bandName));
        prev = ee.Image(prev);
        cur = cur.unmask(prev.select(prev.bandNames().length().subtract(1)));
        return prev.addBands(cur);
    }, ee.Image(forward.select([bandNamesRev.get(0)])));

    return ee.Image(backward).select(bandNames);
};

// ---------------------------------------------------------------------------
// Spatial filter (Steps 7 and 12)
// ---------------------------------------------------------------------------

/**
 * Replace small isolated patches with their focal mode (most common neighbour).
 * Patches smaller than minPixels are replaced; larger ones are kept.
 *
 * Computes connectedPixelCount internally — no _conn bands needed on input.
 *
 * @param {ee.Image}  image       - multi-band classification image
 * @param {Array}     anoStrList  - JS array of year strings to process, e.g. ['1986','1998',...]
 * @param {number}    minPixels   - max patch size to replace (default 11 ≈ 1 ha at 30 m)
 * @returns {ee.Image} spatially filtered image (same bands as input)
 */
exports.spatialFilter = function(image, anoStrList, minPixels) {
    minPixels = minPixels || 11;

    // Compute connected-pixel counts for all bands at once
    var conn = image.connectedPixelCount(100, true)
        .rename(anoStrList.map(function(y) { return 'classification_' + y + '_conn'; }));

    var result;
    for (var i = 0; i < anoStrList.length; i++) {
        var ano = anoStrList[i];
        var classband = image.select('classification_' + ano);
        var moda = classband.focal_mode(2, 'square', 'pixels')
            .updateMask(conn.select('classification_' + ano + '_conn').lte(minPixels));
        var out = classband.blend(moda);
        if (i === 0) { result = out; } else { result = result.addBands(out); }
    }
    return result;
};

// ---------------------------------------------------------------------------
// 3-year temporal filter (Step 8)
// ---------------------------------------------------------------------------

/**
 * Remove single-year anomalies.
 * Pattern: t-1 ≠ class  AND  t = class  AND  t+1 ≠ class
 * → replace t with the value at t-1 (must also be in COL3_CLASSES to be safe).
 *
 * Applied sequentially for each class so corrections compound correctly.
 *
 * @param {ee.Image}  image   - time-series image with bands 1998–2025
 * @param {Array}     classes - JS array of class codes to correct
 * @returns {ee.Image} corrected image
 */
exports.temporalFilter3yr = function(image, classes) {

    // Years processed newest→oldest; 2025 is the anchor end-point, 1998 is the start
    var anos = [
        2024,2023,2022,2021,2020,2019,2018,2017,2016,2015,2014,2013,
        2012,2011,2010,2009,2008,2007,2006,2005,2004,2003,2002,2001,2000,1999
    ];

    var applyOneClass = function(imagem, classe) {
        var out = imagem.select('classification_2025');
        for (var i = 0; i < anos.length; i++) {
            var t = anos[i];
            var mask = imagem.select('classification_'+(t+1)).neq(classe)
                .and(imagem.select('classification_'+t).eq(classe))
                .and(imagem.select('classification_'+(t-1)).neq(classe));
            // Replacement value = class at t-1, but only for allowed classes (no water)
            var repl = imagem.select('classification_'+(t-1))
                .remap(COL3_CLASSES, COL3_CLASSES)
                .updateMask(mask);
            out = out.addBands(
                imagem.select('classification_'+t).blend(repl.rename('classification_'+t))
            );
        }
        out = out.addBands(imagem.select('classification_1998'));
        return out;
    };

    var result = image;
    for (var c = 0; c < classes.length; c++) {
        result = applyOneClass(result, classes[c]);
    }
    return result;
};

// ---------------------------------------------------------------------------
// 4-year temporal filter (Step 9)
// ---------------------------------------------------------------------------

/**
 * Remove two-year anomalies (a 2-year island of `class` surrounded by non-class).
 * Pattern: t+1 ≠ class  AND  t = class  AND  t-1 = class  AND  t-2 ≠ class
 * → replace both t and t-1 with the value at t-2.
 *
 * To avoid double-processing the same positions, corrections are split into two
 * non-overlapping groups (even-anchored, odd-anchored) that are CHAINED:
 *   input → even-anchor corrections → odd-anchor corrections → output
 *
 * @param {ee.Image}  image       - time-series image with bands 1998–2025
 * @param {Array}     classes     - JS array of class codes to correct
 * @param {Array}     anoStrList  - ordered year strings for reassembly
 * @returns {ee.Image} corrected image
 */
exports.temporalFilter4yr = function(image, classes, anoStrList) {

    // Two non-overlapping groups; each corrects (ano, ano-1) without overlap
    var anosEven = [2024,2022,2020,2018,2016,2014,2012,2010,2008,2006,2004,2002,2000];
    var anosOdd  = [2023,2021,2019,2017,2015,2013,2011,2009,2007,2005,2003,2001];

    // Build an image that applies 4-year corrections for one class, one group
    var applyGroup = function(imagem, classe, anosGroup, initBands, endBands) {
        var out = initBands.reduce(function(acc, yr) {
            return acc.addBands(imagem.select('classification_'+yr));
        }, imagem.select('classification_2025'));

        for (var i = 0; i < anosGroup.length; i++) {
            var t = anosGroup[i];
            var mask = imagem.select('classification_'+(t+1)).neq(classe)
                .and(imagem.select('classification_'+t).eq(classe))
                .and(imagem.select('classification_'+(t-1)).eq(classe))
                .and(imagem.select('classification_'+(t-2)).neq(classe));
            var repl = imagem.select('classification_'+(t-2))
                .remap(COL3_CLASSES, COL3_CLASSES)
                .updateMask(mask);
            out = out.addBands(
                imagem.select('classification_'+t).blend(repl.rename('classification_'+t))
            );
            out = out.addBands(
                imagem.select('classification_'+(t-1)).blend(repl.rename('classification_'+(t-1)))
            );
        }
        endBands.forEach(function(yr) {
            out = out.addBands(imagem.select('classification_'+yr));
        });
        return out;
    };

    var applyOneClass = function(imagem, classe) {
        // Even-anchor pass: corrects pairs (2024,2023), (2022,2021), ..., (2000,1999)
        // initBands before loop = [2025]; end = [1998]
        var afterEven = applyGroup(imagem, classe, anosEven, [], [1998]);
        afterEven = _reassemble(afterEven, anoStrList);

        // Odd-anchor pass: corrects pairs (2023,2022), (2021,2020), ..., (2001,2000)
        // initBands before loop = [2025, 2024]; end = [1999, 1998]
        var afterOdd = applyGroup(afterEven, classe, anosOdd, [2024], [1999, 1998]);
        afterOdd = _reassemble(afterOdd, anoStrList);
        return afterOdd;
    };

    var result = image;
    for (var c = 0; c < classes.length; c++) {
        result = applyOneClass(result, classes[c]);
    }
    return result;
};

// ---------------------------------------------------------------------------
// 5-year temporal filter (Step 10)
// ---------------------------------------------------------------------------

/**
 * Remove three-year anomalies (a 3-year island of `class` surrounded by non-class).
 * Pattern: t+1 ≠ class  AND  t,t-1,t-2 = class  AND  t-3 ≠ class
 * → replace t, t-1, t-2 with the value at t-3.
 *
 * Three non-overlapping groups are CHAINED:
 *   input → group1 → group2 → group3 → output
 *
 * @param {ee.Image}  image       - time-series image with bands 1998–2025
 * @param {Array}     classes     - JS array of class codes to correct
 * @param {Array}     anoStrList  - ordered year strings for reassembly
 * @returns {ee.Image} corrected image
 */
exports.temporalFilter5yr = function(image, classes, anoStrList) {

    // Three non-overlapping groups (step=3), covering all year positions
    var group1 = [2023,2020,2017,2014,2011,2008,2005,2002]; // corrects (t, t-1, t-2): (2023-2021), (2020-2018), ...
    var group2 = [2022,2019,2016,2013,2010,2007,2004,2001]; // corrects (2022-2020), (2019-2017), ...
    var group3 = [2024,2021,2018,2015,2012,2009,2006,2003]; // corrects (2024-2022), (2021-2019), ...

    var applyGroup5 = function(imagem, classe, anosGroup, initBands, endBands) {
        var out = initBands.reduce(function(acc, yr) {
            return acc.addBands(imagem.select('classification_'+yr));
        }, imagem.select('classification_2025'));

        for (var i = 0; i < anosGroup.length; i++) {
            var t = anosGroup[i];
            var mask = imagem.select('classification_'+(t+1)).neq(classe)
                .and(imagem.select('classification_'+t).eq(classe))
                .and(imagem.select('classification_'+(t-1)).eq(classe))
                .and(imagem.select('classification_'+(t-2)).eq(classe))
                .and(imagem.select('classification_'+(t-3)).neq(classe));
            var repl = imagem.select('classification_'+(t-3))
                .remap(COL3_CLASSES, COL3_CLASSES)
                .updateMask(mask);
            out = out.addBands(imagem.select('classification_'+t)
                .blend(repl.rename('classification_'+t)));
            out = out.addBands(imagem.select('classification_'+(t-1))
                .blend(repl.rename('classification_'+(t-1))));
            out = out.addBands(imagem.select('classification_'+(t-2))
                .blend(repl.rename('classification_'+(t-2))));
        }
        endBands.forEach(function(yr) {
            out = out.addBands(imagem.select('classification_'+yr));
        });
        return out;
    };

    var applyOneClass = function(imagem, classe) {
        // Group 1: initBands=[2025,2024]; endBands=[2001,2000,1999,1998]
        var after1 = applyGroup5(imagem, classe, group1, [2024], [2001,2000,1999,1998]);
        after1 = _reassemble(after1, anoStrList);

        // Group 2: initBands=[2025,2024,2023]; endBands=[2000,1999,1998]
        var after2 = applyGroup5(after1, classe, group2, [2024,2023], [2000,1999,1998]);
        after2 = _reassemble(after2, anoStrList);

        // Group 3: initBands=[2025]; endBands=[2002,2001,2000,1999,1998]
        var after3 = applyGroup5(after2, classe, group3, [], [2002,2001,2000,1999,1998]);
        after3 = _reassemble(after3, anoStrList);
        return after3;
    };

    var result = image;
    for (var c = 0; c < classes.length; c++) {
        result = applyOneClass(result, classes[c]);
    }
    return result;
};

// ---------------------------------------------------------------------------
// First and last year correction (Step 11)
// ---------------------------------------------------------------------------

/**
 * Fix anomalies at the temporal boundaries of the series.
 *
 * First year (1998): if 1998 ≠ class but 1999 = class and 2000 = class → set 1998 = class
 * Last year  (2025): if 2023 = class and 2024 = class but 2025 ≠ class → set 2025 = class
 *
 * @param {ee.Image}  image        - time-series image with bands 1998–2025
 * @param {Array}     classesFirst - classes to fix at 1998
 * @param {Array}     classesLast  - classes to fix at 2025
 * @param {Array}     anoStrList   - ordered year strings for band assembly
 * @returns {ee.Image} corrected image (same bands as input)
 */
exports.firstLastYearFix = function(image, classesFirst, classesLast, anoStrList) {

    var midBands = anoStrList.slice(1, anoStrList.length - 1); // 1999 … 2024

    var fixFirst = function(imagem, classe) {
        var mask = imagem.select('classification_1998').neq(classe)
            .and(imagem.select('classification_1999').eq(classe))
            .and(imagem.select('classification_2000').eq(classe));
        var corrected98 = imagem.select('classification_1998')
            .where(mask, classe);
        var out = corrected98;
        midBands.forEach(function(yr) {
            out = out.addBands(imagem.select('classification_' + yr));
        });
        out = out.addBands(imagem.select('classification_2025'));
        return _reassemble(out, anoStrList);
    };

    var fixLast = function(imagem, classe) {
        var mask = imagem.select('classification_2023').eq(classe)
            .and(imagem.select('classification_2024').eq(classe))
            .and(imagem.select('classification_2025').neq(classe));
        var corrected25 = imagem.select('classification_2025')
            .where(mask, classe);
        var out = imagem.select('classification_1998');
        midBands.forEach(function(yr) {
            out = out.addBands(imagem.select('classification_' + yr));
        });
        out = out.addBands(corrected25);
        return _reassemble(out, anoStrList);
    };

    var result = image;
    for (var c = 0; c < classesFirst.length; c++) {
        result = fixFirst(result, classesFirst[c]);
    }
    for (var c = 0; c < classesLast.length; c++) {
        result = fixLast(result, classesLast[c]);
    }
    return result;
};
