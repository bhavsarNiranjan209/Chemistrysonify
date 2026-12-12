# ChemistrySonify

Turn Chemistry Into Music. Type a formula. See its structure. Hear its sound.

## Run locally

From the workspace root, use Node 24 (minimum 22.23.4) and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Astro. The static site includes Home, the formula studio, Library, How It Works, About, 3D viewer, two directories, 100 scientist profiles, 118 element profiles and the custom 404. ChemistrySonify.html preserves the original prototype.

## Build and verify

Read [Web development guidelines](docs/WEB_GUIDELINES.md) for the page budgets, security policy, browser baseline and pre-commit checks.

```sh
npm run verify
npm run preview
```

Individual checks are npm run lint, npm run format:check, npm run typecheck, npm test, npm run test:browser, npm run test:audio and npm run test:routes. Run the browser checks after building. Use npm run format to apply formatting.

The production build command is `npm run build`. It writes a static site to `dist/`. The browser suite starts its own loopback server and uses installed Google Chrome. To use Microsoft Edge in PowerShell, set `$env:BROWSER_CHANNEL='msedge'` before running the browser commands. Browser screenshots go to the ignored `.qa/` folder.

Astro builds the routes and validates the three content collections. Reference details render as static HTML with shared theme and menu scripts. The Scientists directory offers search, era filters, timeline and grid views. Each profile links to related scientists and its playable items. Run npm run build:scientists to regenerate the catalog and DATA_REVIEW.md from the owner manuscript. Create computes data curves, spectra and energy levels. Choosing 3D loads Three.js for element shells, curated molecules and side-by-side reactions. Open “View in 3D” in a Library drawer or share the current view and rendering style from Create. Geometry provenance and coverage are in DATA_SOURCES.md. The parser, balancer, score, instruments, limiter curve and model geometry are framework-free TypeScript. The official Astro sitemap integration indexes the generated routes at `sitemap-index.xml`. New templates and typed routes use strict TypeScript. Tailwind v4 utilities read the existing semantic CSS tokens. See PROGRESS.md for every direct development dependency.

## Release settings

| Value in site.config.js | Initial value                   | Used by                                                                      |
| ----------------------- | ------------------------------- | ---------------------------------------------------------------------------- |
| siteUrl                 | https://chemistrysonify.example | Canonicals, social metadata, JSON-LD, robots, sitemap and studio share links |
| mathSonifyUrl           | https://mathsonify.com          | Shared navigation and footer                                                 |
| feedbackUrl             | Empty string                    | About feedback link, visible when configured                                 |

Set the production URL and feedback destination. Use the origin for siteUrl and set BASE_PATH separately for subdirectory hosting. While the reserved example domain is configured, the build prints a release warning and shared links use the current preview origin so they open correctly.

## Static deployment

| Host             | Configuration                                                                                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Netlify          | Import the project root. The included netlify.toml selects Node 24, runs the production build and publishes dist.                                                      |
| Cloudflare Pages | Use the workspace root, build command npm run build, output directory dist and Node 24. The top-level 404.html handles missing paths.                                  |
| GitHub Pages     | Enable GitHub Actions in the repository’s Pages settings and run the included manual “Publish ChemistrySonify” workflow. It reads the Pages base path before building. |

To reproduce a project-site deployment locally in PowerShell:

```powershell
$env:BASE_PATH='/chemistrysonify/'
npm run build
npm run test:browser
npm run preview
```

Open the base path on the preview server. Unset BASE_PATH for a root deployment. Static hosts must serve directory indexes and the supplied 404.html on unknown document paths.

## Source map

| Location                                                                   | Contents                                                                                                                         |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| src/chem, src/data                                                         | Formula parser, integer reaction balancer, mass, 118 element records and compound aliases                                        |
| src/audio, src/viz                                                         | Deterministic scores, synthesized instruments, audio and MIDI export, structure, spectrum, piano roll, PNG and molecular artwork |
| src/core, src/pages, src/layouts, src/client, src/ui, src/i18n, src/styles | Shared chrome, URL state, page interactions, reusable controls, English messages and theme styles                                |
| public, tests, scripts                                                     | Icons, sharing image, manifest, data license, unit and browser checks, catalog regeneration                                      |
| .agents/skills, .cursor/rules                                              | Eight repository skills and seven editor rules                                                                                   |

See [DESIGN.md](DESIGN.md) for visual decisions, [DATA_SOURCES.md](DATA_SOURCES.md) for provenance and units, [MAPPING.md](MAPPING.md) for audible decisions and [PROGRESS.md](PROGRESS.md) for measured results.

## Interpretation and limits

The catalog keeps missing measurements and standard weights unavailable. Unambiguous, supported reactions can be balanced with exact integer arithmetic. Underconstrained equations prompt for a simpler set of species. Known molecular examples have connectivity diagrams. A generic formula displays atom composition because its text alone cannot determine an isomer. MIDI records pitches, timing and instrument hints. A receiving synthesizer determines its sound.
