// ============================================================
// Patagonia Collection 3 | Script 06 — Zone Integration & Gap Fill
// ============================================================
//
// DESCRIPTION:
//   Combines the 13 per-zone classifications (script 05 output) into a
//   single Patagonia-wide multi-year classification, resolving overlaps
//   at zone boundaries by preferring the 5 km-buffered mosaic and falling
//   back to the unbuffered one, then fills any remaining temporal gaps
//   (years/pixels where no zone provided a value) by propagating the
//   nearest available year forward then backward.
//
// METHODOLOGY:
//   1. Load all 13 zones' classification images.
//   2. Build two mosaics: `integracion` (zones clipped to their
//      unbuffered boundary, combined with `.min()`) and `integracionBu5k`
//      (same, but clipped to a 5 km-buffered boundary). Blend the
//      buffered version over the unbuffered one to close small gaps at
//      zone edges.
//   3. Reassemble the per-year bands into `class_outTotal`.
//   4. Gap-fill: for each year band, determine (via a band-name
//      occurrence histogram) whether the band is genuinely present;
//      missing bands become fully masked placeholders. Then propagate
//      values forward (oldest→newest) then backward (newest→oldest) to
//      fill masked pixels/years.
//   5. Add a `_conn` (connected pixel count) band per year, used by the
//      next step's spatial filter.
//   6. Export the integrated, gap-filled, connectivity-annotated stack.
//
// INPUT:
//   - Per-zone classification images (script 05 output), one per zone
//     (1–13).
//   - Zones FeatureCollection, unbuffered and pre-buffered-5km versions.
//
// OUTPUT:
//   - Patagonia-wide multi-year image, one `classification_<year>` band
//     plus one `classification_<year>_conn` band per year. Exported as
//     `PAT-INTEGRACION_GapFill-v<version.output>`.
//
// PREVIOUS STEP: 05-additional-points.js (produces the 13 per-zone
//                classifications integrated here)
// NEXT STEP:     07-spatial-filter.js (uses the `_conn` bands produced
//                here to remove small isolated patches)
//
// AUTHORS: MapBiomas Argentina — Patagonia team
// ============================================================


// ============================================================
// SECTION 1 — CONFIGURATION PARAMETERS
// ============================================================
var version = {
  'input':'2',
  'output': '2',
};

// Years present in the classification stack: 1986 plus every year 1998–2025.
var years = [
    1986, 1998, 1999, 2000,
    2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008,
    2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016,
    2017, 2018, 2019, 2020,  2021, 2022, 2023, 2024, 2025
    ];


// ============================================================
// SECTION 2 — STUDY AREA
// ============================================================
// 🔁 REPLACE: Export region — a broad bounding box covering the whole
// Patagonia study area (Argentina + Chile southern cone). Update to your
// own area of interest.
var AExp =
    ee.Geometry.Polygon(
        [[[-73.94774569722442, -35.58687016635481],
          [-73.94774569722442, -55.36733666123653],
          [-57.24852694722442, -55.36733666123653],
          [-57.24852694722442, -35.58687016635481]]], null, false);


// ============================================================
// SECTION 3 — INPUT DATA
// ============================================================
// 🔁 REPLACE: Zones FeatureCollection (13 Patagonia zones, unbuffered).
var Zonas = ee.FeatureCollection("projects/YOUR-PROJECT/assets/ANCILLARY_DATA/VECTOR/PAT/Zonificacion-PAT");
// 🔁 REPLACE: Zones FeatureCollection, pre-buffered 5 km.
var assetRegions = "projects/YOUR-PROJECT/assets/ANCILLARY_DATA/VECTOR/PAT/ZonificacionesPatagonia_Buffer5km";

var ZonaBuf50 = Zonas.map(function(f){return f.buffer(30);});
var regions = ee.FeatureCollection(ZonaBuf50);
var regionsBu5k = ee.FeatureCollection(assetRegions);

