const page = document.documentElement.dataset
const theme = document.querySelector('#theme')
const chromeColor = document.querySelector('meta[name="theme-color"]')
function describeTheme() {
  const dark = page.theme === 'dark'
  chromeColor.content = dark ? '#080a0c' : '#ffffff'
  theme.ariaLabel = dark ? 'Switch to light theme' : 'Switch to dark theme'
}
describeTheme()
theme.onclick = () => {
  page.theme = page.theme === 'dark' ? 'light' : 'dark'
  try {
    localStorage.setItem('cs-theme', page.theme)
  } catch {
    // Theme switching still works in a tab when storage is unavailable.
  }
  describeTheme()
  dispatchEvent(new Event('themechange'))
}
const menu = document.querySelector('#menu')
const nav = document.querySelector('#nav')
function toggle(open) {
  menu.ariaExpanded = String(open)
  menu.ariaLabel = open ? 'Close navigation' : 'Open navigation'
  nav.classList.toggle('open', open)
}
menu?.addEventListener('click', () => toggle(menu.ariaExpanded !== 'true'))
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav?.classList.contains('open')) {
    toggle(false)
    menu.focus()
  }
})
