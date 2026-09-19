// ============================================================
// Patagonia Collection 3 | Script 03 — Stable Classes per Zone
// ============================================================
//
// DESCRIPTION:
//   For each of the 13 Patagonia zones, identifies pixels whose land-cover
//   class stayed stable across the full 1986–2024 classification record
//   (allowing some year-to-year flicker via a "modal class, 85%-of-years"
//   rule), exports the per-zone stable map, and computes how many training
//   samples per class the next step should draw (proportional to each
//   class's stable area).
//
// METHODOLOGY:
//   1. For each zone: clip the multi-year classification to the zone and
//      drop the duplicated 1986–1998 bands.
//   2. Compute two stability measures: `stable` (strict — same class in
//      every remaining year) and `stable2` (flexible — the modal class,
//      only where the zone has fewer than 5 distinct classes overall and
//      the modal class covers ≥85% of the years). `stable2` is the one
//      actually exported.
//   3. Export the per-zone stable map as a GEE asset.
//   4. Compute each class's share of the zone's area (using the last
//      classification year) and derive a target sample count per class
//      (`area% * 1800 / 0.3 + 200`, rounded), exported as a table.
//
// INPUT:
//   - Multi-year classification image (Collection 2 final integration for
//     Patagonia), bands `classification_<year>`.
//   - Zones FeatureCollection (13 Patagonia zones), property `Id`.
//
// OUTPUT:
//   - Per-zone stable map, band `stable`. Exported as
//     `PAT-STABLE-REGION-<regionId>-v<version>`.
//   - Per-zone table of `class_id` / `n_samples`. Exported as
//     `PAT-STABLE-REGION-<regionId>-v<version>_n_muestras`.
//
// PREVIOUS STEP: none — first script in the pipeline (runs on the
//                existing Collection 2 classification)
// NEXT STEP:     04a-create-stable-samples.js (draws point samples sized
//                by the `n_muestras` table produced here)
//
// AUTHORS: MapBiomas Argentina — Patagonia team
// ============================================================


// ============================================================
// SECTION 1 — CONFIGURATION PARAMETERS
// ============================================================
// Zones to process (all 13 Patagonia zones, run in a single script call).
var zonas = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

var version = {
    'classification': '1',
    'output_stable_map': '3'
};


// ============================================================
// SECTION 3 — INPUT DATA
// ============================================================
// 🔁 REPLACE: Zones FeatureCollection (13 Patagonia zones).
var assetRegions = 'projects/YOUR-PROJECT/assets/ANCILLARY_DATA/VECTOR/PAT/Zonificacion-PAT';
// 🔁 REPLACE: Multi-year classification image (Collection 2 final
// integration for Patagonia).
var assetClass = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FINAL_CLASSIFICATION/PAT/PAT-INTEGRACION-FINAL-v4');
// 🔁 REPLACE: Update to your own GEE asset folder for the stable-map
// outputs.
var assetStable = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/STABLEMAP/PAT';

var regions = ee.FeatureCollection(assetRegions);


// ============================================================
// SECTION 4 — PER-ZONE PROCESSING
// ============================================================
zonas.forEach(function(regionId) {

  var selectedRegion = regions.filter(ee.Filter.eq('Id', regionId));

  // Quitamos los años repetidos entre el 1986 y 1998
  var assetClassSelected = assetClass.select([1,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39]);
  var assetClassClipped = assetClassSelected.clip(selectedRegion.geometry());
  var region = selectedRegion;

  var calculateNumberOfClasses = function (image) {
    var nClasses = image.reduce(ee.Reducer.countDistinctNonNull());
    return nClasses.rename('number_of_classes');
  };

  var selectLastBand = function(image) {
    var bandNames = image.bandNames();
    var lastBandName = bandNames.slice(-1);
    return image.select(lastBandName);
  };

  // Procesamiento de imagen
  var classification = ee.Image(assetClassClipped).selfMask();
  var nClasses = calculateNumberOfClasses(classification);
  var stable = selectLastBand(classification).multiply(nClasses.eq(1)).selfMask();

  // Stable con flexibilidad (Modal)
  var modalClass = classification.reduce(ee.Reducer.mode());
  var stable2 = modalClass.multiply(nClasses.lt(5))
    .multiply(classification.updateMask(classification.eq(modalClass)).gt(0)
    .reduce(ee.Reducer.sum()).gte(24)) // Estable un 85% de los años
    .selfMask();

  // Preparación para exportar Imagen
  stable = stable2
    .rename('stable')
    .set('collection_id', 1.0)
    .set('version', version.classification)
    .set('region_id', regionId)
    .set('territory', 'PAT');

  var stableName = 'PAT-STABLE-REGION-' + regionId.toString() + '-v' + version.output_stable_map;

  // 1. TAREA DE EXPORTACIÓN DE IMAGEN
  Export.image.toAsset({
    "image": stable.clip(selectedRegion),
    "description": stableName,
    // 🔁 REPLACE: Update to your own GEE asset folder (see `assetStable`
    // above).
    "assetId": assetStable + '/' + stableName,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    "region": region.geometry()
  });

  // --- CÁLCULO DE MUESTRAS ---
  var areaZona = selectedRegion.geometry().area().divide(1e4);

  var calculateClassProp = function(feature) {
    var props = ee.Image.pixelArea().divide(1e4).divide(areaZona).rename("prop_area")
      .addBands(classification.select(27))
      .reduceRegion({
        reducer: ee.Reducer.sum().group({
          groupField: 1,
          groupName: 'class',
        }),
        geometry: feature.geometry(),
        scale: 30,
        maxPixels: 1e13
      });

    var classProps = ee.List(props.get('groups'));
    var classPropList = classProps.map(function(item) {
      var dict = ee.Dictionary(item);
      var classNumber = ee.Number(dict.get('class')).format();
      var areaProp = ee.Number(dict.get('sum'));
      return ee.List([classNumber, areaProp]);
    });

    var result = ee.Dictionary(classPropList.flatten());
    var Zona = feature.get('Id');
    return ee.Feature(feature.geometry(), result.set('Id', Zona));
  };

  var class_stable_prop = selectedRegion.map(calculateClassProp).first();
  var props = class_stable_prop.toDictionary();
  var keys = props.keys().filter(ee.Filter.stringStartsWith('item', ''));

  // Calcular numero de muestras por clase
  var N_muestras = ee.Dictionary(
    keys.map(function(key) {
      key = ee.String(key);
      var value = ee.Number(props.get(key));
      var result = value.multiply(1800).divide(0.3).add(200).round();
      return ee.List([key, result]);
    }).flatten()
  );

  // 1. Filtramos 'Id'
  var keysFiltradas = N_muestras.keys().removeAll(['Id']);

  // 2. Convertimos a FeatureCollection con geometría ficticia (0,0) para evitar Error Code 3
  var listaDeFeatures = keysFiltradas.map(function(key) {
    return ee.Feature(ee.Geometry.Point([0,0]), {
      'class_id': ee.Number.parse(key),
      'n_samples': N_muestras.get(key)
    });
  });

  var tablaExportar = ee.FeatureCollection(listaDeFeatures);

  // 2. TAREA DE EXPORTACIÓN DE TABLA
  Export.table.toAsset({
    collection: tablaExportar,
    description: stableName + '_n_muestras',
    // 🔁 REPLACE: Update to your own GEE asset folder (see `assetStable`
    // above).
    assetId: assetStable + '/' + stableName + '_n_muestras',
  });

});
