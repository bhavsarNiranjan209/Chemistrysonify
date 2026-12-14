function watchInitialLoad(layer: HTMLElement) {
  const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  // A new visit or an explicit reload can show the intro. Follow-up links and
  // history traversal should never replay it.
  const internal = document.referrer && new URL(document.referrer).origin === location.origin
  if (navigation?.type === 'back_forward' || (internal && navigation?.type !== 'reload')) {
    layer.remove()
    return
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const events = new AbortController()
  const { signal } = events
  const observer = new MutationObserver(checkReady)
  const deadline = 8000
  let tick = 0
  const timeout = window.setTimeout(remove, Math.max(0, deadline - performance.now()))
  const delay = window.setTimeout(show, Math.max(0, 300 - performance.now()))

  function stop() {
    observer.disconnect()
    clearTimeout(delay)
    clearInterval(tick)
  }
  function remove() {
    stop()
    clearTimeout(timeout)
    events.abort()
    layer.remove()
  }
  function checkReady() {
    const busy = document.querySelector('main[aria-busy="true"]')
    if (busy) {
      observer.observe(busy, { attributeFilter: ['aria-busy'] })
      return
    }
    // Initial scripts and required tools are ready. Both Home and the 3D
    // viewer can display a structure before the optional WebGL import ends.
    stop()
    if (layer.hidden || motion.matches || document.hidden || !layer.animate) {
      remove()
      return
    }
    const exit = layer.animate(
      [{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }],
      { duration: 180, easing: 'ease-in-out', fill: 'forwards' },
    )
    exit.onfinish = remove
  }

  function show() {
    if (
      document.hidden ||
      performance.now() >= deadline ||
      document.activeElement !== document.body
    ) {
      remove()
      return
    }
    const table = layer.querySelector('.elements')!
    const symbol = layer.querySelector('strong')!
    const count = layer.querySelector('b')!
    const line = layer.querySelector<HTMLElement>('.track div')!
    const layout: [string, number, number][] = JSON.parse(layer.dataset.cells!)
    const cells = layout.map(([name, column, row]) => {
      const cell = document.createElement('span')
      cell.textContent = name
      cell.style.gridColumn = String(column)
      cell.style.gridRow = String(row)
      return cell
    })
    table.append(...cells)
    // This is an atomic-number sequence, independent of network progress.
    let index = 0
    function next() {
      if (index) cells[index - 1].className = 'filled'
      const current = cells[index++]
      current.className = 'current'
      symbol.textContent = current.textContent
      count.textContent = String(index).padStart(3, '0')
      line.style.transform = 'scaleX(' + index / cells.length + ')'
      if (index === cells.length) clearInterval(tick)
    }
    next()
    layer.hidden = false
    if (!motion.matches) tick = window.setInterval(next, 32)
  }

  // Keep the underlying document interactive even during a slow or failed import.
  for (const event of ['pointerdown', 'keydown', 'focusin', 'wheel', 'pagehide'])
    window.addEventListener(event, remove, { capture: true, passive: true, signal })
  document.addEventListener('visibilitychange', remove, { signal })
  motion.addEventListener('change', remove, { signal })
  if (navigation?.domContentLoadedEventStart || document.readyState === 'complete') checkReady()
  else document.addEventListener('DOMContentLoaded', checkReady, { once: true, signal })
}

const loader = document.getElementById('element-loader')
if (loader) watchInitialLoad(loader)
