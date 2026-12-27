export function mountHeroModel(host: HTMLElement) {
  const note = host.querySelector<HTMLElement>('[role=status]')!
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let reference: ReturnType<typeof import('../viz/reference-scene').referenceScene>
  let prepared = false
  let inView = false
  const spin = host.closest('figure')!.querySelector<HTMLButtonElement>('[data-spin]')!
  let paused = false
  let hovering = false
  const pointers = new Set<number>()
  let keyboard = false
  let started = false
  let disposed = false

  function updateMotion() {
    spin.hidden = motion.matches || !host.hasAttribute('data-live')
    spin.setAttribute('aria-pressed', String(!paused && !motion.matches))
    if (prepared)
      reference?.rotate(!paused && !hovering && !keyboard && pointers.size === 0 && !motion.matches)
  }
  spin.onclick = () => {
    paused = !paused
    updateMotion()
  }
  function poster(message: string) {
    prepared = false
    spin.hidden = true
    host.removeAttribute('data-live')
    host.removeAttribute('tabindex')
    host.removeAttribute('role')
    host.removeAttribute('aria-label')
    note.textContent = message
  }
  function reveal() {
    host.setAttribute('data-live', '')
    host.tabIndex = 0
    host.setAttribute('role', 'group')
    host.setAttribute(
      'aria-label',
      host.dataset.name + ' · 3D model · Drag to rotate, or use the arrow keys.',
    )
    note.textContent = 'Drag to rotate'
  }
  async function mount() {
    started = true
    try {
      // Give the poster its first paint before compiling the optional 3D renderer.
      await host
        .querySelector('img')!
        .decode()
        .catch(() => {})
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      )
      if ('requestIdleCallback' in window)
        await new Promise<void>((resolve) =>
          window.requestIdleCallback(() => resolve(), { timeout: 800 }),
        )
      if (disposed) return
      if (!inView || document.hidden) {
        started = false
        return
      }
      const [{ referenceScene }, { candidates, defaults }] = await Promise.all([
        import('../viz/reference-scene'),
        import('../viz/reference-structures'),
      ])
      if (disposed) return
      reference = referenceScene(
        host,
        () => {},
        () => poster('3D view interrupted. Showing the molecular illustration.'),
        true,
      )
      if (!reference) {
        poster('WebGL unavailable. Showing the molecular illustration.')
        return
      }
      reference.model(candidates(host.dataset.formula!, host.dataset.name)[0], {
        ...defaults,
        angle: false,
      })
      prepared = true
      reveal()
      updateMotion()
      visibility()
    } catch {
      poster('3D view unavailable. Showing the molecular illustration.')
    }
  }
  function visibility() {
    const visible = inView && !document.hidden
    if (visible && !started) void mount()
    if (prepared) reference?.visible(visible)
  }
  const viewport = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    visibility()
  })
  viewport.observe(host)
  host.addEventListener('pointerenter', (event) => {
    hovering = event.pointerType !== 'touch'
    updateMotion()
  })
  host.addEventListener('pointerleave', () => {
    hovering = false
    updateMotion()
  })
  host.addEventListener(
    'pointerdown',
    (event) => {
      pointers.add(event.pointerId)
      note.textContent = ''
      updateMotion()
    },
    { passive: true },
  )
  function release(event: PointerEvent) {
    if (pointers.delete(event.pointerId)) updateMotion()
  }
  window.addEventListener('pointerup', release)
  window.addEventListener('pointercancel', release)
  host.addEventListener('keydown', (event) => {
    if (event.key.startsWith('Arrow') || event.key === '0') {
      keyboard = true
      note.textContent = ''
      updateMotion()
    }
  })
  function releaseKey() {
    keyboard = false
    updateMotion()
  }
  host.addEventListener('keyup', releaseKey)
  host.addEventListener('blur', releaseKey)
  motion.addEventListener('change', updateMotion)
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return
    disposed = true
    viewport.disconnect()
    window.removeEventListener('pointerup', release)
    window.removeEventListener('pointercancel', release)
    motion.removeEventListener('change', updateMotion)
    document.removeEventListener('visibilitychange', visibility)
    reference?.dispose()
  })
}
