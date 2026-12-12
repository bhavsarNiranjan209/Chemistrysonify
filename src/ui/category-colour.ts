export function categoryIndex(categories: readonly string[], value: string) {
  return Math.max(0, categories.indexOf(value)) % 11
}
