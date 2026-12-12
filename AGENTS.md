# ChemistrySonify

A browser instrument that maps element properties and formulas to music. The original single-file prototype is a reference. The root builds static Astro pages. Use strict TypeScript for new routes and client work, semantic Tailwind utilities alongside the existing CSS, and framework-free Web Audio modules.

## Working map

src/pages owns routes, src/layouts owns the shared document, src/content.config.ts validates the three collections and src/data holds the source records. src/client wires interactive pages to src/chem, src/audio, src/viz and src/ui. src/styles owns the CSS and Tailwind theme mapping. public/ holds assets, the early theme initializer and host headers. tests/ holds unit and real-browser checks. The separate spiffy-sphere starter is outside the root build. See DESIGN.md, DATA_SOURCES.md and MAPPING.md before modifying their domains.

## Commands

Use Node 24 and npm ci. Run npm run dev, npm run build and npm run preview from the root. Before a release commit run npm run verify (lint, format check, strict types, unit tests, build, interaction, audio and all-route browser suites). Run npm run format to apply formatting. See docs/WEB_GUIDELINES.md, DESIGN.md and PROGRESS.md for budgets, decisions and resolved package versions.

## Conventions and hard rules

- Use ES modules and separate chemistry calculations from DOM and audio context state.
- Never use eval() or new Function() on user input. Never put user text into innerHTML.
- Never invent chemical data. Record reputable sources in DATA_SOURCES.md. Store unknowns as null and display “Not available”.
- Label each sonification as Artistic or Physics-based. The output is a designed interpretation, not the real sound of a molecule.
- Educational content only. No synthesis routes, procedures or quantities for hazardous substances.
- Use only dark and light themes. Respect prefers-reduced-motion. No console errors or fake buttons.

## Definition of done

- [ ] Set the production URL and feedback destination.
- [x] A. Static route entries, shared navigation and persistent theme build successfully.
- [x] B. Source coverage and validation for 118 elements, accessible Library and URL handoff.
- [x] C. Studio parsing, balancing, audio controls and exports verified.
- [x] D. Home, explanation, About and motion work on desktop and mobile.
- [x] E. Production and base-path build, browser workflows and release evidence recorded.
- [x] Stack B. Astro collections, strict checks, Tailwind tokens, static CSP, developer guidelines and both deployment paths verified.

## Release settings

Edit site.config.js. siteUrl defaults to https://chemistrysonify.example (placeholder), mathSonifyUrl to https://mathsonify.com, and feedbackUrl to the empty string (link hidden).

## Scientist and viewer work

Use the scientists-data and 3d-viewer skills. Keep draft provenance and item-level decisions in DATA_REVIEW.md. Reviewed scientist links use stable slugs and item IDs. Ship Play only for ready, computable items. Keep model coordinates, conformer IDs, atom numbers and bond orders together.
