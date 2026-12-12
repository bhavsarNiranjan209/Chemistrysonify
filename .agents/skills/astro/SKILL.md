---
name: astro
description: Create or change ChemistrySonify static routes, collections and deployment paths.
---

1. Start with the Page layout and the href helper. Generate scientist and element URLs from stable collection IDs in getStaticPaths.
2. Validate records and cross-record invariants in src/content.config.ts. Preserve unknown values and source URLs. Confirm a bad record fails the build.
3. Render reading content at build time. Import framework-free client code only in a page that uses it. Check static page script budgets.
4. Run typecheck, build and the all-route sweep. Rebuild with BASE_PATH for subdirectory releases and check canonical URLs, sitemap and 404.
