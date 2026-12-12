const theme = document.querySelector('#theme')
const chromeColor = document.querySelector('meta[name="theme-color"]')
function describeTheme() {
  const root = document.documentElement
  const background = getComputedStyle(root).getPropertyValue('--bg').trim()
  chromeColor.content = background.replace(/^#([\da-f])([\da-f])([\da-f])$/i, '#$1$1$2$2$3$3')
  const dark = root.dataset.theme === 'dark'
  theme.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme')
}
describeTheme()
theme.onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
  document.documentElement.dataset.theme = next
  try {
    localStorage.setItem('cs-theme', next)
  } catch {
    // Theme switching still works in a tab when storage is unavailable.
  }
  describeTheme()
  window.dispatchEvent(new Event('themechange'))
}
const menu = document.querySelector('#menu')
const nav = document.querySelector('#nav')
function toggle(open) {
  menu.setAttribute('aria-expanded', String(open))
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation')
  nav.classList.toggle('open', open)
}
menu.onclick = () => toggle(menu.getAttribute('aria-expanded') !== 'true')
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    toggle(false)
    menu.focus()
  }
})
