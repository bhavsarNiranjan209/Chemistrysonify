// Load styles through the page entry. The shared viewer also builds as a
// standalone disclosure module, where CSS imports would inject inline styles.
import '../styles/recovery.css'
import { recovery } from './recovery'

// These notices describe the browser's connectivity signal. They do not
// assume a cached site or make any claim about reachability of the host.
const notice = document.createElement('div')
notice.className = 'connection-notice'
notice.setAttribute('role', 'status')
notice.setAttribute('aria-atomic', 'true')
document.body.append(notice)
let timer = 0
function dismiss() {
  clearTimeout(timer)
  notice.replaceChildren()
}
function update() {
  dismiss()
  if (!navigator.onLine) {
    notice.append(
      recovery(
        'network',
        'You’re offline',
        'New pages and tools may not load until you reconnect.',
        'Dismiss',
        dismiss,
      ),
    )
  } else {
    notice.append(
      recovery(
        'online',
        'Back online',
        'Your browser reports a connection again.',
        'Dismiss',
        dismiss,
      ),
    )
    timer = window.setTimeout(() => {
      if (!notice.matches(':focus-within')) dismiss()
    }, 6500)
  }
}
window.addEventListener('offline', update)
window.addEventListener('online', update)
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !document.querySelector('dialog[open]')) dismiss()
})
if (!navigator.onLine) update()
