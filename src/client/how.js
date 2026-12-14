import { formulaProblem, soundProblem } from '../ui/recovery.ts'
import { $, node, button } from '../core/dom.js'
import { catalog } from '../core/catalog.js'
import { mountStructurePanel } from './structure-panel.ts'
import { parseFormula } from '../chem/formula-parser.ts'
import { makeScore, noteName } from '../audio/score.ts'
const { elements, compounds } = await catalog()
const viewer = mountStructurePanel(document.querySelector('[data-reference-viewer]'))
let currentPlayer
function update() {
  currentPlayer?.stop()
  const live = $('#ex-status'),
    trace = $('#trace')
  trace.replaceChildren()
  live.textContent = ''
  try {
    const input = $('#ex-formula').value
    const { counts, formula } = parseFormula(input, elements, compounds)
    viewer.update({ formula, identity: Object.hasOwn(compounds, input.toLowerCase()) ? input : '' })
    for (const note of makeScore(counts, { duration: 1 }, elements)) {
      const el = elements.find((e) => e.symbol === note.symbol),
        row = node('div', null, 'trace-row')
      const info = node('div')
      info.append(
        node('strong', el.name + ' × ' + counts[el.symbol]),
        node(
          'p',
          'Period ' +
            el.period +
            ' · ' +
            (el.group ? 'group ' + el.group : 'f-block series') +
            ' · ' +
            note.hz.toFixed(1) +
            ' Hz',
          'small',
        ),
      )
      row.append(
        info,
        button('Play ' + noteName(note.midi), async (event) => {
          const control = event.currentTarget
          try {
            currentPlayer = await import('../audio/engine.ts')
            trace.querySelectorAll('.active').forEach((r) => r.classList.remove('active'))
            row.classList.add('active')
            await currentPlayer.play(
              [{ ...note, start: 0, duration: 0.7, gain: 0.55 }],
              { volume: 0.55, instrument: 'bell' },
              () => row.classList.remove('active'),
            )
            live.textContent = el.name + ' produces ' + noteName(note.midi) + '. ' + note.reason
          } catch (e) {
            row.classList.remove('active')
            live.replaceChildren(soundProblem(e, () => control.click()))
          }
        }),
      )
      trace.append(row)
    }
  } catch (e) {
    live.replaceChildren(formulaProblem($('#ex-formula'), e.message))
    viewer.update({ error: e.message })
  }
}
$('#ex-formula').oninput = update
update()
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        e.target.classList.toggle('in-view', e.isIntersecting)
        if (e.isIntersecting && !matchMedia('(prefers-reduced-motion:reduce)').matches)
          e.target.animate(
            [
              { transform: 'translateX(-8px)', opacity: 0.65 },
              { transform: 'translateX(0)', opacity: 1 },
            ],
            { duration: 280 },
          )
      }),
    { threshold: 0.8 },
  )
  document.querySelectorAll('.pipeline li').forEach((el) => io.observe(el))
}
