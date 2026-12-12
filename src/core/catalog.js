// @ts-check
/** @typedef {typeof import('../data/elements.json')[number]} CatalogElement */
/** @typedef {{elements:CatalogElement[], compounds:Record<string,string>}} Catalog */
/** @type {Promise<Catalog>|undefined} */
let pending
/** @returns {Promise<Catalog>} */
export function catalog() {
  return (pending ??= Promise.all([
    import('../data/elements.json'),
    import('../data/compounds.json'),
  ]).then(([e, c]) => ({ elements: e.default, compounds: c.default })))
}
