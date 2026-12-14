const layer = document.querySelector<HTMLElement>('.chemistry-background')
const intro = document.querySelector<HTMLElement>('main > .hero,main > .page-head')
const main = document.querySelector('main')
if (layer && main) {
  const marks = layer.querySelector<HTMLElement>('.marks')!
  const items = [...marks.querySelectorAll<HTMLElement | SVGSVGElement>('.mark')]
  const hero = layer.classList.contains('chemistry-hero')
  // Irregular anchors in the opening whitespace. Reserve room for the
  // complete mark, its drift and the pointer excursion on every side.
  const wide = hero
    ? [
        [0.085, 0.1],
        [0.31, 0.15],
        [0.469, 0.298],
        [0.82, 0.056],
        [0.441, 0.64],
        [0.665, 0.953],
        [0.215, 0.884],
        [0.904, 0.933],
        [0.38, 0.936],
      ]
    : [
        [0.145, 0.11],
        [0.59, 0.19],
        [0.9, 0.29],
        [0.744, 0.79],
        [0.806, 0.47],
        [0.47, 0.54],
        [0.355, 0.182],
        [0.957, 0.77],
        [0.65, 0.55],
      ]
  const narrow = hero
    ? [
        [0.108, 0.052],
        [0.79, 0.133],
        [0.824, 0.48],
        [0.516, 0.73],
        [0.882, 0.706],
        [0.509, 0.054],
        [0.328, 0.703],
        [0.951, 0.11],
        [0.734, 0.58],
      ]
    : [
        [0.453, 0.093],
        [0.635, 0.157],
        [0.891, 0.177],
        [0.43, 0.087],
        [0.898, 0.445],
        [0.869, 0.865],
        [0.336, 0.075],
        [0.82, 0.12],
        [0.67, 0.3],
      ]

  // Vary the scatter slightly between visits while keeping it stable on resize.
  const scatter = items.map(() => Math.random() - 0.5)
  const copy = intro?.querySelector('.hero-copy') ?? intro
  // Reuse the same artwork down the page. Wide gaps can take a full mark.
  // Elsewhere stay outside the entire content and footer columns, even on
  // pages that insert long tables or expand disclosures after first paint.
  const footer = document.querySelector<HTMLElement>('body > footer')!
  const extras: (HTMLElement | SVGSVGElement)[] = []
  const artwork = [2, 5, 0, 8, 1, 4, 6, 3, 7]
  function scatterPage(frame: DOMRect, start: number) {
    const end = footer.getBoundingClientRect().bottom - frame.top
    const content = main!.getBoundingClientRect()
    const foot = footer.querySelector('.wrap')!.getBoundingClientRect()
    const margin = Math.min(content.left, foot.left) - frame.left
    const narrow = margin < 46
    const blocks = [...main!.children, footer]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width && r.height)
    const total = Math.max(0, Math.round((end - start) / (narrow ? 230 : 165)))
    layer!.style.height = Math.max(0, end) + 'px'
    while (extras.length > total) {
      const mark = extras.pop()!
      observe.unobserve(mark)
      active.delete(mark)
      mark.remove()
    }
    for (let i = 0; i < total; i++) {
      const offset = scatter[i % scatter.length]
      const y = start + ((i + 0.5 + offset * 0.42) * (end - start)) / total
      const gap = blocks.every((r) => y + frame.top + 27 < r.top || y + frame.top - 27 > r.bottom)
      const small = narrow && !gap
      const index = small ? [2, 0, 4, 6][i % 4] : artwork[i % artwork.length]
      let mark = extras[i]
      if (!mark || mark.dataset.index !== String(index)) {
        if (mark) {
          observe.unobserve(mark)
          active.delete(mark)
          mark.remove()
        }
        mark = items[index].cloneNode(true) as HTMLElement | SVGSVGElement
        mark.removeAttribute('style')
        mark.removeAttribute('data-in-view')
        mark.removeAttribute('data-moving')
        mark.dataset.index = String(index)
        mark.classList.add('page-mark')
        extras[i] = mark
        marks.append(mark)
        observe.observe(mark)
      }
      const inset = margin * (0.5 + (margin > 80 ? offset * 0.5 : 0))
      const x = gap ? frame.width * (0.5 + 0.7 * offset) : i % 2 ? frame.width - inset : inset
      mark.classList.toggle('small-mark', small)
      mark.toggleAttribute('data-placed', gap || margin >= 16)
      mark.style.left = Math.round(x) + 'px'
      mark.style.top = Math.round(y) + 'px'
    }
  }

  function arrange() {
    const frame = layer!.getBoundingClientRect()
    if (!intro || !copy) {
      scatterPage(frame, 0)
      return
    }
    const model = intro.querySelector('.exhibit')?.getBoundingClientRect()
    // Ignore the temporary vertical offset of the Stage 1 entrance animation.
    const shift = new DOMMatrixReadOnly(getComputedStyle(copy).transform).m42
    const bottom =
      model && model.width > frame.width * 0.7
        ? model.top
        : intro!.getBoundingClientRect().bottom - (hero ? 0 : shift)
    const height = bottom - frame.top
    const compact = frame.width < 781
    const anchors = compact ? narrow : wide
    const occupied: DOMRect[] = []
    // Text ranges follow wrapped lines instead of blocking a full column.
    for (const el of intro!.querySelectorAll('.kicker,h1,p,a,.exhibit')) {
      const reserve = (box: DOMRect) =>
        occupied.push(
          new DOMRect(box.x, box.y - (copy.contains(el) ? shift : 0), box.width, box.height),
        )
      if (el.matches('p,h1,.kicker')) {
        const range = document.createRange()
        range.selectNodeContents(el)
        for (const box of range.getClientRects()) reserve(box)
      } else reserve(el.getBoundingClientRect())
    }
    const sizes = items.map((el) => el.getBoundingClientRect())
    scatterPage(frame, height)
    let count = 0
    items.forEach((el, i) => {
      const [u, v] = anchors[i]
      const { width: w, height: h } = sizes[i]
      const left = Math.round(frame.width * u + scatter[i] * (compact ? 4 : 24) - w / 2),
        top = Math.round(height * v - h / 2)
      const x = left + frame.left,
        y = top + frame.top
      const fits =
        left >= 9 &&
        left + w <= frame.width - 9 &&
        top >= 9 &&
        top + h <= height - 9 &&
        !occupied.some(
          (box) =>
            x + w + 10 > box.left &&
            x - 10 < box.right &&
            y + h + 10 > box.top &&
            y - 10 < box.bottom,
        )
      const placed = fits && count < (compact ? 5 : 8)
      el.toggleAttribute('data-placed', placed)
      if (!placed) return
      el.style.left = left + 'px'
      el.style.top = top + 'px'
      count++
      occupied.push(new DOMRect(x - 16, y - 12, w + 32, h + 24))
    })
  }
  const motion = matchMedia('(prefers-reduced-motion: no-preference)')
  const active = new Set<HTMLElement | SVGSVGElement>()
  let frame = 0
  let x = 0
  let y = 0
  function move(mark: HTMLElement | SVGSVGElement) {
    mark.style.setProperty('--pointer-x', x + 'px')
    mark.style.setProperty('--pointer-y', y + 'px')
  }
  function sync(mark: HTMLElement | SVGSVGElement) {
    const moving = active.has(mark) && !document.hidden && motion.matches
    mark.toggleAttribute('data-moving', moving)
    if (!motion.matches) {
      x = y = 0
      mark.style.removeProperty('--pointer-x')
      mark.style.removeProperty('--pointer-y')
    } else if (moving) move(mark)
    for (const animation of mark.getAnimations()) {
      if (!(animation instanceof CSSTransition)) continue
      if (moving) animation.play()
      else animation.pause()
    }
  }
  const observe = new IntersectionObserver(
    (entries) => {
      layer.toggleAttribute('data-observed', true)
      for (const entry of entries) {
        const mark = entry.target as HTMLElement | SVGSVGElement
        if (!mark.isConnected) continue
        const visible = entry.intersectionRatio >= 0.999 && entry.isIntersecting
        mark.toggleAttribute('data-in-view', visible)
        if (visible) active.add(mark)
        else active.delete(mark)
        sync(mark)
      }
    },
    { threshold: 0.999, rootMargin: '-2px 0px' },
  )
  items.forEach((mark) => observe.observe(mark))
  if (layer.classList.contains('reading-background')) {
    items.forEach((mark) => mark.toggleAttribute('data-placed', true))
  } else {
    const size = new ResizeObserver(arrange)
    for (const el of [main, intro, footer, document.querySelector('body>header')])
      if (el) size.observe(el)
    document.fonts.ready.then(arrange)
  }
  function syncMotion() {
    cancelAnimationFrame(frame)
    frame = 0
    active.forEach(sync)
  }
  document.addEventListener('visibilitychange', syncMotion)
  motion.addEventListener('change', syncMotion)
  function pointer(event: PointerEvent) {
    if (event.pointerType === 'touch' || !motion.matches || document.hidden) return
    const dx = (2 * event.clientX) / innerWidth - 1
    const dy = (2 * event.clientY) / innerHeight - 1
    const scale = Math.hypot(dx, dy, 0.5)
    x = dx / scale
    y = dy / scale
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        active.forEach(move)
      })
  }
  window.addEventListener('pointermove', pointer, { passive: true, capture: true })
  window.addEventListener('firstpointer', (event) => pointer((event as CustomEvent).detail), {
    once: true,
  })
}
