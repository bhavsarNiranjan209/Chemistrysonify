# Implementation log

## About and Privacy · 2 January 2027

About connects the water example to Create, explains the two ways of choosing pitches and groups the data, software and font credits with their licences. NiJo Bros is the only team credit. Privacy explains what would change if Google advertising or analytics were enabled. Both remain off.

The build produced 235 source pages and 4,446 translated pages. All 74 unit tests, lint, typecheck and 812 route visits passed. After the last About wording changes, Chrome checked both pages in all 20 languages at 320, 390 and 1440 px with no overflow, console errors or external requests. English and Arabic screenshots are in `.qa/about5/`. The language audit found zero missing or unused messages.

## Cloudflare Pages · 2 January 2027

Pages Functions now personalize shared Create links and render the 1200 × 630 PNG. The image endpoint uses `@resvg/resvg-wasm` 2.6.2 because the previous renderer relied on a native Node module and filesystem access. The WebAssembly module runs only in the function. Old share image URLs redirect to `/share-image`.

The licensed fonts in `public/share-fonts/` come from Expo Google Fonts (Arimo and Noto Sans Arabic 0.4.3, Noto Sans JP, KR and SC 0.4.4) and Fontsource (Noto Sans Math 6.0.0). The East Asian subsets cover the Chinese, Japanese and Korean locale strings. Regenerate them with subset-font 2.10.0 when adding new characters. The math subset covers ⇌, ⇄, ⇋ and ⟶.

## Flask logo · 31 December 2026

The supplied flask artwork was traced in `public/logo.svg`. Run `npm run build:icons` to regenerate the SVG favicon, PNG and ICO files, and the default 1200 × 630 share image. The navbar, footer and browser tabs use a heavier stroke so the white flask stays visible at small sizes. Studio share cards use the 192 px icon.

The build, all 70 unit tests, lint, typecheck and language coverage passed. All 4,681 HTML documents across 20 locales passed the icon and search checks. Chrome completed 812 route visits without failures. The navbar and footer also passed 32 layout checks across eight widths from 320 to 1440 px on the English and Arabic homepages, a shared water Studio link and the 404 page. Local screenshots in `.qa/logo/` include the favicon in Chrome history and both sizes from the browser cache.

## Production URL · 29 December 2026

The root build uses https://chemistrysonify.com. Its sitemap contains 4,680 unique page URLs across 20 locales. The search audit verified 4,681 documents and 98,280 alternate links with zero errors. The output contains no references to the old domain. The RSS channel and feed link use the production origin.

All 64 unit tests, strict types, lint and language coverage passed. Chrome verified the dark theme, contact destinations, direct routes, shared Studio and support links, and the noindex error page. General inquiries and feedback use hello@chemistrysonify.com. Technical support uses support@chemistrysonify.com. Privacy requests go to privacy@chemistrysonify.com and legal notices go to legal@chemistrysonify.com. The About link remains hidden. No deployment or secret changes were made.

## Search and answer coverage · 28 December 2026

The [keyword map](docs/KEYWORD_MAP.md) assigns 378 primary queries and 236 element variants to real routes and anchors. Run `node scripts/keyword-map.mjs` and format the Markdown to refresh it. The molecule guide draws on 103 Library entries, including a labelled ion. The reaction guide combines 24 Library records with six reviewed scientist examples. The parser, balancer and score engine supply the displayed notes. Chemistry data, model coordinates and mapping rules are unchanged.

The root and `/chemistry/` builds each produced 234 indexable pages per language, 4,680 sitemap entries and one noindex error page. The SEO audit checked 98,280 language and default references, internal reachability, metadata, JSON-LD, FAQ text, keyword destinations, robots and sitemap consistency. Both builds used the placeholder in `site.config.js`. The production URL was unset at that checkpoint. The wildcard robots rule permits AI crawlers.

Chrome passed 812 route visits across all source pages and each translated template. The largest initial script load on a reference page was 2,627 bytes. The browser interaction, structure, audio, language and lesson suites passed, along with 64 unit tests, strict types and lint. The language inventory checks message coverage. Fluent review remains advisable. The repository-wide format check flags Windows line endings and pre-existing formatting in `docs/legal-drafts.md` and `tests/law-models.test.js` after accounting for line endings.

