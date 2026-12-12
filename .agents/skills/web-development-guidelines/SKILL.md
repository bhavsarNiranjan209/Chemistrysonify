---
name: web-development-guidelines
description: Apply the ChemistrySonify engineering guidelines when building or reviewing a web feature.
---

1. Read docs/WEB_GUIDELINES.md and the owning data, mapping or design document.
2. Keep routes static where possible. Validate records and preserve public URLs and their state. Check scripts against the route budget and CSP.
3. Use the QA and motion skills for interaction changes. Check lint, formatting, strict types, unit tests, production output and browser results with npm run verify.
4. Document dependency costs, architectural choices and measured results in PROGRESS.md.
