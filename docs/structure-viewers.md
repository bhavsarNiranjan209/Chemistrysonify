# Structure viewers

## Audit before implementation

Create mounts its composition canvas in src/pages/create/index.astro and draws it in src/viz/studio-viz.js. The 3D panel in src/components/StudioModel.astro gets its selection from src/client/studio.js and its model from src/viz/three-viewer.ts. The WebGL scene lives in src/viz/model-scene.ts. src/viz/studio-geometry.ts reads conformers, CCD and G2 geometries and the element catalog. Home uses this same scene plus an illustrative water model and four static drawings. The separate model page uses src/client/model-view.ts and src/viz/molecular-art.js. Element pages have a studio handoff. Scientist play links already pass item identity to Create.

The scope lock governs conflicts. Keep page controls, parser, audio, theme and site fonts intact. Use the existing scientist handoff. Preserve original visual paths with the legacy query flag. Baseline is the preceding commit containing the original working copy.

## Planned paths

- Structure data and generation: scripts/generate-structures.py, scripts/chem-coverage.mjs, src/data/viewer-structures.json, src/data/viewer-elements.json, package.json (coverage command and prebuild validation only).
- New viewers: src/viz/reference-structures.ts, src/viz/structure-svg.ts, src/viz/reference-scene.ts, src/client/structure-panel.ts, src/components/StructurePanel.astro, src/styles/structure-viewer.css.
- Mount points: src/pages/create/index.astro, src/client/studio.js, src/client/home.ts, src/pages/index.astro, src/pages/elements/[symbol].astro, src/client/model-view.ts.
- Verification: tests/structure-viewers.test.js, tests/structure-viewers-browser.mjs, docs/structure-viewers.md, docs/structure-coverage.md. Screenshots in the ignored .qa directory.

## Using the viewers

The Create visualizer uses the same atom and bond indices for its SVG and WebGL views. The atom inspector and display toggles carry across dimensions. An ambiguous formula opens an isomer selector. Element tiles, reference pages and scientist items open the cataloged standard-state form. Select **Neutral atom · electron shells** to inspect the nucleus and individual shells. Shell playback and scientist items explicitly about an atom open that view first. Baskets and trends use the structure selector in both dimensions. Shared Studio URLs restore the selected form, element or isomer.

The Home exhibit and featured cards use the shared renderer. Cards start with static snapshots and one card at a time can be rotated. The Library drawer opens the structure directly. On element reference pages, expanding the structure disclosure loads the viewer. Element chips in Scientists link to the corresponding Library drawer. Reviewed profile items offer Play and View in 3D. The standalone model page can also project its conformer with the rotation and elevation sliders when WebGL is unavailable. PNG exports include the selected structure or reaction alongside the spectrum and piano roll. Add `?viz=legacy` to a viewer page to use the previous rendering, or `&viz=legacy` if the URL already has parameters.

**Play atom rearrangement** animates a balanced equation using an illustrative element-by-element correspondence. The score comes from the Studio engine.

## Coverage and limits

Both views cover 118 element atoms, 91 catalog molecule or ion formulas, 92 named structure records, and 19 catalog reactions. The collection supplies standard forms for 96 elements. Mercury is liquid at standard conditions. Astatine, francium, and elements 100 through 118 have no verified bulk form in this collection. Their element pages explain the fallback and display the atom. The 20 read-only scientist entries that refer to a substance retain their recorded review decisions. See [the per-item coverage report](./structure-coverage.md).

The generator uses source conformers where available and computed geometries for selected named compounds. Shared atom indices preserve explicit hydrogens, charges, and bond orders between the two layouts. A salt can use a crystal, a sourced neighbour contact, or separately labelled constituent ions. Unknown properties display `Not available`. Reaction atom paths illustrate balanced endpoints. Electron-shell positions and display radii in the atom view are schematic.

The shared renderer uses the Library's element families for atom colours, with fixed tints for common neighbours. Bond halves inherit their endpoint colours. The closed-cell drawing repeats measured boundary sites on the opposite faces, edges and corners. These periodic images describe one repeating crystal. Shell diagrams report the shell and electron counts for the selected neutral atom.