## Element and scientist viewer coverage · 2 December 2026

Library tiles, element pages, scientist items and Studio trends now use the same SVG and WebGL structure selection. The catalog supplies 96 standard-state forms. The other 22 elements open with a labelled neutral atom and an explanation. Explicit atomic examples and shell playback open on the electron shells. The element inspector names the nucleus and each selectable electron. Shared links restore the selected element, form or isomer, and exported PNGs use the displayed structure.

The browser suite opens all 118 Library drawers and element detail pages in both dimensions and follows the model links for all 271 playable scientist items. It also checks the 92 named structures, reaction schemes, WebGL fallback, and separate electron markers on a phone-sized display.

## Tooling migration · initial inspection, 22 November 2026

The active root package started with Vite 8.3.8 for the six-entry static build and Playwright Core 1.62.1 for installed-browser testing. These were the only direct packages, both development tools. Browser code was JavaScript ES modules, with hand-written CSS custom properties, a data-theme switch, HTML entries and Web Audio. AGENTS.md described this architecture accurately but omitted versions, the independent audio-browser check and the separate inactive spiffy-sphere Astro starter. Root scripts were npm run dev, npm run build, npm test, npm run test:browser and npm run preview. Node 24.19.0 and npm 11.17.0 were used for inspection.

The root HTML directories owned routes; src/chem, audio and viz owned framework-free computation and rendering; src/core, pages, ui and styles owned interaction and presentation. src/data held records; tests, scripts and public held checks, import tools and static assets. Stack decision B replaces the root Vite entry generator with Astro static pages. Stages: preserve the original routes and state, validate and generate the new content routes, then enforce tooling, CSP and browser/performance checks. The original prototype and independent starter remain reference materials.

## Release settings

