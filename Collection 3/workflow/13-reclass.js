// ============================================================
// Patagonia Collection 3 | Script 13 — Conceptual Reclassification ("FiltConcept")
// ============================================================
//
// DESCRIPTION:
//   Applies manual, expert-driven corrections to the final classification
//   based on geomorphology (elevation, slope) and hand-digitized
//   correction zones — e.g. reclassifying wetland pixels to mosaic-of-use
//   in known agricultural wetland zones, forest to shrubland on steep
//   slopes, high-Andean rock to desert below an elevation threshold (with
//   different thresholds per zone group), etc. Also re-inflates the
//   1985–1997 period (only 1986 was actually classified for those years —
//   see script 03's note on the "años repetidos") by duplicating 1986
//   across 1985–1997.
//
// NOTE: this is the "conceptual filters" step referenced in script 07's
// header (its output is the `PAT-INTEGRACION-FiltConcept-v<N>` asset that
// script 07 reads from). It is run manually, once per collection cycle,
// with the correction-zone polygons and input asset versions edited in
// place for that cycle — it is not chained automatically between scripts
// 06 and 07. The copy preserved in this repository still points at
// Collection 2 assets from a previous cycle; when adapting it, point
// SECTION 3's inputs at your own current-collection assets (for this
// collection, `clasifFINALcFu` would be script 12's output).
//
// METHODOLOGY:
//   1. Compute elevation/slope/aspect from a public DEM.
//   2. Apply each hand-digitized correction zone's specific class-to-class
//      remap (see the `ClasRe*` variables in SECTION 4), then mosaic all
//      corrections on top of the base classification.
//   3. Apply elevation-threshold corrections for high-Andean rock ↔
//      desert, with different thresholds for the northern, southern, and
//      Tierra del Fuego zone groups.
//   4. Apply slope-threshold corrections for wetland↔shrubland and
//      water↔not-observed.
//   5. Duplicate the 1986 band across 1985–1997 and append it ahead of
//      the 1998–2025 bands.
//   6. Export the final reclassified stack.
//
// INPUT:
//   - Final classification image (in this collection, script 12's
//     output) plus several intermediate filter stages, used only to
//     compare/visualize in the original workflow (Map.addLayer, removed
//     here).
//   - Zones FeatureCollection (13 Patagonia zones).
//   - Hand-digitized correction-zone polygons, one per specific
//     class-to-class correction (see SECTION 2).
//   - NASADEM elevation (public, `NASA/NASADEM_HGT/001`).
//
// OUTPUT:
//   - Final reclassified multi-year image, bands `classification_1985`
//     through `classification_2025`. Exported (see NOTE on the malformed
//     `assetId` concatenation in SECTION 5) as
//     `PAT-INTEGRACION-FINAL<version.output>`.
//
// PREVIOUS STEP: 12-spatial-filter-final.js (produces this collection's
//                final classification; see NOTE above)
// NEXT STEP:     none — final reclassified product
//
// AUTHORS: MapBiomas Argentina — Patagonia team
// ============================================================


// ============================================================
// SECTION 1 — CONFIGURATION PARAMETERS
// ============================================================
var version = {
  'input':'3',
  'output': '4',
};


// ============================================================
// SECTION 2 — MANUALLY DIGITIZED CORRECTION ZONES
// ============================================================
// 🔁 REPLACE: For your own collection cycle, digitize the zones where
// each specific correction applies. Names follow a "FromClass-a-ToClass"
// pattern (Hu=Humedal/wetland 11, Pa=Pastizal 12, Bo=Bosque/forest 3,
// Arb=Arbustal/shrubland 66, Es=Estepa/steppe 63, MU=Mosaico de Uso 21,
// Tu=Turbera/peatland 75, Fo=Forestación/plantation 9, SaA=Sombra-a-Agua,
// aFo=multiple classes into plantation).
var HuaMU = ee.FeatureCollection([]);      // Humedal (11) -> Mosaico de Uso (21)
var PaaEs = ee.FeatureCollection([]);      // Pastizal (12) -> Estepa (63)
var variosaFo = ee.FeatureCollection([]);  // Bosque/Arbustal/Humedal -> Forestación (9)
var BoaArb = ee.FeatureCollection([]);     // Bosque (3) -> Arbustal (66)
var BoaHu = ee.FeatureCollection([]);      // Bosque (3) -> Humedal (11)
var HuaArb = ee.FeatureCollection([]);     // Humedal (11) -> Arbustal (66)
var PaArb = ee.FeatureCollection([]);      // Pastizal (12) -> Arbustal (66)
var HuaTu = ee.FeatureCollection([]);      // Humedal (11) -> Turbera (75)
var HuaBo = ee.FeatureCollection([]);      // Humedal (11) -> Bosque (3), then (12) -> Estepa (63)
var SurTF = ee.FeatureCollection([]);      // Tierra del Fuego sur: Agua (33) -> No observado (27), pendiente > 5°
var sombraAagua = ee.FeatureCollection([]); // No observado (27) -> Agua (33)
var MUaEstepa = ee.FeatureCollection([]);  // Mosaico de Uso (21) -> Estepa (63)
var Forestaciones = ee.FeatureCollection([]); // Auxiliary reference layer (visualization only)


