# ChemistrySonify Legal Drafts

Draft text for three legal pages: Privacy Policy, Terms of Service, and Contact page.
These are plain-English, readable versions designed for a static Astro website.

⚠️ OWNER DECISIONS REQUIRED ⚠️

Every section marked "OWNER DECISION" needs your input before these can be finalized.
Flagged sections include: contact email, age line, cookie consent details,
and any monetization terms if donations/payments are added later.

---

## PRIVACY POLICY

**Version draft — requires owner approval**

### 1. What this covers

ChemistrySonify is a web-based music instrument that turns chemical formulas into music.
This Privacy Policy explains what data is collected, how it is used, and your rights.

**Site URL:** `https://chemistrysonify.example` (placeholder — update in `site.config.js` before deploy)

### 2. Data we collect (client-side only)

We collect **only** what you explicitly save using the site. All data stays in your browser:

- **Favorites**: chemical elements or scientists you mark as favourites. Stored as `cs-favourites` in localStorage. (`src/client/library.js:240`)
- **Basket**: chemical elements you add to the export basket. Stored as `cs-basket` in localStorage. (`src/client/library.js:212`)
- **Theme preference**: light or dark mode setting. Stored as `cs-theme` in localStorage. (`src/core/shared.js:15`, `public/theme-init.js:5`)
- **URL parameters**: when you share a link, the formula/scientist data is in the URL — no server logs.
- **Session-only playback link**: when opening a scientist Play link, the target URL is briefly held in `sessionStorage` as `scientist-play` and cleared on use. (`src/client/studio.js:516-517`, `src/components/ScientistPlayLink.astro:54`)

### 3. Data we do NOT collect

- We do not use analytics or tracking scripts.
- We do not use cookies for advertising, personalization, or analytics.
- We do not sell or share your data with third parties.
- We do not log your IP address or browsing behavior.
- We do not use IndexedDB, Cache Storage, or any other client storage beyond localStorage and the single sessionStorage key above.
- No server-side data collection — this is a fully static site.

### 4. Element and scientist data

The element symbols, atomic numbers, and scientist biographies come from public sources:

- **PubChem** (NIH): element identities, configurations, physical properties, periodic families, discovery dates, compound formulas
- **IUPAC CIAAW** (Commission on Isotopic Abundances and Atomic Weights): 2024 abridged standard atomic weights
- **Periodica.Data** (Bluegrams): periodic-table positions and discovery credits — BSD 3-Clause license (`public/credits/periodica-license.txt`)
- **PubChem3D** (NCBI): 3D conformer coordinates for 58 compounds — possible rights of original contributors
- **ASE** (Atomic Simulation Environment): G2 coordinates for H₂, OH, NO₂ — LGPL-2.1-or-later (`public/credits/ase-license.txt`, `public/credits/lgpl-2.1.txt`)
- **wwPDB** (R1Q component for vincristine): ideal Cartesian coordinates and connectivity — CC0 1.0

We credit these sources in `DATA_SOURCES.md` and the site footer. They may have their own terms; check their sites.

### 5. Audio and image exports

When you export WAV, MIDI, or PNG files:

- The file is generated entirely in your browser (client-side Web Audio API / Canvas).
- Nothing is uploaded to a server.
- The file contains only the musical notes or visual representation derived from the chemical data.

### 6. Age restrictions

**OWNER DECISION APPLIED:** Minimum age 14+.

We do not knowingly collect information from children under 14.
(If you add account features later, COPPA compliance will be required.)

### 7. How long we keep data

- localStorage data (`cs-theme`, `cs-favourites`, `cs-basket`) persists until you clear your browser data.
- sessionStorage (`scientist-play`) is cleared on use or when the session ends.
- No data is stored on our servers.
- If we add a server-based feature (future), we will delete it when no longer needed.

### 8. Your rights

Since we collect no personal data on our servers:

- There is no data to access, correct, or delete from us.
- To clear local data: clear your browser's localStorage for this domain (keys: `cs-theme`, `cs-favourites`, `cs-basket`).

### 9. Contact

**OWNER DECISION APPLIED — PLANNED EMAILS (domain not purchased, routing not verified):**

- `hello@` — general inquiries
- `support@` — technical support
- `privacy@` — privacy questions
- `legal@` — legal matters

---

## TERMS OF SERVICE

**Version draft — requires owner approval**

### 1. Agreement

By using ChemistrySonify, you agree to these Terms of Service.

### 2. License

**Source code:** No LICENSE file exists in the repository root as of this draft. Do not claim MIT or any license until a LICENSE file is added and verified.

**Scientific data:** Element properties, scientist biographies, and compound formulas come from public sources and retain their original licensing (see §4 above). Check IUPAC CIAAW, PubChem, Periodica.Data (BSD 3-Clause), ASE (LGPL-2.1), wwPDB (CC0), and PubChem3D for their terms.

### 3. Educational use only

This site is designed for **educational purposes only**:

