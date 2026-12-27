const menu = document.querySelector('#menu')
const nav = document.querySelector('#nav')
function toggle(open) {
  menu.ariaExpanded = String(open)
  menu.ariaLabel = open ? 'Close navigation' : 'Open navigation'
  nav.classList.toggle('open', open)
}
document.querySelector('#languages').addEventListener('beforetoggle', () => {
  if (nav.classList.contains('open')) toggle(false)
})
menu.addEventListener('click', () => toggle(menu.ariaExpanded !== 'true'))
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav?.classList.contains('open')) {
    toggle(false)
    menu.focus()
  }
})