site.config.js owns siteUrl (https://chemistrysonify.com) and feedbackUrl (mailto:hello@chemistrysonify.com). The About feedback link remains hidden.

Step 0 — Inspected the prototype’s theme initialization, formula parser, Chord and Walk scheduling, oscillator bank, analyser and schematic. Use Vite with native ES modules because these features already use browser APIs directly. Independent HTML entries support static hosting and deep links. Preserve ChemistrySonify.html as the original reference. No animation framework is needed.

Stage A — All six static HTML entries built. Navigation, canonicals, JSON-LD, themes and the shell are generated from shared templates. The separate Astro sample is outside the product build.

Stage B — Completed the offline 118-element catalog, all-field drawers, f-block layout, keyboard navigation, comparison, basket, favourites and trend handoff. All four dataset tests passed. The full catalog adds about 8 kB gzipped when requested.

Stage C — Formula, mass, charge-conserving integer balancing and deterministic pitch tests passed. Browser audio fixtures exercised eight distinct non-silent waveforms, exports and transport. The PNG renderer passed a decoded-image check. End-to-end page checks follow.

Stage D — Implemented the molecular exhibit, live mapping explainer, About credits generated from the source documentation and shared motion preferences. Four molecular models rendered distinct images in Edge.

## Stage E verification · 22 November 2026

The production build and the separate /chemistrysonify/ build passed. Each emitted six documents, social metadata, canonicals, JSON-LD, assets, robots and a five-route sitemap. The placeholder warning appeared on both builds. The development and preview servers returned 200 on the five product routes and served the custom page with HTTP 404 for a missing nested path at both base paths.

| Check                   | Result                                                                                                                                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Node unit suite         | 12 passed. Coverage includes all 118 symbols, source fields, shell populations, nested groups, hydrates, ions, mass percentages, exact balancing, deterministic scores and decoded MIDI timing.                                                                                                                                |
| Built-site Chrome suite | Passed at / and /chemistrysonify/, desktop 1440px and phone 390px. No unexpected console errors, page exceptions or horizontal page overflow.                                                                                                                                                                                  |
| Library and Studio      | Verified arrow-key navigation, search/filter, favourites, persisted two-element basket, picker, reaction balancing, play/pause/resume/stop, shell and trend state and share-link note restoration. Iron’s drawer preview and studio motif agree on the first note and frequency. Sorted list and compare playback also passed. |
| Exports and synthesis   | Downloaded WAV, MIDI and PNG through their visible buttons. Verified nonzero PCM, MIDI events and PNG encoding. Separate Chrome audio tests passed for eight distinct waveforms, repeatable pluck, bounded peaks, real analyser, looping and transport. Edge decoded the snapshot and the three release PNGs.                  |
| Privacy and sharing     | The instrument worked with localStorage access denied. Copy link restored the same notes. Captured the native-share API payload in a browser fixture. The operating system’s share destination picker was outside the automated check.                                                                                         |
| Accessibility           | axe reported zero violations in 16 WCAG A/AA checks across both themes, including the six routes, open drawer and open picker. Browser checks exercised focus, named controls, keyboard navigation and reduced motion. A manual screen-reader session was not performed.                                                       |
| Project instructions    | Five repository skills passed the skill validator. Codex discovered the skills at .agents/skills. Four Cursor rules live in .cursor/rules.                                                                                                                                                                                     |

### Mobile Lighthouse

Measured locally against the production output with Lighthouse 13.6.0 and headless Chrome. These are simulated mobile measurements.

| Route        | Performance | Accessibility | Best practices | SEO |
| ------------ | ----------: | ------------: | -------------: | --: |
| Home         |         100 |           100 |            100 | 100 |
| Create       |         100 |           100 |            100 | 100 |
| Library      |          99 |           100 |            100 | 100 |
| How It Works |         100 |           100 |            100 | 100 |
| About        |         100 |           100 |            100 | 100 |

Moving About credits into the HTML build reduced measured layout shift from 0.103 to 0. The picker creates its 118 buttons on first use. Tile overlays were adjusted after contrast measurement. The page-transition opt-in is emitted in the document head after Chrome reported aborted transitions with the deferred stylesheet.

### Release handoff

Use Node 24, run npm ci and npm run build, then publish dist. README.md covers Cloudflare Pages deployment. The site has been verified locally. Live host deployment, production URL and feedback destination remain pending. ChemistrySonify.html preserves the prototype and the root build excludes the separate Astro starter.

## Astro migration implementation

The original Astro routes and reference directories passed the migration checks.

The root now uses Astro 7.4.13 in static mode with strict TypeScript 6.0.3 for templates, route code and content validation. Existing browser modules remain JavaScript. The data-loading and MIDI serialization modules also opt into strict JSDoc checking. Vite 8.3.8 remains an internal dependency of Astro and the official Tailwind integration. The old HTML entry copies, custom Vite shell generator and shared multi-page dispatcher were retired after the six-route regression suite passed. An external blocking theme initializer allows a same-origin-only script policy. No client framework or CSS reset was added. Astro routes emit the sitemap and robots file for the configured origin and base.

| Direct development dependency | Installed version | Purpose                                                          |
| ----------------------------- | ----------------- | ---------------------------------------------------------------- |
| astro                         | 7.4.13            | Static templates, paths, build and validated content collections |
| tailwindcss                   | 4.3.5             | Generate semantic utilities from the shared tokens               |
| @tailwindcss/vite             | 4.3.5             | Official Tailwind plugin for Astro's Vite pipeline               |
| typescript                    | 6.0.3             | Check strict application types and typed JS boundaries           |
| @astrojs/check                | 0.9.12            | Check template expressions, route props and TypeScript           |
| @types/node                   | 24.19.2           | Node API types for build-time code                               |
| eslint                        | 10.15.0           | Static checks and enforcement of unsafe-code rules               |
| @eslint/js                    | 10.0.1            | Recommended JavaScript rule set                                  |
| typescript-eslint             | 8.73.0            | Parse and lint TypeScript                                        |
| eslint-plugin-astro           | 3.2.1             | Parse and lint Astro templates                                   |
| globals                       | 17.14.0           | Correct browser and Node global names by file scope              |
| prettier                      | 3.10.1            | Deterministic source formatting                                  |
| prettier-plugin-astro         | 1.1.2             | Format Astro templates                                           |
| prettier-plugin-tailwindcss   | 0.8.1             | Sort classes using the project's Tailwind stylesheet             |
| playwright-core               | 1.62.1            | Exercise the built site in installed Chrome or Edge              |

All direct packages support the build, type checks or development verification. Static content uses no hydration runtime. The official Vite plugin avoids a second CSS build step. The Astro and TypeScript linter/formatter adapters allow the same commands to cover mixed sources.

| Location                               | Current ownership                                                         |
| -------------------------------------- | ------------------------------------------------------------------------- |
| src/pages, src/layouts, src/lib        | Static HTML routes, SEO endpoints, shared document and typed helpers      |
| src/content.config.ts, src/data        | Validated element, playable and scientist records, compound lookup        |
| src/client, src/core, src/ui, src/i18n | Per-page interactions, theme/menu, state, UI helpers and English messages |
| src/chem, src/audio, src/viz           | Framework-free calculations, synthesis, exports and visualizations        |
| src/styles, public                     | Custom properties, Tailwind utilities, assets and host headers            |
| tests, scripts                         | Unit, browser and route checks; source import tooling                     |
| docs, .agents/skills, .cursor/rules    | Web guidelines, source notes, reusable skills and editor rules            |

Commands from the root: npm ci, npm run dev, npm run lint, npm run format:check, npm run typecheck, npm test, npm run build, npm run preview, npm run test:browser, npm run test:audio and npm run test:routes. npm run verify executes the release checks in order. Output is dist. BASE_PATH selects project-site hosting. site.config.js owns the site origin, sibling site and feedback destination.

Integration references: [Astro static content collections](https://docs.astro.build/en/guides/content-collections/), [official Tailwind Astro installation](https://tailwindcss.com/docs/installation/framework-guides/astro), [Astro TypeScript checking](https://docs.astro.build/en/guides/typescript/).

## Astro release verification · 22 November 2026

The final artifact contains 227 HTML documents and 226 indexable sitemap entries. Six original product/404 URLs remain reachable. The two reference directories, 118 element pages, 100 scientist profiles and 3D viewer are generated statically. Home links to Create for audio. How It Works retains the interactive mapping explainer. Reading pages receive only the early theme and navigation scripts.

| Verification                        | Measured result                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lint, format and strict type checks | ESLint and Prettier passed. Astro checked 41 files with zero errors, warnings or hints.                                                                                                                                                                                                                                                                                                       |
| Unit and invalid-data checks        | All 12 units passed. Three independent, isolated Astro builds rejected an out-of-range atomic number, a duplicate scientist ID and an unsourced playable formula, respectively.                                                                                                                                                                                                               |
| Built-site visits                   | 227 HTML routes × 2 saved themes × 2 deployment bases (/ and /chemistrysonify/), 908 visits in installed Chrome. Both sweeps applied the emitted CSP, checked headings and canonical URLs, and reported zero console, network or CSP failures.                                                                                                                                                |
| Client payload                      | All 220 directory/detail pages stayed within 1,221 bytes of uncompressed shared JS, below the 3 KiB ceiling.                                                                                                                                                                                                                                                                                  |
| Visual comparison                   | Preserved Phase 2 desktop references for all six original routes in both themes and a full-page mobile Home reference. The final mobile Home comparison measured 0% changed pixels at the test threshold. Desktop differences include the Scientists navigation item, the element-reference link, additional studio presets and the 3D control link.                                          |
| Studio and viewer                   | Desktop/mobile interaction checks covered theme persistence, formula parsing, URL restoration, basket, exports and actual downloads. Chrome exercised native Web Audio synthesis, analyser data, pause/resume, loop and stop. The transport test now waits for the audio clock. At phone width, changing the 3D angles changed canvas pixels; Reset and the methane handoff to Create passed. |
| Local serving                       | Astro development and preview servers served representative legacy and new paths, including the branded missing-page response with HTTP status 404.                                                                                                                                                                                                                                           |
| Skills                              | Official skill-validator checks passed for astro, tailwind-css and web-development-guidelines.                                                                                                                                                                                                                                                                                                |

The build prints its release warning with the configured example origin. Production URL, feedback destination and live hosting remain pending. The static-host CSP was tested locally using the output _headers.

### Controlled migration Lighthouse comparison

Median of three cold navigations per route with Lighthouse 13.6.0 and headless Chrome 157 on Windows. Both builds used the same loopback server, gzip, mobile viewport, simulated CPU throttling and network profile. Scores are Performance / Accessibility / Best Practices / SEO. The 3D, scientist and element pages are new.

| Route          | Previous Vite build   | Final Astro build     | Initial JS transfer (bytes) |
| -------------- | --------------------- | --------------------- | --------------------------: |
| /              | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |                       10626 |
| /create/       | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |                       30180 |
| /library/      | 99 / 100 / 100 / 100  | 100 / 100 / 100 / 100 |                       20498 |
| /how-it-works/ | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |                       18084 |
| /about/        | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |                        1119 |
| /elements/fe/  | New route             | 100 / 100 / 100 / 100 |                        1119 |
| /3d/           | New route             | 100 / 100 / 100 / 100 |                        4270 |

The Library performance median increased from 99 to 100. Other existing routes retained their previous four category medians. These are local laboratory measurements. The original and migrated audit reports and screenshot comparisons live in the ignored .qa directory.

## Phase 3 · 22 November 2026

Astro renders the Scientists directory, 100 scientist profiles and 118 element profiles from the validated collections. The directory adds a name and award-year filter. With JavaScript disabled, all 100 profile links are visible. Playable validation now checks the compound name and formula together. Three isolated builds exercised an out-of-range atomic number, a duplicate scientist ID and a mismatched playable formula. Each failed during content loading with its expected diagnostic. On Windows, Node 24.19.0 also printed a libuv assertion while exiting these deliberately failed builds.

The official sitemap integration (`@astrojs/sitemap` 3.7.6) emits the sitemap index and its 226 page URLs. The original sitemap.xml path serves a copy of the generated index. The route suite compares the complete list against the built HTML at either deployment base. Native cross-document transitions use a render-blocking stylesheet before the theme initializer and respect the reduced-motion preference. [Astro sitemap integration](https://docs.astro.build/en/guides/integrations-guide/sitemap/) · [Astro view transitions](https://docs.astro.build/en/guides/view-transitions/)

Create imports the Three.js viewer on the first opening of the 3D panel. Three.js 0.187.0 provides mesh geometry, lighting and WebGL rendering. Its type definitions, `@types/three` 0.187.0, are a development dependency. The viewer chunk measures 534,906 bytes before compression and 131,956 bytes gzipped. Vite flags its uncompressed size. The browser interaction test checks that the initial load skips the chunk and reopening the panel reuses it. The four existing artistic models supply the coordinates. A canvas renderer covers browsers without WebGL 2.

Strict TypeScript covers the formula parser, balancer, mass calculation, score, instruments, Web Audio engine, MIDI export, limiter curve and molecular geometry. From the root, run `npm run typecheck` for strict diagnostics, `npm run build` to generate the static site, and `npm run verify` for the full verification suite.

Verification passed at both / and /chemistrysonify/. Astro reported zero type diagnostics, 15 unit tests passed, and each build produced 227 HTML pages. Chrome completed 908 route visits across both themes and deployment paths. The maximum measured JavaScript on a directory or detail page was 1,822 bytes uncompressed. The interaction suites also exercised filtering, the first-open viewer request, model rotation, unsupported formulas, repeated opening, audio and exports.

## Scientists reset

The owner manuscript and build-time review replace the original directory.

The local PDF transcription contains entries 1–100 in order. The generator counted 300 rows and 116 distinct playable inputs. Root and project-site Chrome sweeps each visited 227 pages in both themes, for 908 visits. Real links from the directory, profile and Home opened Create and started playback. Checks exercised sharing, scientist export names, MIDI track text and the rendered PNG caption. The largest directory or detail script payload measured 2,395 bytes uncompressed.

## Create viewer · Stages F–H

Step 0 regenerated the manuscript catalog. Its 100 profiles and 300 rows retain 271 ready, three concept-only and 26 needs-data decisions. Five focused checks passed for the parser, catalog, shared scores, laws and existing geometry. Stages G and H reuse the manuscript directory, profiles, Create links and export context.

## Stage I · Create viewer

The 3D selector lazy-loads the existing Three.js dependency and its OrbitControls addon. One instanced atom mesh and one instanced highlight mesh serve each visible species. The renderer caps device pixel ratio at two, reduces mesh detail on narrow screens and releases replaced geometries, instance buffers and materials. Hidden surfaces and background tabs suspend drawing. Formula, element, reaction and scientist handoffs share the studio’s selection and audio clock. The optional hydrogen orbital illustrations are deferred.

## Stage J · Viewer and directory verification

Mobile Lighthouse 13.6.0 ran three cold loads per page. Create scored 100, 100 and 100 for performance. Scientists scored 95, 100 and 100 after the filter controls were given their space in the initial HTML. Both pages recorded zero cumulative layout shift and scored 100 for accessibility, best practices and SEO on every run. With JavaScript disabled, all 100 scientist cards remain readable.

The coordinate catalog contains 62 sourced structures, with optional idealised versions for water, methane, ammonia and carbon dioxide. Of the 235 manuscript T7 occurrences, 162 open sourced coordinates, 46 open atom schematics and 18 open composition schematics. The remaining nine are read-only. These counts include repeated mentions of the same substance.

The root release suite passed strict type checking, lint, formatting, all 22 unit tests, audio checks and Chrome interaction tests. The viewer tests exercised mouse, emulated touch and keyboard controls, atom inspection, themes, reduced motion, sharing, missing WebGL and forced context loss. The number of live WebGL buffers stayed at 16 through 12 molecule replacements. Chrome tested narrow layouts at 375 CSS pixels. Physical-device and manual screen-reader tests remain open.

The root and /chemistrysonify/ production builds each generated 227 pages. The route checks visited every page in light and dark themes at both paths, for 908 Chrome visits. The interaction suite passed at both paths, including scientist playback, sharing and WAV, MIDI and PNG exports.

## Scientists directory redesign

The static directory renders 100 manuscript entries as cards and as a ten-column table in file order. Name search, fields, eras, types, sort order and the selected view round-trip through the URL. Element chips use only parseable entries from each scientist’s written formulas. Item previews remain on the profile pages.

The root release suite passed 25 unit tests and 454 themed route visits. Chrome exercised both views at 1440, 800 and 390 pixels in both themes, including reduced motion, URL restoration, keyboard navigation, equal card heights and the first-ready Create links. Across three local mobile Lighthouse runs the directory scored 99, 100 and 100 for performance and 100 each time for accessibility, best practices and SEO. All three measured zero cumulative layout shift.

The /chemistrysonify/ build also passed the interaction suite and all 454 themed route visits, bringing the total across both deployment paths to 908. The largest initial directory or detail script payload measured 2,320 bytes uncompressed.

## Mobile Studio and four-task verification

At the 780px Studio stacking breakpoint, a fresh Play reveals the visuals only when both the active structure and the spectrum are outside the usable viewport. The Play click starts audio before scrolling. The floating transport shows the current selection, Play/Pause and Stop, with its own space below the scrolling page. Resume, Restart, natural completion and automatic scientist playback do not trigger the visualizer scroll. The original Play button keeps focus. Reduced motion uses an instant jump.

The final root release suite passed lint, formatting, strict types, all 27 unit tests, the production build, audio checks, browser interactions and all routes. The project-site build at /chemistrysonify/ passed its interaction and route suites. Across both paths, Chrome visited 227 pages in each theme, for 908 visits with clean consoles.

The Studio tests at 390 × 844 checked audio user activation and ordering, focus, both motion settings, bar visibility and controls, the current formula, playback completion and the already-visible case. Home tests checked drag inertia, keyboard rotation, reset, the hint, poster and WebGL fallback, touch scrolling and audio isolation. Directory tests compared all 100 cards’ chips with the written formulas and exercised both views at 1440, 800 and 390 pixels in both themes and motion settings. Touch checks used Chrome emulation.

### Home Lighthouse comparison

The baseline is a separate production build of commit `824aa48` with the static Home artwork. Both versions used the same Chrome, local gzip server and mobile Lighthouse configuration. Measurements below are medians of three cold navigations. The new Home scored 100 in every category in all three runs.

| Home              | Performance | Accessibility | Best practices | SEO | First contentful paint | Largest contentful paint | Cumulative layout shift |
| ----------------- | ----------: | ------------: | -------------: | --: | ---------------------: | -----------------------: | ----------------------: |
| Static artwork    |         100 |            96 |            100 | 100 |                 0.91 s |                   0.91 s |                       0 |
| Interactive water |         100 |           100 |            100 | 100 |                 0.90 s |                   1.28 s |                       0 |

The poster was the new largest paint, 0.37 s later under simulated mobile throttling. The compact mobile poster is embedded in the HTML and the 3D renderer loads separately. The four featured molecule cards reuse the original artwork as static images. Featured scientist names have larger touch targets.

### Files across Tasks 1–4

| Area       | Created                                                                                                                                                                                                    | Changed or deleted                                                                                                                                                              |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scientists | `src/lib/scientist-chips.ts`, `src/ui/category-colour.ts`, `src/styles/scientists.css`                                                                                                                     | `src/pages/scientists/index.astro`, `src/client/scientist-filters.ts`, `src/client/library.js`, `src/components/ScientistPlayLink.astro`, `src/styles/utilities.css`            |
| Home       | `src/client/home.ts`, `src/assets/water-poster.webp`, `src/assets/water-poster-small.webp`, `src/assets/card-H2O.webp`, `src/assets/card-CO2.webp`, `src/assets/card-CH4.webp`, `src/assets/card-NH3.webp` | `src/pages/index.astro`, `src/viz/model-scene.ts`, `src/styles/base.css`, `src/i18n/en.js`, `src/components/FeaturedScientists.astro`. Deleted the former `src/client/home.js`. |
| Studio     | `src/client/mobile-transport.ts`                                                                                                                                                                           | `src/client/studio.js`, `src/pages/create/index.astro`                                                                                                                          |
| Tests      | `tests/scientist-directory.test.js`, `tests/scientists-browser.mjs`, `tests/home-viewer-browser.mjs`, `tests/mobile-transport.test.js`, `tests/mobile-transport-browser.mjs`                               | `tests/browser.mjs`                                                                                                                                                             |
| Guidance   |                                                                                                                                                                                                            | `DESIGN.md`, `PROGRESS.md`, `docs/WEB_GUIDELINES.md`, `.agents/skills/3d-viewer/SKILL.md`                                                                                       |

## 2026-12-30 · Discover and Create checkpoint

Library keeps the periodic table and its element bookmarks. Discover houses the 156 Special Chemistry entries. The shared navigation and footer point to both, and old collection bookmarks open Discover. The standalone model viewer has retired. Its URLs redirect to Create with a permanent host rule and a client fallback for static hosting.

Create formats symbols and subscripts as you type and keeps plain digits in shared URLs. Explicit CO and Co remain distinct. The viewer exposes its vibration setting next to the structure name and respects reduced motion. The WAV button still opens both audio and MIDI options. Scientists shows 100 scientists, 300 items and 271 playable entries at phone and desktop widths. Support keeps its existing amount validation without displaying the range.

Root and project-path builds passed SEO checks for 4,680 sitemap URLs across 20 languages. The language audit found zero missing and zero unused keys. All 67 unit tests and 812 Chrome route checks passed. Desktop and phone screenshots are in the local `.qa/polish3/` folder.

## 2027-01-01 · Periodic Table checkpoint

The Periodic Table keeps its existing URL and element bookmarks. The navigation, footer, page title, accessibility labels and scheduled blog links use the new name. Discover cards now open Create through one 2D/3D link, while Play previews the selection on the card. The element drawer keeps its inline controls and offers the same 2D/3D link.

The browser checks covered 29 elements, 102 compounds and 24 reactions with their original structure IDs. All 70 unit tests and 812 Chrome route visits passed. The root and project-path builds each passed the SEO audit for 4,680 sitemap URLs. All 20 locales have zero missing and zero unused messages. Local screenshots are in `.qa/periodic/`.
