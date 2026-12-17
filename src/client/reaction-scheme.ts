import {
  displayFormula,
  reactionParts,
  type Appearance,
  type Reaction,
  type Structure,
} from '../viz/reference-structures'
import { structureSVG } from '../viz/structure-svg'
import type { referenceScene } from '../viz/reference-scene'
import type { Presentation } from '../viz/cinema'

// Independent fits keep a short diatomic readable next to a large product.
// A coefficient belongs to the caption, not to the number of viewports.
export function reactionScheme(
  stage: HTMLElement,
  reaction: Reaction,
  options: Appearance,
  inspect: (model: Structure, index: number, phase: number) => void,
  createScene: typeof referenceScene | undefined,
  fallback: () => void,
) {
  const strip = document.createElement('div')
  strip.className = 'structure-scheme'
  const views = new Map<HTMLElement, NonNullable<ReturnType<typeof referenceScene>>>()
  const diagrams: ReturnType<typeof structureSVG>[] = []
  const sign = (parent: HTMLElement, text: string, arrow = false) => {
    const node = document.createElement('span')
    node.textContent = text
    node.className = arrow ? 'scheme-sign scheme-arrow' : 'scheme-sign'
    parent.append(node)
  }
  const parts = reactionParts(reaction)
  const surfaces: { host: HTMLDivElement; model: Structure; phase: number }[] = []
  parts.forEach((side, phase) => {
    if (phase) sign(strip, reaction.equation.includes('⇌') ? '⇌' : '→', true)
    const group = document.createElement('div')
    group.className = 'scheme-side'
    strip.append(group)
    side.forEach((part, i) => {
      if (i) sign(group, '+')
      const figure = document.createElement('figure')
      const caption = document.createElement('figcaption')
      const formula = document.createElement('strong')
      formula.textContent =
        (part.count > 1 ? part.count + ' × ' : '') + displayFormula(part.formula)
      const name = document.createElement('span')
      name.textContent =
        (part.record?.name ?? 'No verified structure') + (part.example ? ' (example isomer)' : '')
      caption.append(formula, name)
      const host = document.createElement('div')
      host.className = 'species-model'
      host.setAttribute('role', 'group')
      host.setAttribute('aria-label', (phase ? 'Product ' : 'Reactant ') + formula.textContent)
      figure.dataset.separator = i
        ? ' + '
        : phase
          ? reaction.equation.includes('⇌')
            ? ' ⇌ '
            : ' → '
          : ''
      figure.append(host, caption)
      group.append(figure)
      if (part.record) surfaces.push({ host, model: part.record, phase })
      else host.textContent = 'Not available'
    })
  })
  stage.replaceChildren(strip)
  const dispose = () => {
    for (const scene of views.values()) scene.dispose()
    views.clear()
  }
  for (const { host, model, phase } of surfaces) {
    const pick = (index: number) => {
      inspect(model, index, phase)
      for (const [node, v] of views) v.select(node === host ? index : -1)
      for (const el of strip.querySelectorAll<SVGElement>('[data-atom]'))
        el.setAttribute(
          'aria-pressed',
          String(host.contains(el) && Number(el.dataset.atom) === index),
        )
    }
    const opts = { ...options, selected: -1 }
    if (createScene) {
      host.tabIndex = 0
      const scene = createScene(host, pick, fallback)
      if (!scene) {
        dispose()
        return
      }
      views.set(host, scene)
      scene.model(model, opts)
    } else {
      const svg = structureSVG(
        model,
        opts,
        pick,
        Math.max(80, host.clientWidth),
        Math.max(90, host.clientHeight),
      )
      host.append(svg)
      diagrams.push(svg)
    }
  }
  return {
    dispose,
    reset() {
      for (const scene of views.values()) scene.reset()
    },
    present(state: Presentation) {
      for (const scene of views.values()) scene.present(state)
      for (const svg of diagrams) svg.present(state)
    },
    snapshot(figure: Element) {
      const host = figure.querySelector<HTMLElement>('.species-model')!
      return views.get(host)?.snapshot()
    },
  }
}
