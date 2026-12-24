;(() => {
  try {
    const lang = localStorage.getItem('cs-language')
    if (lang) {
      document.documentElement.lang = lang
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    }
  } catch {
    // The default document language works without storage.
  }
})()
