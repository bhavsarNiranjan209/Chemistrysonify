import { specialStructure } from '../viz/special-structures'
import { referenceScene } from '../viz/reference-scene'
import { defaults } from '../viz/reference-structures'

export function exhibit(host: HTMLElement) {
  const model = specialStructure(969516, 'C21H20O6', 'Curcumin')
  const unavailable = () => {
    host.textContent = 'WebGL is unavailable.'
  }
  const scene = referenceScene(host, () => {}, unavailable)
  if (!scene) {
    unavailable()
    return
  }
  scene.model(model, { ...defaults, angle: false, lone: false, labels: false })
  window.addEventListener('pagehide', (e) => {
    if (!e.persisted) scene.dispose()
  })
}
