export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/')
/** A path relative to this deployment, including its GitHub Pages project prefix. */
export const href = (path = '') => base + path.replace(/^\/+/, '')
