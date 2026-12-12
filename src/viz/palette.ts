export function readPalette(element = document.documentElement) {
  const css = getComputedStyle(element)
  return (token: string) => css.getPropertyValue(token).trim()
}
