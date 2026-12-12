type Bounds = Pick<DOMRect, 'top' | 'bottom'>
export function shouldRevealVisuals(narrow: boolean, graphics: Bounds[], viewport: Bounds) {
  if (!narrow || viewport.bottom <= viewport.top) return false
  const visibleGraphics = graphics.filter((g) => g.bottom > g.top)
  return (
    visibleGraphics.length > 0 &&
    visibleGraphics.every((g) => g.bottom <= viewport.top || g.top >= viewport.bottom)
  )
}

export function mountMobileTransport(updateControls: () => void) {
  const narrow = matchMedia('(max-width: 780px)')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const bar = document.querySelector<HTMLElement>('#mobile-transport')!
  const controls = document.querySelector<HTMLElement>('#transport-controls')!
  const visuals = document.querySelector<HTMLElement>('#studio-visuals')!
  const header = document.querySelector<HTMLElement>('body > header')!
  const message = document.querySelector<HTMLElement>('#play-announcement')!
  const label = document.querySelector<HTMLElement>('#transport-formula')!
  const toggle = document.querySelector<HTMLButtonElement>('#mobile-play')!
  const stop = document.querySelector<HTMLButtonElement>('#mobile-stop')!
  function viewport() {
    return {
      top: Math.max(0, header.getBoundingClientRect().bottom),
      bottom: document.body.getBoundingClientRect().bottom,
    }
  }
  function visibility() {
    const r = controls.getBoundingClientRect(),
      area = viewport()
    bar.hidden = !narrow.matches || (r.bottom > area.top && r.top < area.bottom)
  }
  let observer: IntersectionObserver | undefined
  function observe() {
    observer?.disconnect()
    if (narrow.matches) {
      visuals.style.setProperty('--studio-header', header.offsetHeight + 'px')
      observer = new IntersectionObserver(visibility, {
        root: document.body,
        rootMargin: '-' + header.offsetHeight + 'px 0px 0px',
      })
      observer.observe(controls)
    }
    visibility()
  }
  new ResizeObserver(observe).observe(header)
  narrow.addEventListener('change', () => {
    observe()
    updateControls()
  })
  observe()
  return {
    narrow,
    sync(state: string, playable: boolean, title: string) {
      label.textContent = title
      label.title = title
      toggle.textContent = state === 'playing' ? 'Pause' : state === 'paused' ? 'Resume' : 'Play'
      toggle.disabled = !playable
      stop.disabled = state === 'stopped'
      if (state === 'stopped') message.textContent = ''
    },
    onPlay(title: string, molecular: boolean) {
      if (!narrow.matches) return
      const targets = Array.from(
        document.querySelectorAll<HTMLElement>('#studio-visuals [data-stage], #spectrum'),
      )
      const scroll = shouldRevealVisuals(
        true,
        targets.map((el) => el.getBoundingClientRect()),
        viewport(),
      )
      if (scroll)
        (molecular
          ? visuals
          : document.querySelector<HTMLElement>('#studio-plots')!
        ).scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' })
      message.textContent =
        'Playing ' +
        title +
        '. Showing ' +
        (molecular ? 'the molecule and spectrum.' : 'the spectrum.')
    },
  }
}
