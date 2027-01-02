export function subjectOf(url: URL) {
  return (
    url.searchParams.get('subject') ||
    url.searchParams.get('q') ||
    url.searchParams.get('el') ||
    url.searchParams.get('els') ||
    ''
  )
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
}
export function escapeMarkup(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}
