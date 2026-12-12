# Scientists reset manifest

The local tag `pre-scientists-reset` records the root project before cleanup. The independent `spiffy-sphere` Git checkout is outside the root application. The supplied PDF and its local UTF-8 transcription are the editorial source.

## To delete

- `src/data/scientists.json` — remove all previous profile records, including prize years, summaries, source URLs and selection order. Generate fresh records at this path.
- `src/lib/scientist-catalog.ts` and the scientist/playable parts of `src/content.config.ts` — replace legacy input adapters, award validation, external source fields and old profile assumptions.
- `src/pages/scientists/index.astro`, `[id].astro`, `ScientistItem.astro` and `FeaturedScientists.astro` — remove the award-year timeline, source links, story text and fallback selections. Rebuild their content from manuscript entries.
- `src/chem/scientist-types.ts`, `src/pages/scientist-items.json.ts` and `src/client/scientist-context.ts` — replace work-year eras, external-source assumptions and story-dependent context.
- `tests/scientist-catalog.test.js` and the mocked scientist checks in `tests/browser.mjs` — replace old-catalog assertions with manuscript fixtures and actual links.
- `DATA_REVIEW.md` — remove the entire previous editorial ledger and all outside citations. Generate the new review from the manuscript and playback checks.
- Scientist passages in `docs/CONTENT_SOURCES.md`, `DATA_SOURCES.md`, `PROGRESS.md`, `DESIGN.md`, `ROADMAP.md`, `README.md`, `MAPPING.md` and `.agents/skills/scientists-data/SKILL.md` — remove obsolete data selection, verification, work-year and manuscript-pending claims.
- Generated scientist pages, site maps, Astro collection caches, old profile QA snapshots and logs including the downloaded scientist JSON — discard superseded artifacts. Rebuild current release output.

## To keep

- The PDF and `docs/scientists-source.md` — preserve the supplied wording and Unicode. Header and footer notes are outside the catalog.
- The Scientists navigation link with its obsolete description replaced, shared page layout, sitemap integration and hosting rules — routes are derived from the current collection. There are no dedicated portrait assets or scientist redirects.
- `src/client/scientist-filters.ts`, its script route, generic layout utilities and motion handling — these work from rendered data attributes and contain no profiles.
- The ten independent formula presets previously stored in `src/data/playables.json` — move these to a separate preset file shared by Create and the standalone 3D viewer. Generate the scientist playable registry separately from the manuscript.
- `src/client/studio.js`, share state, Web Audio, MIDI, PNG and WAV export — keep the generic context plumbing and supply real manuscript items.
- Element and compound Library data, independent model controls, formula parser, balancer, generic audio mappings, 3D viewer and their references — these serve separate workflows. Their data does not supply scientist biographies, equations or editorial decisions.
- The general development skills, route checks, root navigation and web guidelines — these define project mechanics. Keep historical measurements that do not reproduce the deleted catalog.

## Verification

The cleanup build produced 127 pages and 17 passing unit tests before adding the new profiles. A scan using the backup records found obsolete cached outputs and a navigation description. The cleanup removed those matches. The rebuilt root contains exactly the 100 manuscript slugs. Its directory and profile main content contain 1,340 links, all internal. The independently maintained Library and general studio sources retain their own provenance.

## New files

- docs/scientists-source.md is the offline PDF transcription.
- scripts/build-scientists.mjs parses, classifies, checks and counts the manuscript, then writes both JSON collections and DATA_REVIEW.md.
- src/components/ScientistPlayLink.astro carries a deliberate playback request into Create.
- src/data/studio-presets.json preserves the independent studio and viewer examples.
- docs/SCIENTISTS_RESET_MANIFEST.md records this inventory and cleanup.
