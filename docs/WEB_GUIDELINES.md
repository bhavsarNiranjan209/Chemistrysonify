# Web development guidelines

## Route and document structure

The root is an Astro static project. Put pages and static endpoints in `src/pages/`, shared document chrome and SEO in `src/layouts/Page.astro`, and build-time helpers in `src/lib/`. Use a unique descriptive title, one h1, headings in reading order, a main with id="main", and a labelled control for each action. The layout supplies the first-focus skip link, header, named navigation and footer. Use an anchor for navigation and a button for an action. Preserve the visible control name in its accessible name.

Render the complete reading experience for element and scientist pages at build time. Generate paths from validated collection IDs. Link through `href()` so navigation works under BASE_PATH. Keep `/library/#fe` working alongside `/elements/fe/`. The content collection is the owner of element and scientist detail routes; an array index is unsuitable as a permanent URL.

## CSS and themes

`src/styles/base.css` owns the two palettes, component classes and base layout. `contrast.css` adjusts the existing tile interaction. `utilities.css` imports Tailwind v4 utilities and maps semantic colours to the same custom properties. Use names such as bg-panel, text-ink and border-line. The dark variant follows data-theme on the document. The blocking script in public/theme-init.js applies the saved choice or the device preference before paint. Read DESIGN.md for measured pairs and component-specific values.

Use lowercase kebab-case component names and existing classes such as panel, stack, btn and tile. Use utilities for new local compositions. Repeated behaviour or a reusable pattern belongs in a component. Prefer the 4px spacing scale, the 560px, 780px and 1050px layout boundaries and the existing focus outline. Tailwind sm, md and lg use corresponding 35rem, 48.75rem and 65.625rem minimum widths. A legacy max-width rule applies at the boundary itself. Express purposeful exceptions as named constants or tokens and document their measurement. Use explicit units for chemical radii, seconds and frequencies.

## Scripts, types and state

Use TypeScript with Astro’s strict preset for new application code, collections and route props. Audio synthesis, score mapping, the limiter curve, parser, balancer and model geometry are framework-free TypeScript modules covered by unit and browser tests. Keep DOM wiring in src/client, pure computations in src/chem and src/audio, and drawing in src/viz. Pass inputs explicitly, give exported functions descriptive verb names, use camelCase for values and PascalCase for types. Avoid application globals. Keep source files focused on one task.

Load a route’s client entry through its own processed Astro script. Invoke the shared loadPage guard for recoverable boot failures. Defer Web Audio creation to a gesture. The URL carries q, el, els, trend and musical settings through URLSearchParams. Use src/core/studio-state.js for share URLs and control restoration. Guard localStorage and clipboard access and report actionable errors in labelled status areas. Validate input before rendering or synthesizing. Never evaluate user text or assign it to innerHTML. Render data with Astro escaping or DOM textContent. Trusted, fixed SVG paths and serialized, escaped JSON-LD are the limited uses of set:html.

## Accessibility and motion

Use the [UI and motion skill](../.agents/skills/ui-design-and-motion/SKILL.md) when designing an interaction. Use the [QA and accessibility skill](../.agents/skills/qa-and-accessibility/SKILL.md) for keyboard, focus, reduced-motion, diagram text and screen-reader checks. The shared definition of done is in AGENTS.md.

## Performance and dependencies

Use these budgets for a cold mobile load. JS transfer budgets refer to compressed, initial requests. Reading-page limits additionally include the uncompressed theme and navigation scripts.

| Pages                                                 |  Initial JS budget | Loading rule                                                                                 |
| ----------------------------------------------------- | -----------------: | -------------------------------------------------------------------------------------------- |
| Scientists, elements, both directories, About and 404 | 3 KiB uncompressed | Pre-render text and links. The Scientists directory adds a small optional filter.            |
| Home                                                  |  20 KiB compressed | Show the static water poster first. Load the shared 3D renderer when the exhibit is visible. |
| Library and How It Works                              |  35 KiB compressed | Fetch only route-required modules. Start audio on a gesture.                                 |
| Create                                                |  45 KiB compressed | Split visual and audio modules. Load the picker and Three.js viewer on first use.            |
| 3D                                                    |  20 KiB compressed | Load the shared molecular renderer only for the viewer.                                      |

