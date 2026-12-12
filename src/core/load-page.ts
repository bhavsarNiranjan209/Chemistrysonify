export async function loadPage(load: () => Promise<unknown>) {
  const main = document.querySelector('main')
  if (!main) return
  main.setAttribute('aria-busy', 'true')
  try {
    await load()
  } catch {
    const message = document.createElement('div')
    message.className = 'panel stack'
    message.setAttribute('role', 'alert')
    const text = document.createElement('p')
    text.textContent =
      'The interactive tools could not load. Check your connection and reload this page.'
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = 'Reload page'
    button.onclick = () => location.reload()
    message.append(text, button)
    main.prepend(message)
  } finally {
    main.setAttribute('aria-busy', 'false')
  }
}
