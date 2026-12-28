export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/')
/** A path relative to this deployment, including its GitHub Pages project prefix. */
export function href(path = '') {
  const relative = path.replace(/^\/+/, '')
  const locale = import.meta.env.SSR ? undefined : document.documentElement.dataset.locale
  // Static assets and JSON endpoints are shared across languages.
  const page = relative.split(/[?#]/, 1)[0]
  return base + (locale && (!page || page.endsWith('/')) ? locale + '/' : '') + relative
}