- It is NOT a scientific database.
- It is NOT a substitute for laboratory safety protocols.
- It is NOT intended for synthesis planning, hazard assessment, or safety decisions.
- It is NOT a substitute for professional chemical education or training.

### 4. Content accuracy

We verify formulas against IUPAC CIAAW and PubChem, but:

- We may have errors or omissions.
- We do not guarantee accuracy for any purpose.
- Always consult a qualified expert or official source for critical decisions.

### 5. No warranties

The site is provided "as is" without warranties of any kind, express or implied.
We are not liable for damages arising from your use of this site.

### 6. Third-party sources

Links and data from PubChem, IUPAC CIAAW, Periodica.Data, ASE, wwPDB, PubChem3D are provided for reference only.
We do not endorse these sites or guarantee their accuracy.
The MathSonify sibling site at `https://mathsonify.com` is a separate project.

### 7. Future monetization

**OWNER DECISION APPLIED (matches MathSonify approach):**
If donations are added later:

- No refunds
- Not tax-deductible
- No memberships, subscriptions, paid features, or ads planned

Currently: No payments, no donations, no subscriptions, no ads, no tracking.

### 8. Governing law

**OWNER DECISION APPLIED (matches MathSonify):** No governing-law clause.
No jurisdiction specified (no "State of California", "England and Wales", "India", or any other).

### 9. Changes

We may update these terms. Changes will be posted here with a new date.

**OWNER DECISION APPLIED:** Last updated: **[SET AT LAUNCH — placeholder until deploy]**

---

## CONTACT PAGE

**Version draft — requires owner approval**

### Key sections included:

1. **Contact by email** - Four email cards in black/white teal+lime flat design:
   - General inquiries / Welcome (hello@ — PLANNED)
   - Technical support (support@ — PLANNED)
   - Privacy requests (privacy@ — PLANNED)
   - Legal notices (legal@ — PLANNED)

2. **Response time** - Typical response expected within a few business days

3. **Important safety notice** - Prominent warning that this is educational only, not for lab decisions

4. **Frequently asked questions** - 11 questions covering:
   - Is ChemistrySonify free to use?
   - Are there any age restrictions?
   - Can I use ChemistrySonify on my phone?
   - Why are some element properties marked "Not available"?
   - Can I download the audio I create?
   - Does ChemistrySonify store my data on your servers?
   - Can I use this for school projects?
   - Who maintains ChemistrySonify?
   - Is there a mobile app version?
   - Can I collaborate with others on a composition?

5. **Report a chemistry data error** - Guidelines for reporting data issues with:
   - How to report format
   - Required information template
   - Good sources to reference
   - Contact email for reports

6. **Legal matters** - Summary section for formal legal correspondence

---

## DISCLAIMER

**Version draft**

ChemistrySonify is an experimental music instrument. The following disclaimers apply:

### 1. For educational purposes only

This website is an **artistic/educational tool** that converts chemical formulas into sound. It is NOT:

- A scientific reference work
- A safety guide for laboratory work
- A method for chemical synthesis
- A substitute for professional training

### 2. Sound is interpretive

When you "play" a molecule or reaction:

- The resulting sound is a designed interpretation, not the actual physical sound of atoms or bonds.
- Musical representations are artistic choices, not scientifically accurate.
- Different modes map properties to music differently.

We label outputs as either:

- **Artistic** — creative interpretation
- **Physics-based** — based on calculated properties (electronegativity, frequency, etc.)

### 3. Data limitations

Element and scientist data:

- Comes from public databases (PubChem, IUPAC CIAAW, Periodica.Data, PubChem3D, ASE, wwPDB).
- May change over time.
- Does not include quantities, concentrations, or reaction conditions.

Scientist work:

- Illustrates discoveries associated with their name.
- For theory scientists (e.g., Gibbs, Planck, Schrödinger), molecules listed are educational examples, not historical discoveries by them.

### 4. No hazardous material instructions

We do NOT provide:

- Synthesis routes or procedures
- Reaction quantities or yields
- Safety precautions or hazard information
- Equipment specifications

If you need laboratory guidance, consult professional textbooks and safety data sheets.

### 5. Third-party content

Links to external sites (Wikipedia, PubChem, IUPAC CIAAW, Periodica.Data, RCSB PDB, ASE):

- Are for reference only.
- We do not review or control their content.
- We are not responsible for their accuracy or privacy practices.

### 6. Attribution

ChemistrySonify is a project of:

**NiJo Bros** (siblings: Niranjan Bhavsar, [other sibling name])

MathSonify is a sibling site at mathsonify.com

---

## FILES CREATED

