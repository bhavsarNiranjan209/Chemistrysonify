import '../ui/connection'
import { recovery } from '../ui/recovery'

export async function loadPage(load: () => Promise<unknown>) {
  const main = document.querySelector('main')
  if (!main) return
  main.setAttribute('aria-busy', 'true')
  try {
    await load()
  } catch {
    const message = document.createElement('div')
    message.className = 'load-failure'
    message.setAttribute('role', 'alert')
    const retry = recovery(
      'network',
      'The tools couldn’t load',
      'Check your connection and reload this page to try again.',
      'Reload page',
      () => location.reload(),
    )
    const button = retry.querySelector('button')!
    function syncConnection() {
      button.disabled = !navigator.onLine
      button.textContent = navigator.onLine ? 'Reload page' : 'Reconnect to reload'
    }
    syncConnection()
    window.addEventListener('online', syncConnection)
    window.addEventListener('offline', syncConnection)
    message.append(retry)
    // Do not leave partially initialised controls on screen.
    const heading = main.querySelector('.page-head')
    main.replaceChildren(...(heading ? [heading] : []), message)
  } finally {
    main.setAttribute('aria-busy', 'false')
  }
}
