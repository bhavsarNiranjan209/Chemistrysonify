import { laws, isLaw, modelMode, sampleLaw, lawScore } from '../chem/law-models.ts'
import { restoreControl } from '../core/studio-state.js'
type Element = Parameters<typeof sampleLaw>[3][number]

export function mountLawControls(params: URLSearchParams, linkedModel: string | undefined) {
  const select = document.querySelector<HTMLSelectElement>('#law')!
  const temperature = document.querySelector<HTMLInputElement>('#model-temperature')!
  const amount = document.querySelector<HTMLInputElement>('#model-amount')!
  const plot = document.querySelector<SVGPolylineElement>('#law-plot polyline')!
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
    document.querySelector('#law-title')!.textContent = def.title
    document.querySelector('#law-equation')!.textContent = def.equation
    document.querySelector<HTMLAnchorElement>('#law-source')!.href = def.source
    const values = rows.map((p) => p.y),
      lo = Math.min(...values),
      hi = Math.max(...values)
    const x = (i: number) => (300 * i) / (rows.length - 1)
    const y = (value: number) => (160 * (hi - value)) / (hi - lo || 1)
    const points = rows.map(({ y: value }, i) => [x(i), y(value)])
    // Dalton's categories are distinct compounds, with no interpolated values between them.
    const discrete = law === 'dalton'
    plot.setAttribute('points', discrete ? '' : points.join(' '))
    document.querySelector('#law-plot g')!.replaceChildren(
      ...points.map(([cx, cy]) => {
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
        dot.setAttribute('cx', String(cx))
        dot.setAttribute('cy', String(cy))
        dot.setAttribute('r', discrete ? '4' : '2')
        return dot
      }),
    )
    const tick = (value: number) => {
      const node = document.createElement('span')
      node.textContent = String(Number(value.toPrecision(3)))
      return node
    }
    document.querySelector('#law-values')!.replaceChildren(...[hi, (hi + lo) / 2, lo].map(tick))
    document.querySelector('#law-samples')!.replaceChildren(
      ...rows.flatMap((row, i) => {
        if (!discrete && i !== 0 && i !== rows.length - 1 && i !== Math.floor(rows.length / 2))
          return []
        const label = tick(row.x)
        if (discrete) label.textContent = row.label
        label.style.left = x(i) / 3 + '%'
        return [label]
      }),
    )
    document.querySelector('#law-x')!.textContent = def.x
    document.querySelector('#law-y')!.textContent = def.y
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
