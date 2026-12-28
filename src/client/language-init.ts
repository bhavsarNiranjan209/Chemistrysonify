// Runs before paint. Storage may be blocked in a private window.
try {
  const root = document.documentElement
  const lang = localStorage.getItem('cs-language')
  if (lang && !root.dataset.locale) {
    root.lang = lang
    root.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }
} catch {
  // Use the document defaults.
}
