# Data sources

ChemistrySonify ships an offline snapshot of 118 elements and a small dictionary of familiar compound names. Changes to the reference websites do not alter saved scores until a new catalog ships.

## January 2027 blog

Note names, pitch ranges, filter settings and coverage counts use the bundled element records and the mappings in [MAPPING.md](MAPPING.md) and `src/audio/score.ts`. The four illustrations show these examples in Walk or Trend.

- The water article draws on the [Cambridge Acoustics Lab drip study](https://acoustics.eng.cam.ac.uk/dripping-taps/), the [NIST Chemistry WebBook gas-phase water vibrations](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185&Mask=801) and [OpenStax on molecular structure and polarity](https://openstax.org/books/chemistry-2e/pages/7-6-molecular-structure-and-polarity).
- The formula examples use the [OpenStax comparison of ethanol and dimethyl ether](https://openstax.org/books/chemistry-atoms-first/pages/chapter-2) and the Balmer model in `src/chem/law-models.ts`.
- The oxygen examples draw on [EPA ozone basics](https://www.epa.gov/ground-level-ozone-pollution/ground-level-ozone-basics), [NASA on auroras](https://science.nasa.gov/sun/auroras/) and [OpenStax on electron configurations](https://openstax.org/books/chemistry-2e/pages/6-4-electronic-structure-of-atoms-electron-configurations).
- The period two and three comparisons follow [OpenStax on periodic variations](https://openstax.org/books/chemistry-atoms-first-2e/pages/3-5-periodic-variations-in-element-properties) and [Purdue on ionization energy](https://chemed.chem.purdue.edu/genchem/topicreview/bp/ch7/ie_ea.html).

## Translated element names

Localized element display names use [Wikidata labels](https://www.wikidata.org/wiki/Wikidata:SPARQL_tutorial/en) (CC0, snapshot 2026-12-18). Labels were matched to both the catalogue symbol (P246) and atomic number (P1086). Simplified Chinese prefers zh-hans. Where a name was missing in Māori or still used an obsolete temporary name in Malay, the catalogue name was retained. These labels have no effect on the source records, formula parser, or audio.

## Credits

- NIH PubChem supplies element identities, configurations, physical properties, periodic families and discovery dates. [PubChem Periodic Table](https://pubchem.ncbi.nlm.nih.gov/periodic-table/)
- The IUPAC Commission on Isotopic Abundances and Atomic Weights supplies the 2024 abridged standard atomic weights. [CIAAW abridged weights](https://ciaaw.org/abridged-atomic-weights.htm)
- Bluegrams supplies table positions and discovery credits. [Periodica.Data](https://github.com/Bluegrams/periodic-table-data)
- PubChem Compound records supply the formula dictionary. [Compound records and formulas](https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/962,280,297,222,5234,5793,2519,176,702,5988/property/MolecularFormula,Title/JSON)

## Schema for src/data/elements.json

Each object represents a neutral element. Unknown or insufficiently qualified fields contain JSON null. Views show “Not available”. Text descriptions derive from the published identity and period.

| Fields                | Type and meaning                                                                                                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| number, symbol, name  | Atomic number (integer), case-sensitive symbol and English PubChem name                                                                                                                                                                                                         |
| weight                | CIAAW abridged standard atomic weight, dimensionless. The calculator uses its numerical value in g/mol. The source includes uncertainty and natural variation. A dash in CIAAW becomes null.                                                                                    |
| group, period, block  | Numbered group 1–18 or null, period 1–7, and s/p/d/f block from Periodica. Its layout assigns La and Ac to group 3, with the rest of each inner-transition series unnumbered.                                                                                                   |
| category              | PubChem GroupBlock family name. A superheavy element’s family denotes its table position.                                                                                                                                                                                       |
| configuration, shells | PubChem compressed ground-state electron configuration and neutral electron totals by principal shell, expanded from the noble-gas core. Qualified predictions and Z ≥ 103 are omitted. Pd's configuration ends at the fourth occupied shell despite its fifth-period position. |
| state                 | PubChem StandardState (Solid, Liquid or Gas), used as a room-temperature summary. Explicit predictions and Z ≥ 100 are omitted.                                                                                                                                                 |
| electronegativity     | Pauling scale, dimensionless.                                                                                                                                                                                                                                                   |
| radius                | PubChem van der Waals atomic radius in pm. Different radius definitions produce different numbers.                                                                                                                                                                              |
| ionization            | First ionization energy in eV per atom.                                                                                                                                                                                                                                         |
| melting, boiling      | PubChem phase-transition temperatures in K. C and As require additional pressure or sublimation context and are omitted. He’s pressure-dependent melting point, uncertain At/Fr melting points and values for Z ≥ 100 are omitted.                                              |
| density               | PubChem density in g/cm³. Bulk tabulations may use different reference conditions for gases and condensed matter.                                                                                                                                                               |
| year, discoverer      | PubChem YearDiscovered, an integer or the source’s “Ancient” label. Recognition, observation and isolation can give different dates. The discoverer is included when Periodica’s discovery year agrees. Credit strings preserve the source’s attribution.                       |
| description           | Short sentence assembled from name, period and atomic number.                                                                                                                                                                                                                   |

These values support classroom comparisons. The source pages provide measurement conditions and uncertainty for quantitative work.

## Neutral atom orbital viewer

The viewer expands the first 102 compressed catalog configurations, then reads the qualified records in `scripts/viewer-sources/orbitals.json`. The original element catalog retains its missing values. [NIST's lawrencium ground state](https://physics.nist.gov/cgi-bin/Elements/elInfo.pl?context=frames&element=103) supplies the 7p¹ assignment for Lr. Rf through Hs use the recorded reference configurations. Mt is calculated and Ds through Og are predictions. The viewer preserves those distinctions.

On 2026-12-19 the neutral rows of the [NIST ASD ground shells table](https://physics.nist.gov/cgi-bin/ASD/ie.pl?spectra=H-Og&units=1&format=2&order=0&at_num_out=on&sp_name_out=on&ion_charge_out=on&shells_out=on&level_out=on&ie_out=on) covered H through Hs. For Mt through Og the independent check used the [PubChem periodic table ElectronConfiguration field](https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON). The test fixture expands each source core, fills implicit occupancies of one and sorts terms by principal and angular momentum quantum numbers. The test compares every term, shell total and neutral electron count. These are isolated atom reference data without a sample temperature.

The shape panel uses representative [real spherical harmonics](https://chem.libretexts.org/Ancillary_Materials/Reference/Reference_Tables/Mathematical_Functions/M4%3A_Spherical_Harmonics) for s, pₓ, dₓᵧ and fₓᵧ𝓏. The surface radius represents scaled angular amplitude and the two colours distinguish signs. Radial nodes, physical radii, individual trajectories and isotope composition are outside this model.

## Compound aliases

`src/data/compounds.json` maps lowercase names to conventional formulas. The checked PubChem CIDs are water 962, carbon dioxide 280, methane 297, ammonia 222, sodium chloride 5234, D-glucose 5793, caffeine 2519, acetic acid 176, ethanol 702 and sucrose 5988. Conventional spellings such as NH3, NaCl and CH3COOH preserve atom counts from the source’s molecular formulas. “Table salt” resolves to sodium chloride.

## Library Special Chemistry

The 16 December 2026 snapshot pairs 156 subjects in `src/data/special.ts` with their references. Each card links to its PubChem element or compound, Royal Society of Chemistry resource or IUPAC entry. The category and short description are editorial. Enzyme examples identify the substrate or cofactor being scored. Polymer examples identify their building blocks. The formula describes the named species, including its charge. A single reference form does not specify the dominant form in blood or a material's bulk structure.

The [PubChem PUG REST](https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest) fields are CID, Title and MolecularFormula. The compact records in `src/data/special-structures.json` include 113 computed conformers. Each atom stores atomic number, x, y and z in ångströms and formal charge in elementary charge units. Bonds store two zero-based indices in that conformer's atom order and the bond order. Hydrogen (CID 783) has no PubChem conformer ID. Its two sites use the [NIST CCCBDB experimental H₂ geometry](https://cccbdb.nist.gov/expgeom2x.asp?casno=1333740). Neutral atoms use the PubChem shell populations above. These are reference models with no implied sample temperature. Unknown partial charges, dipoles and angles remain null.

Reaction cards carry the reference for the net change, including the [RSC carbon cycle](https://edu.rsc.org/download?ac=517230) and [IUPAC water autoprotolysis](https://goldbook.iupac.org/terms/view/A00532). Protons in water are written as hydronium with water included to conserve atoms. Species IDs follow the written order, so glucose and fructose have distinct structures even in the same equation. Coefficients express conservation only. The illustrations omit mechanisms and experimental conditions.

To review a new snapshot, run `node scripts/import-special.mjs` and inspect the changed identities and conformer IDs. Normal builds work offline. The Library build checks atom counts, charge, connectivity indices, source hosts and equation balance. Mark unresolved identities **NEEDS DATA** and keep them outside the playable catalog until the source and model agree.

## Refreshing the data

The BSD 3-Clause notice for Bluegrams’ Periodica.Data ships in `public/credits/periodica-license.txt`.

Download the three sources below to a temporary directory. Their SHA-256 digests identify the reviewed snapshots. Review upstream changes and any new nulls before replacing the bundled data.

| Source snapshot                                                                                                                     | SHA-256                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| [PubChem JSON table](https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON)                                                  | 6ABC1932A117FCCC4C61BF9CDBCF96A0355BEAC82CDDBA82BD436E6CE4AEE72A |
| [CIAAW 2024 weights HTML](https://ciaaw.org/abridged-atomic-weights.htm)                                                            | F9E9554471749C55A624AEC55151922470A7F4104C62811EB194FED9731B907D |
| [Periodica element CSV](https://raw.githubusercontent.com/Bluegrams/periodic-table-data/master/Periodica.Data/Data/ElementData.csv) | 9CCC831EE9CA2AEE6144C1A3E8E57198B17606A546461EA1AAC04C2F48AFD4A3 |

```powershell
.\scripts\import-elements.ps1 -PubChemJson table.json -CiaawHtml weights.html -PeriodicaCsv positions.csv
node --test tests/data.test.js
```

## Scientist and playable collections

Scientist records and shared playable inputs are generated from docs/scientists-source.md.

## Phase 3 model and attribution sources

Create loads its coordinate catalog only with the 3D viewer. Its 58 PubChem3D records keep compound ID, conformer ID, atomic numbers, Cartesian coordinates in ångströms and bond orders together. The importer checks the named record against the manuscript composition and net formal charge. PubChem3D conformers are computed. NCBI places no independent restriction on distributing these data and identifies possible rights of original contributors. [PubChem3D methodology and reuse terms](https://pubchem.ncbi.nlm.nih.gov/docs/pubchem3d)

Three small optimized structures (H₂, OH and NO₂) use G2 coordinates distributed with ASE 3.26.0. The bundled JSON retains the atom order. NO₂ uses one resonance representation for its sticks, consistent with CCD 2NO. ASE is licensed under LGPL-2.1-or-later. See public/credits/ase-license.txt. [G2-1 records](https://gitlab.com/ase/ase/-/blob/3.26.0/ase/data/g2_1.py) · [G2-2 records](https://gitlab.com/ase/ase/-/blob/3.26.0/ase/data/g2_2.py) · [2NO connectivity](https://www.rcsb.org/ligand/2NO)

Vincristine uses the ideal Cartesian coordinates and connectivity of wwPDB component R1Q. The PDB archive is distributed under CC0 1.0. [R1Q component](https://www.rcsb.org/ligand/R1Q) · [wwPDB terms](https://www.wwpdb.org/about/usage-policies)

The alternative VSEPR illustrations use mean bond lengths from the bundled PubChem conformers and the mean outer-atom angle for water and ammonia. Methane uses tetrahedral symmetry and carbon dioxide uses linear symmetry. Atom display radii are illustrative. For unit cells without indexed bonds, sticks connect displayed site pairs whose separation is within 8% of each endpoint’s closest displayed neighbour. This display tolerance accommodates split neighbour distances. It does not assign chemical bond orders or infer missing periodic sites. The inspector reports only neighbours inside the displayed cell. The curated set defaults to 62 sourced coordinate records. A name and formula must agree for a linked scientist item. An unspecified isomer, material or missing conformer receives a 2D composition view.

Law definitions and parameter units are stored with each model in src/chem/law-models.ts. Physical constants use the 2022 CODATA adjustment. Each law in Create includes its own equation source. [CODATA](https://physics.nist.gov/cuu/Constants/) · [IUPAC ideal gas](https://goldbook.iupac.org/terms/view/I02935) · [Arrhenius](https://goldbook.iupac.org/terms/view/A00446) · [Henderson–Hasselbalch](https://goldbook.iupac.org/terms/view/H02781) · [Nernst](https://goldbook.iupac.org/terms/view/09068)
