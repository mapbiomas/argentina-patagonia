# Collection 3 — Patagonia

Google Earth Engine pipeline for MapBiomas Argentina — Patagonia biome,
land-cover classification, Collection 3 (1985/1986, 1998–2025), combined
with the forestry-plantation pipeline used within the same region
([Forestaciones/](Forestaciones/)).

This is a documented, public-reproducibility version of the original GEE
Code Editor scripts. Every internal/organization-specific asset path and
external `require()` module has been replaced with a `🔁 REPLACE:` marker
and an explanation — see each script's header and inline comments for
details. No processing logic was changed; only visualization/debug code
(`Map.addLayer`, `print`, interactive UI panels) was removed and the code
was reorganized into labeled sections.

We highly recommend reading the [Patagonia Algorithm Theoretical Basis Document (ATBD), Collection 3](https://argentina.mapbiomas.org/wp-content/uploads/sites/8/2026/09/ATBD_Landcover_FoPlan-Patagonia_Col3.pdf)
for the classification methodology. For the MapBiomas Argentina legend and
class codes, see [argentina.mapbiomas.org/codigos-de-la-leyenda](https://argentina.mapbiomas.org/codigos-de-la-leyenda/).

## Pipeline

Run in order. Each script's header documents its inputs, outputs, and the
previous/next step in more detail.

| # | Script | What it does |
|---|--------|---------------|
| — | [utils/functions.js](utils/functions.js) | Shared post-processing filter functions (gap fill, spatial filter, 3/4/5-year temporal filters, first/last-year fix), kept as a `require()`-able reference — the workflow scripts below implement the same logic inline rather than calling into it. |
| 03 | [03-stable-classes.js](03-stable-classes.js) | Per-zone stable-classes map + target sample counts per class. |
| 04a | [04a-create-stable-samples.js](04a-create-stable-samples.js) | Stratified sample points from the stable map, per zone/year, with predictor + topographic bands extracted. |
| 04b | [04b-create-stable-classification.js](04b-create-stable-classification.js) | Trains/classifies per zone/year using only the stable samples. |
| 05 | [05-additional-points.js](05-additional-points.js) | Adds manually digitized complementary correction points per zone and re-classifies. Run once per zone. |
| 05b | [05b-additional-points-multiprob.js](05b-additional-points-multiprob.js) | Same as 05, but exports top-3 class probabilities per pixel instead of a hard classification. Run after 05, per zone. |
| 06 | [06-integration-and-gap-fill.js](06-integration-and-gap-fill.js) | Mosaics the 13 zones into one Patagonia-wide stack and fills temporal gaps. |
| 07 | [07-spatial-filter.js](07-spatial-filter.js) | Removes small isolated classification patches. Reads from a manual "conceptual filters" pass — see the script's NOTE. |
| 08 | [08-temporal-3y.js](08-temporal-3y.js) | Removes single-year temporal flickers. |
| 09 | [09-temporal-4y.js](09-temporal-4y.js) | Removes two-year temporal flickers. |
| 10 | [10-temporal-5y.js](10-temporal-5y.js) | Removes three-year temporal flickers. |
| 11 | [11-first-last-year.js](11-first-last-year.js) | Fixes anomalies at the first (1998) and last (2025) year. |
| 12 | [12-spatial-filter-final.js](12-spatial-filter-final.js) | Re-attaches the 1986 band and applies a final spatial filter — final classification product. |
| 13 | [13-reclass.js](13-reclass.js) | Conceptual reclassification: geomorphology + hand-digitized zone corrections, re-inflates 1985–1997. This is the "FiltConcept" step referenced by script 07 (see both scripts' NOTEs on how they connect) — run manually per collection cycle, not chained automatically. |

```
03 → 04a → 04b → 05 → 05b
                  │
                  ▼
06 → 07 → 08 → 09 → 10 → 11 → 12 → 13 (final product)
```

Several scripts in the original repository had a `-FCo` suffixed sibling
(steps 06, 08, 09, 10, 11, 12) — an alternate version from a collaborator.
This repo documents the un-suffixed version as canonical for each; see the
scripts' NOTEs for a couple of places where an asset name still carries
"FCo" or has a naming mismatch across steps (kept exactly as in the
original, not fixed).

## Forestaciones/ — forestry plantation pipeline (Patagonia)

A separate pipeline, contributed by the forestry-plantation team, that
maps pine/forestry plantations within the Patagonia region. Combined here
because both pipelines cover the same territory and Collection.

| Folder | Contents |
|---|---|
| [Forestaciones/utils/](Forestaciones/utils/) | `constants.js` (asset paths, parameters, class codes) and `functions.js` (Landsat preprocessing, feature extraction, SNIC segmentation, RF training helpers) — both already well-documented in the original and required only path genericization here. |
| [Forestaciones/workflow/](Forestaciones/workflow/) | The 4-step production pipeline: `01-mosaic.js` (annual SNIC mosaics) → `02-rf-prediction.js` (3 RF models per year) → `03-filters.js` (temporal/spatial filters → final classification) → `04-stats.js` (plantation area by year). |
| [Forestaciones/samples/](Forestaciones/samples/) | Sample-generation scripts run once to build the training set consumed by `workflow/02-rf-prediction.js`: `01-forestry-stablemap.js` / `01b-mbclass-stablemap.js` (stable reference maps for plantation and non-plantation classes) → `02-forestry-stablesamples.js` (stratified sampling) → `03-forestry-age.js` (per-sample planting-year history) → `04-forestry-standardize.js` / `05-mbclass-standardize.js` (merge with collaborator-contributed complementary samples) → `06-forestry-1986.js` (samples for the 1986 baseline year, handled separately). |

## Adapting to your own project

Every script marks the values you need to change with `🔁 REPLACE:`
comments — mainly:

- **Asset paths** (`ee.Image(...)`, `ee.FeatureCollection(...)`,
  `Export.*.assetId`, `Export.*.region`): replace
  `projects/YOUR-PROJECT/...` with your own GEE asset paths.
- **Manually digitized geometries** (script 05's correction polygons,
  script 13's conceptual-correction zones): these are placeholders — see
  each script's SECTION 2 for what each one represents and digitize your
  own.
- **`require()` modules**: the `Forestaciones/` scripts reference each
  other via `require('users/YOUR-GEE-USERNAME/YOUR-REPO:...')` — update
  the path prefix to wherever you save this repo in GEE.

## Original source

Adapted from two internal GEE-hosted repositories, both under MapBiomas
Argentina — Patagonia team:

- `users/mapbiomas-arg/patagonia-col3` (main classification pipeline)
- `users/mapbiomas-arg/forestaciones-col0` (forestry plantation pipeline)
