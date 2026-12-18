function watchInitialLoad(layer: HTMLElement) {
  const [navigation] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  const internal = document.referrer && new URL(document.referrer).origin === location.origin
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const deadline = 8000
  if (
    motion.matches ||
    document.hidden ||
    performance.now() >= deadline ||
    navigation?.type === 'back_forward' ||
    (internal && navigation?.type !== 'reload')
  ) {
    layer.remove()
    return
  }

  const events = new AbortController()
  const { signal } = events
  const observer = new MutationObserver(checkReady)
  const timeout = window.setTimeout(remove, Math.max(0, deadline - performance.now()))
  const delay = window.setTimeout(show, Math.max(0, 300 - performance.now()))
  let frame = 0
  let finish = 0
  let ready = false
  let counted = false

  function remove() {
    events.abort()
    observer.disconnect()
    clearTimeout(delay)
    clearTimeout(timeout)
    clearTimeout(finish)
    cancelAnimationFrame(frame)
    layer.remove()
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
    // SVG timelines can wait for window.load while the page is stalled.
    // Move along the three rotated ellipses on the loader's own clock.
    const electrons = Array.from(
      layer.querySelectorAll<SVGCircleElement>('[data-period]'),
      (dot) => ({
        dot,
        period: Number(dot.dataset.period) * 1000,
      }),
    )
    const symbol = layer.querySelector('b')!
    const number = layer.querySelector('.readout span')!
    const symbols = layer.dataset.symbols!.split(' ')
    let current = 0
    layer.hidden = false

    // The ticker is a short introduction, independent of network progress.
    const start = performance.now()
    function tick(now: number) {
      const elapsed = Math.max(0, now - start)
      for (const { dot, period } of electrons) {
        const phase = (2 * Math.PI * elapsed) / period
        dot.setAttribute(
          'transform',
          'translate(' + (40 - 34 * Math.cos(phase)) + ' ' + (40 + 12 * Math.sin(phase)) + ')',
        )
      }
      frame = requestAnimationFrame(tick)
      if (counted) return
      const t = Math.min(1, elapsed / 900)
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3
      const index = Math.round(eased * (symbols.length - 1))
      if (index !== current) {
        current = index
        symbol.textContent = symbols[index]
        number.textContent = String(index + 1)
      }
      if (t === 1) {
        counted = true
        if (ready) fade()
      }
    }
    tick(start)
  }

  function fade() {
    layer.querySelector('b')!.textContent = 'Ready'
    layer.querySelector('.readout span')!.textContent = ''
    layer.querySelector('[role="status"]')!.textContent = 'Ready'
    finish = window.setTimeout(() => {
      layer
        .querySelector('svg')!
        .animate([{ transform: 'scale(1)' }, { transform: 'scale(0.6)' }], {
          duration: 300,
          fill: 'forwards',
        })
      layer.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 300,
        fill: 'forwards',
      }).onfinish = remove
    }, 220)
  }

  function checkReady() {
    const busy = document.querySelector('main[aria-busy="true"]')
    if (busy) {
      observer.observe(busy, { attributeFilter: ['aria-busy'] })
      return
    }
    observer.disconnect()
    clearTimeout(delay)
    if (layer.hidden || document.querySelector('main .load-failure')) {
      remove()
      return
    }
    ready = true
    if (counted) fade()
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
