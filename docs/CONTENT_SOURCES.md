# Studio preset sources

## Playables

`src/data/studio-presets.json` has one record per distinct formula in the verified compound-name dictionary. Table salt shares sodium chloride's entry. D-glucose shares glucose's entry. The 10 stable IDs identify compounds independently of their appearance on a page.

| Playable        | Canonical studio formula | PubChem record                                             |
| --------------- | ------------------------ | ---------------------------------------------------------- |
| Water           | H2O                      | [CID 962](https://pubchem.ncbi.nlm.nih.gov/compound/962)   |
| Carbon dioxide  | CO2                      | [CID 280](https://pubchem.ncbi.nlm.nih.gov/compound/280)   |
| Methane         | CH4                      | [CID 297](https://pubchem.ncbi.nlm.nih.gov/compound/297)   |
| Ammonia         | NH3                      | [CID 222](https://pubchem.ncbi.nlm.nih.gov/compound/222)   |
| Sodium chloride | NaCl                     | [CID 5234](https://pubchem.ncbi.nlm.nih.gov/compound/5234) |
| Glucose         | C6H12O6                  | [CID 5793](https://pubchem.ncbi.nlm.nih.gov/compound/5793) |
| Caffeine        | C8H10N4O2                | [CID 2519](https://pubchem.ncbi.nlm.nih.gov/compound/2519) |
| Acetic acid     | CH3COOH                  | [CID 176](https://pubchem.ncbi.nlm.nih.gov/compound/176)   |
| Ethanol         | C2H6O                    | [CID 702](https://pubchem.ncbi.nlm.nih.gov/compound/702)   |
| Sucrose         | C12H22O11                | [CID 5988](https://pubchem.ncbi.nlm.nih.gov/compound/5988) |

The studio parser verified all ten formulas against the atom counts in the corresponding PubChem molecular formula. Every playable's lowercase name resolves to the same formula through the existing dictionary. Preserve the conventional spellings used in studio links. [Element and compound data notes](../DATA_SOURCES.md)