// ============================================================
// SECTION 3 — INPUT DATA
// ============================================================
// 🔁 REPLACE: Zones FeatureCollection (13 Patagonia zones).
var zonif = ee.FeatureCollection('projects/YOUR-PROJECT/assets/ANCILLARY_DATA/VECTOR/PAT/Zonificacion-PAT');

// 🔁 REPLACE: Intermediate filter stages, used only for visual comparison
// in the original workflow (all Map.addLayer calls removed here).
var integ = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-INTEGRACION-v3');
var clasifSF = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Spatial_Filter-v3');
var clasifT3 = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-3years-v3');
var clasifT4 = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-4years-v3');
var clasifT5 = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-5years-v3');
var clasifif = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FILTERS/PAT/PAT-INTEGRACION-Temporal_Filter-98and24-v3');
// 🔁 REPLACE: Final classification to reclassify — in this collection,
// this is script 12's output.
var clasifFINALcFu = ee.Image('projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-2/GENERAL/CLASSIFICATION/FINAL_CLASSIFICATION/PAT/PAT-INTEGRACION-FINAL-v3');


// ============================================================
// SECTION 4 — GEOMORPHOLOGY & CONCEPTUAL CORRECTIONS
// ============================================================
var DEM = ee.Image("NASA/NASADEM_HGT/001").select("elevation");
var altura = DEM.clip(zonif).rename("altura");
var slope =  ee.Terrain.slope(DEM).clip(zonif).rename("slope");
var aspect =  ee.Terrain.aspect(DEM).clip(zonif).rename("aspect");

var bandas_dem = altura.addBands(slope).addBands(aspect);

// reclasificaciones
// REMAPEOS COLECCION 2
var ClasReHuaMU = clasifFINALcFu.clip(HuaMU).where(clasifFINALcFu.eq(11),21).clip(HuaMU);
var ClasRePaaEs = clasifFINALcFu.clip(PaaEs).where(clasifFINALcFu.eq(12),63).clip(PaaEs);
var ClasReBoaFo = clasifFINALcFu.clip(variosaFo).where(clasifFINALcFu.eq(3),9).clip(variosaFo);
var ClasReArbaFo = ClasReBoaFo.clip(variosaFo).where(ClasReBoaFo.eq(66),9).clip(variosaFo);
var ClasReHuaFo = ClasReArbaFo.clip(variosaFo).where(ClasReArbaFo.eq(11),9).clip(variosaFo);
var ClasReBoaArb = clasifFINALcFu.clip(BoaArb).where(clasifFINALcFu.eq(3),66).clip(BoaArb);
var ClasReBoaHu = clasifFINALcFu.clip(BoaHu).where(clasifFINALcFu.eq(3),11).clip(BoaHu);
var ClasReHuaArb = clasifFINALcFu.clip(HuaArb).where(clasifFINALcFu.eq(11),66).clip(HuaArb);
var ClasRePaArb = clasifFINALcFu.clip(PaArb).where(clasifFINALcFu.eq(12),66).clip(PaArb);

var ClasReHuaTu = clasifFINALcFu.clip(HuaTu).where(clasifFINALcFu.eq(11),75).clip(HuaTu);
// acumulados
var ClasReHuaBo = clasifFINALcFu.clip(HuaBo).where(clasifFINALcFu.eq(11),3).clip(HuaBo);
var ClasReHuaBo2 = ClasReHuaBo.clip(HuaBo).where(ClasReHuaBo.eq(12),63).clip(HuaBo);

// REMAPEOS COLECCION 1
var ClasRe13 = clasifFINALcFu.clip(SurTF).mask(slope.gt(5)).where(clasifFINALcFu.eq(33),27).clip(SurTF);
var ClasReSaA = clasifFINALcFu.clip(sombraAagua).where(clasifFINALcFu.eq(27),33).clip(sombraAagua);
var ClasReMuaE = clasifFINALcFu.clip(MUaEstepa).where(clasifFINALcFu.eq(21),63).clip(MUaEstepa);

var ClasRe11 = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',11))).mask(slope.gt(10)).where(clasifFINALcFu.eq(33),27).clip(zonif.filter(ee.Filter.eq('Id',11)));
var ClasRe4Ag = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',4))).mask(slope.gt(10)).where(clasifFINALcFu.eq(33),27).clip(zonif.filter(ee.Filter.eq('Id',4)));
var ClasRe4MU = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',4))).mask(altura.gt(1000)).where(clasifFINALcFu.eq(21),66).clip(zonif.filter(ee.Filter.eq('Id',4)));
var ClasRe7MU = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',7))).mask(altura.gt(700)).where(clasifFINALcFu.eq(21),66).clip(zonif.filter(ee.Filter.eq('Id',7)));
var ClasRe2MU = clasifFINALcFu.clip(zonif.filter(ee.Filter.eq('Id',2))).mask(slope.gt(10)).where(clasifFINALcFu.eq(21),66).clip(zonif.filter(ee.Filter.eq('Id',2)));

