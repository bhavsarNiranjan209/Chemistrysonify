import '../ui/connection'
import { href } from '../lib/paths'
import { mountStructurePanel } from './structure-panel'

const formula = document.querySelector<HTMLSelectElement>('#model-formula')!
const rotation = document.querySelector<HTMLInputElement>('#rotation')!
const elevation = document.querySelector<HTMLInputElement>('#elevation')!
const viewer = mountStructurePanel(document.querySelector('[data-reference-viewer]')!)
function orient() {
  document.querySelector('#angle')!.textContent = rotation.value + '°'
  document.querySelector('#tilt')!.textContent = elevation.value + '°'
  viewer.orient((Number(rotation.value) * Math.PI) / 180, (Number(elevation.value) * Math.PI) / 180)
}
function select() {
  const name = formula.selectedOptions[0].dataset.name!
  viewer.update({ formula: formula.value, identity: name })
  document.querySelector('#model-label')!.textContent = name + ' · ' + formula.value
  document.querySelector<HTMLAnchorElement>('#model-studio')!.href = href(
    'create/?q=' + encodeURIComponent(formula.value),
  )
  orient()
}
formula.addEventListener('input', select)
for (const input of [rotation, elevation]) input.addEventListener('input', orient)
document.querySelector('#reset-view')!.addEventListener('click', () => {
  rotation.value = elevation.value = '0'
  orient()
})
select()