// 🔁 REPLACE: Per-zone classification images (script 05 output). All 13
// share this same base path — update the prefix to your own asset folder.
var ClasZ1 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-1-v"+version.input),
    ClasZ2 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-2-v"+version.input),
    ClasZ3 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-3-v"+version.input),
    ClasZ4 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-4-v"+version.input),
    ClasZ5 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-5-v"+version.input),
    ClasZ6 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-6-v"+version.input),
    ClasZ7 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-7-v"+version.input),
    ClasZ8 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-8-v"+version.input),
    ClasZ9 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-9-v"+version.input),
    ClasZ10 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-10-v"+version.input),
    ClasZ11 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-11-v"+version.input),
    ClasZ12 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-12-v"+version.input),
    ClasZ13 = ee.Image("projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-ClassComplement-REGION-13-v"+version.input);


// ============================================================
// SECTION 4 — ZONE MOSAIC (unbuffered + 5km-buffered, blended)
// ============================================================
var integracion = ee.ImageCollection([
  ClasZ1.clip(regions.filter(ee.Filter.eq('Id',1))),
  ClasZ2.clip(regions.filter(ee.Filter.eq('Id',2))),
  ClasZ3.clip(regions.filter(ee.Filter.eq('Id',3))),
  ClasZ4.clip(regions.filter(ee.Filter.eq('Id',4))),
  ClasZ5.clip(regions.filter(ee.Filter.eq('Id',5))),
  ClasZ6.clip(regions.filter(ee.Filter.eq('Id',6))),
  ClasZ7.clip(regions.filter(ee.Filter.eq('Id',7))),
  ClasZ8.clip(regions.filter(ee.Filter.eq('Id',8))),
  ClasZ9.clip(regions.filter(ee.Filter.eq('Id',9))),
  ClasZ10.clip(regions.filter(ee.Filter.eq('Id',10))),
  ClasZ11.clip(regions.filter(ee.Filter.eq('Id',11))),
  ClasZ12.clip(regions.filter(ee.Filter.eq('Id',12))),
  ClasZ13.clip(regions.filter(ee.Filter.eq('Id',13)))
]).min();

var integracionBu5k = ee.ImageCollection([
  ClasZ1.clip(regionsBu5k.filter(ee.Filter.eq('Id',1))),
  ClasZ2.clip(regionsBu5k.filter(ee.Filter.eq('Id',2))),
  ClasZ3.clip(regionsBu5k.filter(ee.Filter.eq('Id',3))),
  ClasZ4.clip(regionsBu5k.filter(ee.Filter.eq('Id',4))),
  ClasZ5.clip(regionsBu5k.filter(ee.Filter.eq('Id',5))),
  ClasZ6.clip(regionsBu5k.filter(ee.Filter.eq('Id',6))),
  ClasZ7.clip(regionsBu5k.filter(ee.Filter.eq('Id',7))),
  ClasZ8.clip(regionsBu5k.filter(ee.Filter.eq('Id',8))),
  ClasZ9.clip(regionsBu5k.filter(ee.Filter.eq('Id',9))),
  ClasZ10.clip(regionsBu5k.filter(ee.Filter.eq('Id',10))),
  ClasZ11.clip(regionsBu5k.filter(ee.Filter.eq('Id',11))),
  ClasZ12.clip(regionsBu5k.filter(ee.Filter.eq('Id',12))),
  ClasZ13.clip(regionsBu5k.filter(ee.Filter.eq('Id',13)))
]).min();

var integracionMinBu5k = integracionBu5k.blend(integracion);


// ============================================================
// SECTION 5 — REASSEMBLE PER-YEAR BANDS
// ============================================================
var anos = ['1986','1998','1999','2000','2001','2002','2003','2004','2005','2006',
            '2007','2008','2009','2010','2011','2012','2013','2014','2015','2016','2017',
            '2018','2019','2020','2021','2022','2023','2024','2025'];