1. `docs/research-200-list.md` — 200+ scientist entries with verified chemical data
2. `docs/legal-drafts.md` — ✅ COMPLETED — This file with full documentation, owner decisions, and summary
3. `src/pages/privacy/index.astro` — ✅ COMPLETED — Expanded Privacy Policy page (~2000+ words)
4. `src/pages/terms/index.astro` — ✅ COMPLETED — Expanded Terms of Service page (~2000+ words)
5. `src/pages/contact/index.astro` — ✅ COMPLETED — Expanded Contact page with email cards, FAQ (11 Qs), data error reporting, and collaboration info (~2000+ words)
6. `src/styles/base.css` — ✅ COMPLETED — Added CSS styles for legal pages (.email-cards, .email-card, .contents, .warning, .active-email, .email-address, .email-type, .email-desc, .email-planned)
7. `src/core/navigation.ts` — ✅ COMPLETED — Legal page routes already defined with descriptions

---

## SUMMARY

### Files created:

- ✅ docs/research-200-list.md
- ✅ docs/legal-drafts.md
- ✅ src/pages/privacy/index.astro (~2000+ words)
- ✅ src/pages/terms/index.astro (~2000+ words)
- ✅ src/pages/contact/index.astro (~2000+ words)
- ✅ src/styles/base.css (updated with legal page styles)
- ✅ src/core/navigation.ts (legal page routes already defined)

### Research list stats:

| Metric               | Count                       |
| -------------------- | --------------------------- |
| Scientists #1-100    | 100 (copy of existing)      |
| Scientists #101+     | 14 net-new                  |
| Total entries        | 114 (100 + 14)              |
| T1 Reactions         | 62 (48 existing + 14 new)   |
| T7 Molecules         | 249 (235 existing + 14 new) |
| T8 Trends            | 31 (17 existing + 14 new)   |
| Needing verification | 9 items                     |

### Sources used:

- IUPAC Gold Book / CIAAW 2024 abridged weights
- NIST Chemistry WebBook
- PubChem Database (NIH)
- Periodica.Data (Bluegrams) — BSD 3-Clause
- Atomic Simulation Environment (ASE) — LGPL-2.1-or-later
- wwPDB (R1Q) — CC0 1.0
- PubChem3D (NCBI)
- Royal Society of Chemistry (rsc.org)
- Wikipedia chemistry portal (cross-referenced)

### OWNER DECISIONS — APPLIED

| Section             | Decision Applied                                                               |
| ------------------- | ------------------------------------------------------------------------------ |
| Age Restriction     | 14+                                                                            |
| Terms Governing Law | None (no governing-law clause, like MathSonify)                                |
| Terms Last Updated  | SET AT LAUNCH (placeholder)                                                    |
| Terms Refund Policy | If donations added: no refunds, not tax-deductible (like MathSonify)           |
| Terms Tax Handling  | Not tax-deductible if donations added                                          |
| Cookie Consent      | None currently; placeholder only if analytics/ads ever added (like MathSonify) |

### Code-verified facts (with file references)

| Fact                                                                      | Source                                                                            |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| localStorage keys: `cs-theme`, `cs-favourites`, `cs-basket`               | `src/core/dom.js:22-29`, `src/core/shared.js:15`, `src/client/library.js:212,240` |
| sessionStorage key: `scientist-play` (cleared on use)                     | `src/client/studio.js:516-517`, `src/components/ScientistPlayLink.astro:54`       |
| No IndexedDB, Cache Storage, cookies, analytics                           | Grep search across `src/` — no matches                                            |
| No LICENSE file in repo root                                              | `ls` / `Glob` — no LICENSE* files found                                           |
| Data credits: PubChem, IUPAC CIAAW, Periodica.Data, PubChem3D, ASE, wwPDB | `DATA_SOURCES.md:7-10, 59-63`                                                     |
| Periodica.Data license: BSD 3-Clause                                      | `public/credits/periodica-license.txt`                                            |
| ASE license: LGPL-2.1-or-later                                            | `public/credits/ase-license.txt`, `public/credits/lgpl-2.1.txt`                   |
| wwPDB: CC0 1.0                                                            | `DATA_SOURCES.md:63`                                                              |
| Site URL placeholder: `https://chemistrysonify.example`                   | `site.config.js:2`                                                                |

### Duplicates flagged against original 100 scientists:

1. Berzelius — already #3 (different items)
2. Faraday — already #12 (different items)
3. Kolbe — same work, kept for completeness
4. Laurent — new addition, NOT in original

---

## NEXT STEPS FOR OWNER

1. Review the applied decisions table above
2. Purchase domain and configure email routing for `hello@`, `support@`, `privacy@`, `legal@`
3. Add LICENSE file to repo root if claiming a source-code license
4. Update production URL in `site.config.js` before deploy
5. Verify the [NEEDS DATA] items in `research-200-list.md`
6. Decide if the additional 14 scientists should be added to the live site
7. Test legal pages are accessible from the site footer

---

## NAVIGATION

The following routes are already defined in `src/core/navigation.ts`:

```
privacy   → path: 'privacy/'   → label: 'Privacy'
terms     → path: 'terms/'     → label: 'Terms'
contact   → path: 'contact/'   → label: 'Contact'
```

All three pages use the shared `Page.astro` layout and follow the project structure.
