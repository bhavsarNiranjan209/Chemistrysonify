import { displayFormula, type reactionParts } from '../viz/reference-structures'

type Parts = ReturnType<typeof reactionParts>

export function reactionStepper(
  root: HTMLElement,
  stage: HTMLElement,
  select: (index: number) => void,
) {
  const get = (key: string) => root.querySelector<HTMLElement>('[data-' + key + ']')!
  const prev = get('stepper-prev') as HTMLButtonElement
  const next = get('stepper-next') as HTMLButtonElement
  const dots = get('stepper-dots')
  let index = 0

  function go(to: number) {
    if (root.hidden || to === index || to < 0 || to >= dots.childElementCount) return
    const focus = document.activeElement
    select(to)
    if (
      dots.contains(focus) ||
      (focus === prev && prev.disabled) ||
      (focus === next && next.disabled)
    )
      dots.querySelector<HTMLButtonElement>('[aria-current="step"]')?.focus({ preventScroll: true })
  }
  prev.onclick = () => go(index - 1)
  next.onclick = () => go(index + 1)
  function navigate(event: KeyboardEvent) {
    if (
      (event.target as Element).closest('[data-reaction-tools]') ||
      root.hidden ||
      event.shiftKey ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey
    )
      return
    const target = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: dots.childElementCount - 1,
    }
    if (!Object.hasOwn(target, event.key)) return
    event.preventDefault()
    // The scene also handles arrow keys. Shift+arrows still rotate the model.
    event.stopImmediatePropagation()
    go(target[event.key as keyof typeof target])
  }
  stage.addEventListener('keydown', navigate, true)

  // Ignore vertical scrolling and multi-touch gestures used to pan and zoom.
  let start: Touch | undefined
  function horizontalTravel(touch: Touch | undefined) {
    if (!start || !touch || start.identifier !== touch.identifier) return 0
    const dx = touch.clientX - start.clientX
    return Math.abs(dx) > 1.5 * Math.abs(touch.clientY - start.clientY) ? dx : 0
  }
  // A fast horizontal flick must not start a browser fling that consumes the next tap.
  root.addEventListener(
    'touchmove',
    (event) => {
      if (event.cancelable && Math.abs(horizontalTravel(event.touches[0])) > 8)
        event.preventDefault()
    },
    { passive: false },
  )
  function bindSwipe(node: HTMLElement) {
    node.addEventListener(
      'touchstart',
      (event) => {
        start = !root.hidden && event.touches.length === 1 ? event.touches[0] : undefined
      },
      { passive: true },
    )
    node.addEventListener('touchcancel', () => {
      start = undefined
    })
    node.addEventListener(
      'touchend',
      (event) => {
        const dx = horizontalTravel(event.changedTouches[0])
        start = undefined
        if (Math.abs(dx) >= 44) go(index + (dx < 0 ? 1 : -1))
      },
      { passive: true },
    )
  }
  bindSwipe(stage)

  return (parts: Parts | undefined, selected: number) => {
    root.hidden = !parts
    if (!parts) return
    index = selected
    const entries = parts.flat()
    const part = entries[index]
    get('step-side').textContent = index < parts[0].length ? 'Reactant' : 'Product'
    get('species-formula').textContent = displayFormula(part.formula)
    get('species-coefficient').textContent = String(part.count)
    prev.disabled = index === 0
    next.disabled = index === entries.length - 1
    if (dots.childElementCount !== entries.length) {
      dots.replaceChildren(
        ...entries.map((_, i) => {
          const dot = document.createElement('button')
          dot.type = 'button'
          dot.dataset.stepperDot = String(i)
          dot.onclick = () => go(i)
          return dot
        }),
      )
    }
    entries.forEach((entry, i) => {
      const dot = dots.children[i] as HTMLButtonElement
      dot.setAttribute(
        'aria-label',
        (i < parts[0].length ? 'Reactant ' : 'Product ') +
          (i + 1) +
          ', ' +
          entry.count +
          ' × ' +
          displayFormula(entry.formula),
      )
      dot.setAttribute('aria-current', i === index ? 'step' : 'false')
    })
  }
}
