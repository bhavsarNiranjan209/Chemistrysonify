# Language checkpoint

The languages worktree starts at `32cee9b`. The dictionaries also contain the Together and Separate labels and related reaction messages from `5899fa8`. The controls themselves belong to the newer viewer.

## How switching works

The static HTML is the default English source. The header globe and Home formula player open one native settings dialog. The choice is stored as `cs-language`. The early initializer sets the document language and Arabic direction. Opening settings loads the translator. Selecting a translation or revisiting with a saved translation fetches only that site's selected JSON file. Returning to the English source requires no download.

The 20 choices are US and UK English, Spanish, Portuguese, French, German, Italian, Norwegian Bokmål, Danish, Dutch, Swedish, Finnish, Irish, Māori, Malay, Luxembourgish, Japanese, Simplified Chinese, Korean and Arabic. UK English uses a small spelling override file. The original English copy contains some British spellings.

The catalogues use English message text as keys. Dynamic text uses the same fragment rules in the client and the audit. Keep user input, element symbols, equations, note values, option values, source links and URL identifiers independent of translated labels. Keep original model names in data attributes. New generated messages need representative examples in the coverage script.

## Verification

Run `npm run build` before `npm run languages:check`. The check reads all rendered HTML files including policy pages and templates, text alternatives and form hints. It also reads client string literals, the shared English messages, law labels, model data, element names, example score reasons and a list of dynamic messages. It checks missing or malformed entries, numeric placeholder counts, stale keys and selected controls. It writes `.qa/languages/inventory.json` and `.qa/languages/coverage.json`. Group counts overlap.

The checkpoint inventory covers 230 HTML pages and 2,240 distinct keys. It includes 173 Privacy, 129 Terms, 124 Contact, 718 client, 194 viewer and 17 forward-compatible reaction keys. Each of the 18 non-English files contains every inventoried key. English uses the source plus UK overrides. The report counts exact matches with source text separately.

Run `npm test` for the dictionary and notation checks. Run `npm run test:languages` for a Chrome exercise of the two pickers, the selected pill, all locales, lazy requests, persistence, Arabic layouts, policy pages, search, the scientist dialog, Studio playback, English restoration and screenshots. The browser report and screenshots go to `.qa/languages/`.

## Review status

The translations combine existing offline machine translations, sentence-level policy translations, hand-edited navigation, playback and reaction terms, and element names described in DATA_SOURCES.md. The Māori catalogue retains 88 English element names and the Malay catalogue retains four. Policy pages identify machine translation and offer the English text. Inventory coverage cannot establish linguistic accuracy or exhaust all combinations of runtime input. The translations, especially policy and scientific prose, need review by fluent readers before publication.
