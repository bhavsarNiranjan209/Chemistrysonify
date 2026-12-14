;(() => {
  let id
  try {
    id = localStorage.getItem('cs-theme')
  } catch {
    id = null
  }
  document.documentElement.dataset.theme = id === 'light' ? 'light' : 'dark'
})()