## Rebuild and verify

Run these commands in the feature checkout with Node 24. `npm ci` installs the locked website dependencies. Python is needed only to regenerate the two structure JSON files. The verified generator environment used Python 3.14 with RDKit 2026.09.2, ASE 3.30.0, NumPy 2.5.5, and SciPy 1.18.1. The generator reads the bundled source snapshots and formats its outputs with the repository's Prettier installation.

```powershell
py -X utf8 scripts/generate-structures.py
npm run chem:coverage
npm run verify
```

To repeat the deployment-path checks in PowerShell, build to a separate directory and point the browser suites there.

```powershell
$env:BASE_PATH = '/chemistrysonify/'
$env:QA_DIST = '.qa/continue-base'
npm run build -- --outDir .qa/continue-base
npm run test:browser
npm run test:audio
npm run test:routes
```

## Verification on December 1, 2026

The root release suite passed lint, formatting, strict types, 27 unit tests, the production build, browser interactions, audio checks, and all routes. The subdirectory production build passed its interaction, audio, and route commands. Chrome visited 227 pages per theme at each path, for 908 visits. The largest initial script payload on static directory or detail pages measured 2,320 bytes. The element viewer loads on expansion and its bundled module is about 956 kB uncompressed. Vite reports a chunk-size warning.

The comparison used the baseline and feature builds generated on the same day so that Home selected the same featured scientists. At 1440 by 960, the seven requested routes matched pixel for pixel outside the viewer rectangles in dark and light themes. The 40 panel captures cover five reference molecules at 320 and 1440 pixels in both views and themes. Chrome emulated phone touch. Physical iOS Safari and manual screen-reader testing remain open.

The generator reproduced both committed JSON files byte for byte. The build checks formula counts, charges, unique bonds, finite coordinates, overlap, selected valence limits, stored lengths and angles, source coordinates where indexed, and the five reference structures' measurements. It checks a one-to-one, element-preserving atom map for each balanced reaction. The item descriptions identify computed and illustrative geometries.

Local evidence is in `.qa/comparison/`, `.qa/structure-viewers/`, and `.qa/static-pages/`. The root release output is in `.qa/release-check.log`. The subdirectory interaction, audio, and route logs are in `.qa/base-final-browser.log`, `.qa/base-final-audio.log`, and `.qa/base-final-routes.log`.

## Changed files

The comparison starts at `950ccf2`, which captures the existing Home, Studio, and Scientists work. The package script edits wire coverage into the production build and the viewer tests into verification. The lockfile and dependency versions match the baseline.

- `docs/structure-coverage.md`
- `docs/structure-viewers.md`
- `package.json`
- `scripts/chem-coverage.mjs`
- `scripts/generate-structures.py`
- `scripts/viewer-sources/crystals.json`
- `scripts/viewer-sources/cyanocobalamin.json`
- `scripts/viewer-sources/methylmagnesium.json`
- `scripts/viewer-sources/orbitals.json`
- `scripts/viewer-sources/pubchem.json`
- `scripts/viewer-sources/reference.json`
- `src/assets/reference-CH4.webp`
- `src/assets/reference-CO2.webp`
- `src/assets/reference-H2O.webp`
- `src/assets/reference-NH3.webp`
- `src/assets/reference-water-small.webp`
- `src/assets/reference-water.webp`
- `src/client/element-structure.ts`
- `src/client/home.ts`
- `src/client/model-view.ts`
- `src/client/structure-panel.ts`
- `src/client/studio.js`
- `src/components/StructurePanel.astro`
- `src/data/viewer-elements.json`
- `src/data/viewer-structures.json`
- `src/pages/create/index.astro`
- `src/pages/elements/[symbol].astro`
- `src/pages/index.astro`
- `src/styles/structure-viewer.css`
- `src/viz/reference-scene.ts`
- `src/viz/reference-structures.ts`
- `src/viz/structure-svg.ts`
- `tests/browser.mjs`
- `tests/home-viewer-browser.mjs`
- `tests/structure-viewers-browser.mjs`
- `tests/viewer-browser.mjs`
