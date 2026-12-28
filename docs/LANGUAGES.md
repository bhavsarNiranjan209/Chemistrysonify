# Language coverage

The catalogues cover the periodic table, the loading screen and the ball-and-stick viewer, including the Together and Separate reaction layouts.

## How switching works

US English uses the original paths. Each additional language has a directory, for example `/fr/elements/fe/` or `/ar/molecules/`. During the production build, `scripts/localized-pages.mjs` renders each translation from the original HTML with the same message rules as the browser. It localizes metadata, structured data, links and visible text. The sitemap receives the extra URLs. The custom 404 stays out of both the sitemap and the language clusters.

The globe opens the language picker. The default routes retain live switching and save the choice as `cs-language`. An explicit language path wins over storage. On those pages changing languages opens the selected alternate, keeping the query and fragment. Unsaved controls that are absent from the URL reset on document navigation. Static pages use the translated HTML immediately and load runtime translations on interaction. Astro dev serves the original routes. Use a build and preview to test direct language URLs.

The 20 choices are US and UK English, Spanish, Portuguese, French, German, Italian, Norwegian Bokmål, Danish, Dutch, Swedish, Finnish, Irish, Māori, Malay, Luxembourgish, Japanese, Simplified Chinese, Korean and Arabic. UK English uses a small spelling override file. The original English copy contains some British spellings.

The catalogues use English message text as keys. Dynamic text uses the same fragment rules in the client and the audit. Keep user input, element symbols, equations, note values, option values, source links and URL identifiers independent of translated labels. Keep original model names in data attributes. New generated messages need representative examples in the coverage script.

## Verification

Run `npm run build` before `npm run languages:check`. The check reads all rendered English source files including policy pages and templates, text alternatives and form hints. It also reads client string literals, the shared English messages, law labels, model data, element names, example score reasons and a list of dynamic messages. It checks missing or malformed entries, numeric placeholder counts, stale keys and selected controls. It writes `.qa/languages/inventory.json` and `.qa/languages/coverage.json`. Group counts overlap.

The source inventory covers 235 HTML pages and 2,166 distinct keys. Each of the 18 non-English files must contain every inventoried key. The audit checks numeric and named placeholders and rejects English copies of selected export, loader, library and viewer messages. It reports exact matches separately for shared terms and names. English uses the source plus UK overrides.

Run `npm run test:orbital` after building to check translated orbital controls, configuration qualifiers and shortcut help. The screenshots and measured navigation timings are in `.qa/orbital/`. The unit suite writes the 118-element reference comparison to `.qa/orbital/inventory.json`.

Run `npm run test:how` after building to check the interactive lesson in all 20 languages. The test checks that changing language preserves the selected formula, view and sound settings. Desktop and mobile screenshots go to `.qa/how-it-works/`.

Run `npm run test:seo` to check the full [keyword map](KEYWORD_MAP.md), all 4,681 HTML files, localized canonical and alternate links, page and social metadata, schema, internal navigation, sitemap and robots. Run `npm run test:routes` for Chrome visits to each source route with both legacy theme preferences and mobile visits to each translated template. Set `ALL_LOCALES=1` to visit every individual translation in Chrome with both preferences.

Run `npm test` for the dictionary and notation checks. Run `npm run test:languages` to check all 20 choices in Chrome. It tests both pickers, the selected pill, lazy requests, persistence, Arabic layouts, policy pages, library search and result counts, the scientist dialog, accessible model labels, Studio playback and switching back to English. The browser report and screenshots go to `.qa/languages/`.

## Export verification

Run `npm run test:exports` after building. Chrome opens the export dialog in all 20 languages and compares its controls, options and accessible names with the shipped catalogues. The tests check the generated PNG and video dimensions, changing frames, watermark contrast, decoded audio and synchronization. They also exercise score downloads, retry, muted video and simulated mobile sharing.

The results in `.qa/export-watermark/` include `languages.json`, dialog screenshots, downloaded files and decoded video frames. For generated descriptions, keep `{title}`, `{size}` and `{name}` intact when changing word order. The canvas renderer translates captions before drawing. Chemical notation, file extensions and the ChemistrySonify watermark stay unchanged.

## Review status

The translations combine existing offline machine translations, sentence-level policy translations, hand-edited navigation, playback and reaction terms, and element names described in DATA_SOURCES.md. The Māori catalogue retains 88 English element names and the Malay catalogue retains four. Policy pages identify machine translation and offer the English text. Inventory coverage cannot establish linguistic accuracy or exhaust all combinations of runtime input. The translations, especially policy and scientific prose, need review by fluent readers before publication.
