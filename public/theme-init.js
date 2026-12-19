;(() => {
  let id
  try {
    id = localStorage.getItem('cs-theme')
    const lang = localStorage.getItem('cs-language')
    if (lang) {
      document.documentElement.lang = lang
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    }
  } catch {
    id = null
  }
  document.documentElement.dataset.theme = id === 'light' ? 'light' : 'dark'
})()