Aim for mobile Lighthouse scores of at least 90 in every category, LCP ≤2.5s and CLS ≤0.1. Compare the median of three local measurements against the previous build under the same Chrome version, throttling and server settings. Inspect metric variance as well as the rounded score. Use system fonts. Give raster images dimensions, lazy-load below-fold images, and keep the large social preview out of page content.

Before adding a package, ask whether a platform API or an existing module meets the need. Record its exact resolved version, purpose, alternatives considered and build-time or browser impact in PROGRESS.md. A new browser dependency over 10 KiB compressed needs a measured size, explicit justification and a route-specific loading plan. Keep development tools out of client imports.

## Security and hosting

public/_headers is copied to the static output for hosts supporting that format, including Netlify and Cloudflare Pages. CSP permits same-origin scripts. The early theme initializer is a same-origin external file, so it needs no inline script exception. Keep inline handlers, eval, third-party scripts and tracking out of the build. Serialize JSON-LD as non-executable data and escape the less-than sign. The policy limits frames, forms, base URLs, objects, media, connections and fonts. X-Content-Type-Options, Referrer-Policy and Permissions-Policy are set alongside it. GitHub Pages does not apply custom response headers from this file; use a header-capable host or an upstream proxy when full enforcement is required. Verify actual response headers after deployment.

## Supported baseline

Target modern evergreen browsers supporting CSS custom properties, cascade layers, color-mix, native dialog, modules and Web Audio. Tailwind v4’s baseline is Chrome 111+, Safari 16.4+ and Firefox 128+. Native View Transitions, Web Share and clipboard support are feature-detected. Automated checks currently use installed desktop Chrome with mobile viewports; broader compatibility remains a release test on real engines. [Tailwind compatibility](https://tailwindcss.com/docs/compatibility)

## Development checks and Git

Use Node 24 and npm ci. Run npm run dev for development and npm run preview after a production build. ESLint checks JS, TypeScript and Astro templates. Prettier formats templates and sorts Tailwind classes against utilities.css. Run npm run format to apply formatting, then npm run verify before committing. The verification chain includes lint, format:check, typecheck, unit tests, production build, interactive browser checks, native audio checks and the all-route CSP/theme sweep. Set BROWSER_CHANNEL=msedge when using the supported local Edge installation for interactive tests. See README.md for nested deployment checks.

Make small commits by migration stage, with an imperative subject such as “Validate scientist IDs before generating routes”. Keep the lockfile, authored sources, reviewed data snapshots and intentional release artwork. Ignore node_modules, dist, .astro and .qa. Keep screenshots, browser profiles, generated route HTML and audit traces out of version control. Review any large data or image addition and record why it belongs in the shipped site.

## Documentation ownership

| File                                                     | Update when                                                                      |
| -------------------------------------------------------- | -------------------------------------------------------------------------------- |
| AGENTS.md and README.md                                  | Commands, project structure, release configuration or definition of done changes |
| DESIGN.md                                                | Tokens, component patterns, accessibility pairs, breakpoints or motion changes   |
| DATA_SOURCES.md and docs/CONTENT_SOURCES.md              | A source, data field, unit, provenance or selection rule changes                 |
| MAPPING.md                                               | A chemistry-to-sound rule, normalization or missing-value behaviour changes      |
| PROGRESS.md and ROADMAP.md                               | A stage, dependency, measurement, limitation or future commitment changes        |
| docs/WEB_GUIDELINES.md, .agents/skills and .cursor/rules | Engineering conventions or their enforcement change                              |