for (var i_ano=0;i_ano<anos.length; i_ano++){
  var ano = anos[i_ano];

  var integracion_ano = integracionMinBu5k.select('classification_'+ano)
  .rename('classification_'+ano);

  var integracion_out  = integracion_ano;

  if (i_ano == 0){ var class_outTotal = integracion_out; }
  else {class_outTotal = class_outTotal.addBands(integracion_out); }
}

var image = class_outTotal;


// ============================================================
// SECTION 6 — GAP FILL
// ============================================================
/**
 * Forward-then-backward gap fill, band by band, only for bands that are
 * genuinely present in `imageAllBands` (missing bands stay fully masked).
 */
var applyGapFill = function (image) {

    // apply the gap fill form t0 until tn
    var imageFilledt0tn = bandNames.slice(1)
        .iterate(
            function (bandName, previousImage) {

                var currentImage = image.select(ee.String(bandName));

                previousImage = ee.Image(previousImage);

                currentImage = currentImage.unmask(
                    previousImage.select([0]));

                return currentImage.addBands(previousImage);
            }, ee.Image(imageAllBands.select([bandNames.get(0)]))
        );

    imageFilledt0tn = ee.Image(imageFilledt0tn);

    // apply the gap fill form tn until t0
    var bandNamesReversed = bandNames.reverse();

    var imageFilledtnt0 = bandNamesReversed.slice(1)
        .iterate(
            function (bandName, previousImage) {

                var currentImage = imageFilledt0tn.select(ee.String(bandName));

                previousImage = ee.Image(previousImage);

                currentImage = currentImage.unmask(
                    previousImage.select(previousImage.bandNames().length().subtract(1)));

                return previousImage.addBands(currentImage);

            }, ee.Image(imageFilledt0tn.select([bandNamesReversed.get(0)]))
        );


    imageFilledtnt0 = ee.Image(imageFilledtnt0).select(bandNames);

    return imageFilledtnt0;
};


// get band names list
var bandNames = ee.List(
    years.map(
        function (year) {
            return 'classification_' + String(year);
        }
    )
);

// generate a histogram dictionary of [bandNames, image.bandNames()]
var bandsOccurrence = ee.Dictionary(
    bandNames.cat(image.bandNames()).reduce(ee.Reducer.frequencyHistogram())
);

// insert a masked band where the expected band is genuinely absent
var bandsDictionary = bandsOccurrence.map(
    function (key, value) {
        return ee.Image(
            ee.Algorithms.If(
                ee.Number(value).eq(2),
                image.select([key]).byte(),
                ee.Image().rename([key]).byte().updateMask(image.select(0))
            )
        );
    }
);

// convert dictionary to image
var imageAllBands = ee.Image(
    bandNames.iterate(
        function (band, image) {
            return ee.Image(image).addBands(bandsDictionary.get(ee.String(band)));
        },
        ee.Image().select()
    )
);

// apply the gap fill
var imageFilledtnt0 = applyGapFill(imageAllBands);

// add connected pixels bands (used by the next step's spatial filter)
var imageFilledConnected = imageFilledtnt0.addBands(
    imageFilledtnt0
        .connectedPixelCount(100, true)
        .rename(bandNames.map(
            function (band) {
                return ee.String(band).cat('_conn');
            }
        ))
);


// ============================================================
// SECTION 7 — EXPORT
// ============================================================
// 🔁 REPLACE: Update to your own GEE asset folder for the pipeline
// outputs.
var assetClass = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/';

Export.image.toAsset({
    "image": imageFilledConnected,
    "description": 'PAT-INTEGRACION_GapFill-v' + version.output,
    // 🔁 REPLACE: Update to your own GEE asset folder (see `assetClass`
    // above).
    "assetId": assetClass + 'PAT-INTEGRACION_GapFill-v' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": AExp
});
