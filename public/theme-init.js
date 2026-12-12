// This small blocking script runs before stylesheets so a saved theme is applied before paint.
;(() => {
  let saved
  try {
    saved = localStorage.getItem('cs-theme')
  } catch {
    /* Storage can be disabled. */
  }
  const theme = saved === 'light' ? 'light' : 'dark'
  document.documentElement.dataset.theme = theme
})()