var ClasMo = ee.ImageCollection([clasifFINALcFu,ClasRe11,ClasRe4Ag,ClasRe4MU
,ClasRe7MU,ClasRe2MU, ClasReHuaMU,ClasRePaaEs,ClasReBoaFo,ClasReArbaFo,ClasReHuaFo,ClasReBoaArb,ClasReBoaHu,
ClasReHuaArb,ClasRePaArb,ClasReHuaTu,ClasReHuaBo2,ClasReSaA,ClasReMuaE,ClasRe13  ]).mosaic();

// Roca Alto andina y eriales reclasificados por altura mayor a umbral segun zonas
var norte = zonif.filter(ee.Filter.lt('Id',10));
var sur = zonif.filter(ee.Filter.and(ee.Filter.gte('Id',10),ee.Filter.lte('Id',12)));
var tf = zonif.filter(ee.Filter.gte('Id',13));
var ClasReRoaErN = ClasMo.clip(norte).mask(altura.lt(1150)).where(ClasMo.eq(29),25).clip(norte);
var ClasReRoaErS = ClasMo.clip(sur).mask(altura.lt(800)).where(ClasMo.eq(29),25).clip(sur);
var ClasReRoaErtf = ClasMo.clip(tf).mask(altura.lt(300)).where(ClasMo.eq(29),25).clip(tf);

var ClasReRoaErM = ee.ImageCollection([ClasReRoaErN,ClasReRoaErS,ClasReRoaErtf]).mosaic();

var ClasReEraRoN = ClasMo.clip(norte).mask(altura.gt(1150)).where(ClasMo.eq(25),29).clip(norte);
var ClasReEraRoS = ClasMo.clip(sur).mask(altura.gt(800)).where(ClasMo.eq(25),29).clip(sur);
var ClasReEraRotf = ClasMo.clip(tf).mask(altura.gt(300)).where(ClasMo.eq(25),29).clip(tf);

var ClasReEraRoM = ee.ImageCollection([ClasReEraRoN,ClasReEraRoS,ClasReEraRotf]).mosaic();

var ClasReRoaEr = ee.ImageCollection([ClasMo,ClasReRoaErM,ClasReEraRoM]).mosaic();

var ClasReHuaArb2 = ClasReRoaEr.mask(slope.gt(5)).where(ClasReRoaEr.eq(11),66);
var ClasReAgaNobs = ClasReRoaEr.mask(slope.gt(10)).where(ClasReRoaEr.eq(33),27);

var ClasRe = ee.ImageCollection([ClasReRoaEr,ClasReHuaArb2,ClasReAgaNobs]).mosaic();


// ============================================================
// SECTION 5 — RE-INFLATE 1985–1997 & EXPORT
// ============================================================
// Agregar 1987 - 1997 (only 1986 was actually classified for 1985-1997 —
// see script 03's note on skipping duplicated years)
var Clas86 = ClasRe.select(['classification_1986']);
var Clas85_97 = ee.ImageCollection([Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86,Clas86]).toBands().rename(['classification_1985','classification_1986','classification_1987','classification_1988','classification_1989','classification_1990','classification_1991','classification_1992','classification_1993','classification_1994','classification_1995','classification_1996','classification_1997']);
var Clas98_24 = ClasRe.select(ClasRe.bandNames().slice(1));
var ClasFinal = Clas85_97.addBands(Clas98_24);

// 🔁 REPLACE: Update to your own GEE asset folder for the final product.
// NOTE (kept as in the original): `assetClass` below is itself a full
// asset path (a per-zone script-05 output, reused here as a string
// prefix) with no separating "/" before the appended file name — the
// resulting `assetId` concatenates the two directly. Fix this before
// relying on the exported path.
var assetClass = 'projects/YOUR-PROJECT/assets/LAND-COVER/COLLECTION-3/GENERAL/CLASSIFICATION/COMPLEMENT_CLASSIFICATION/PAT/PAT-REGION-4-v3';

Export.image.toAsset({
    "image": ClasFinal,
    "description": 'PAT-INTEGRACION-FINAL' + version.output,
    "assetId": assetClass + 'PAT-INTEGRACION-FINAL' + version.output,
    "scale": 30,
    "pyramidingPolicy": {
        '.default': 'mode'
    },
    "maxPixels": 1e13,
    // 🔁 REPLACE: Update region to your own study-area geometry.
    "region": zonif.geometry()
});
