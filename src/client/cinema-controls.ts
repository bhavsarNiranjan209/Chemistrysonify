import { reactionProgress, soundMeter, type Presentation } from '../viz/cinema'
import type { Structure } from '../viz/reference-structures'
import type { Note } from '../audio/score'

export function cinemaControls(panel: HTMLElement, present: (state: Presentation) => void) {
  const bar = panel.querySelector<HTMLElement>('[data-cinema]')!
  const sheet = panel.querySelector<HTMLElement>('.structure-sheet')!
  const button = (name: string) => panel.querySelector<HTMLButtonElement>('[data-' + name + ']')!
  const vibration = button('toggle="vibrate"'),
    camera = button('camera'),
    spread = button('spread'),
    build = button('build'),
    expand = button('expand')
  const note = bar.querySelector<HTMLElement>('[data-motion-note]')!
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  const measure = soundMeter()
  const state: Presentation = { spread: 0, camera: false, sites: Infinity }
  let enabled = !media.matches,
    record: Structure | undefined,
    three = false,
    animation = 0
  const pressed = (b: HTMLButtonElement, on: boolean) => b.setAttribute('aria-pressed', String(on))
  function sync() {
    vibration.disabled = media.matches
    pressed(vibration, enabled)
    vibration.querySelector('span')!.textContent = enabled ? 'On' : 'Off'
    camera.hidden = !three
    camera.disabled = media.matches || !enabled
    pressed(camera, state.camera)
    spread.hidden =
      !record ||
      !!record.shellRadii ||
      !!record.edges?.length ||
      !!record.reaction ||
      record.atoms.length < 2
    pressed(spread, state.spread > 0)
    build.hidden =
      !record ||
      !!record.reaction ||
      (!record.edges?.length && !record.bonds.some((b) => b.kind === 'ionic'))
    build.disabled = media.matches
    build.textContent = record?.edges?.length ? 'Build cell' : 'Assemble ions'
    note.textContent = media.matches
      ? 'Motion is off in your device settings.'
      : state.spread
        ? 'Exploded view · Measurements refer to the original structure.'
        : record?.shellRadii && enabled
          ? 'Artistic mapping · Rings show occupied shells. Motion follows playback.'
          : state.mapping && enabled
            ? 'Artistic mapping · Reaction playback moves atoms between the two sides.'
            : enabled
              ? 'Artistic mapping · Motion follows playback audio.'
              : 'Artistic mapping · Turn on vibration to follow playback.'
  }
  function cancel() {
    cancelAnimationFrame(animation)
    state.sites = Infinity
  }
  function reset() {
    cancel()
    state.camera = false
    state.spread = 0
    state.sound = undefined
    sync()
    present(state)
  }
  panel.querySelector('[data-stage]')!.addEventListener('cameraoverride', () => {
    state.camera = false
    pressed(camera, false)
    present(state)
  })
  vibration.onclick = () => {
    enabled = !enabled
    if (!enabled) {
      state.camera = false
      state.sound = undefined
    }
    sync()
    present(state)
  }
  camera.onclick = () => {
    state.camera = !state.camera
    sync()
    present(state)
  }
  spread.onclick = () => {
    cancel()
    state.spread = state.spread ? 0 : 1
    sync()
    present(state)
  }
  build.onclick = () => {
    if (!record || media.matches) return
    cancel()
    state.spread = 0
    sync()
    const total = record.atoms.length
    const start = performance.now()
    function tick(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / 1800))
      const n = Math.min(total, 1 + Math.floor(t * (total - 1)))
      if (state.sites !== n) {
        state.sites = n
        note.textContent =
          (record?.edges?.length ? 'Unit cell' : 'Neighbouring ions') +
          ' · ' +
          n +
          ' of ' +
          total +
          ' sites'
        present(state)
      }
      if (t < 1) animation = requestAnimationFrame(tick)
      else {
        cancel()
        sync()
        present(state)
      }
    }
    tick(start)
  }
  expand.hidden = !document.fullscreenEnabled
  sheet.addEventListener('fullscreenchange', () => {
    const title = document.fullscreenElement === sheet ? 'Exit fullscreen' : 'Enter fullscreen'
    expand.title = title
    expand.setAttribute('aria-label', title)
  })
  expand.onclick = async () => {
    try {
      if (document.fullscreenElement === sheet) await document.exitFullscreen()
      else await sheet.requestFullscreen()
    } catch {
      note.textContent = 'Fullscreen is unavailable in this browser.'
    }
  }
  return {
    state,
    reset,
    cancel,
    configure(next: Structure | undefined, is3d: boolean, scheme: boolean, mapping?: number[]) {
      if (next?.id !== record?.id || three !== is3d || media.matches) {
        cancel()
        state.camera = false
        state.spread = 0
        state.sound = undefined
      }
      if (media.matches) enabled = false
      record = next
      state.mapping = mapping
      three = is3d
      bar.hidden = !next && !scheme
      sync()
    },
    audio(time: number, active: Note[], analyser: AnalyserNode | null, score: Note[] = []) {
      if (!enabled || media.matches || bar.hidden) return
      const onset = state.mapping && score.find((n) => n.phase === 1)?.start
      if ((active.length || onset) && analyser) {
        state.sound = measure(time, active, analyser)
        if (onset) state.sound.progress = reactionProgress(time, onset)
      } else if (state.sound) state.sound = undefined
      else return
      present(state)
    },
  }
}
