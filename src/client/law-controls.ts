import { laws, isLaw, modelMode, sampleLaw, lawScore } from '../chem/law-models.ts'
import { restoreControl } from '../core/studio-state.js'
type Element = Parameters<typeof sampleLaw>[3][number]

export function mountLawControls(params: URLSearchParams, linkedModel: string | undefined) {
  const select = document.querySelector<HTMLSelectElement>('#law')!
  const temperature = document.querySelector<HTMLInputElement>('#model-temperature')!
  const amount = document.querySelector<HTMLInputElement>('#model-amount')!
  const plot = document.querySelector<SVGPolylineElement>('#law-plot polyline')!
  const levels = document.querySelector<SVGGElement>('#law-levels')!
  const requested = linkedModel ?? params.get('law')
  if (isLaw(requested)) select.value = requested
  restoreControl(temperature, params.get('temperature'))
  restoreControl(amount, params.get('amount'))
  function current() {
    if (!isLaw(select.value)) throw Error('Choose a supported model.')
    return select.value
  }
  function score(mode: string, seconds: number, elements: Element[]) {
    for (const option of select.options)
      option.hidden = !isLaw(option.value) || modelMode(option.value) !== mode
    if (select.selectedOptions[0]?.hidden)
      select.value = Array.from(select.options).find((option) => !option.hidden)?.value ?? ''
    const law = current(),
      def = laws[law]
    const rows = sampleLaw(law, temperature.valueAsNumber, amount.valueAsNumber, elements)
    document.querySelector<HTMLElement>('#model-temperature-label')!.hidden = ![
      'ideal-gas',
      'nernst',
      'battery',
    ].includes(law)
    document.querySelector<HTMLElement>('#model-amount-label')!.hidden = law !== 'ideal-gas'
    document.querySelector('#model-k')!.textContent = temperature.value
    document.querySelector('#model-n')!.textContent = amount.value
    document.querySelector('#law-equation')!.textContent = def.equation
    document.querySelector<HTMLAnchorElement>('#law-source')!.href = def.source
    const values = rows.map((p) => p.y),
      lo = Math.min(...values),
      hi = Math.max(...values)
    const height = (value: number) => 96 - (92 * (value - lo)) / (hi - lo || 1)
    plot.style.display = law === 'levels' ? 'none' : ''
    levels.replaceChildren()
    if (law === 'levels') {
      for (const p of rows) {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line')
        line.setAttribute('x1', '8')
        line.setAttribute('x2', '292')
        line.setAttribute('y1', String(height(p.y)))
        line.setAttribute('y2', String(height(p.y)))
        line.setAttribute('stroke', 'currentColor')
        levels.append(line)
      }
    } else
      plot.setAttribute(
        'points',
        rows.map((p, i) => 4 + (292 * i) / (rows.length - 1) + ',' + height(p.y)).join(' '),
      )
    document.querySelector('#law-axis')!.textContent =
      def.x + ' → ' + def.y + ' · ' + lo.toPrecision(4) + ' to ' + hi.toPrecision(4)
    return lawScore(law, rows, seconds)
  }
  return {
    score,
    title: () => laws[current()].title,
    save(out: URLSearchParams) {
      out.set('law', select.value)
      out.set('temperature', temperature.value)
      out.set('amount', amount.value)
    },
    listen(changeModel: () => void, changeParameters: () => void) {
      select.oninput = changeModel
      temperature.oninput = amount.oninput = changeParameters
    },
  }
}
