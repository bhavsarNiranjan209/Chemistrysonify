import { notation, orbitalData, type Subshell } from '../chem/orbitals'
import {
  drawOrbitals,
  firstFrame,
  shapeNames,
  shellColor,
  type OrbitalFrame,
  type Site,
} from '../viz/orbital-scene'
import { soundMeter } from '../viz/cinema'
import { makeScore, noteName, type Note } from '../audio/score'
import { atomPreview } from './atom-preview'
import type { Soundtrack } from '../viz/export-frame'

export function orbitalView(panel: HTMLElement, track: () => Soundtrack | undefined) {
  const get = <T extends HTMLElement = HTMLElement>(name: string) =>
    panel.querySelector<T>('[data-' + name + ']')!
  const stage = get('render'),
    host = get('stage'),
    tools = get('orbital-tools'),
    facts = get('orbit-facts')
  const shells = get('shells'),
    sub = get<HTMLSelectElement>('sub'),
    speed = get<HTMLSelectElement>('orbit-speed')
  const pause = get<HTMLButtonElement>('orbit-pause'),
    shape = get('shape')
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  const canvas = document.createElement('canvas')
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', 'Orbital view')
  canvas.style.touchAction = 'none'
  const ctx = canvas.getContext('2d')!
  const meter = soundMeter()
  let state: OrbitalFrame | undefined,
    frame = 0,
    last = 0,
    visible = false,
    paused = media.matches,
    peak = 0,
    beat = 0
  let sites: Site[] = []
  let voices: Note[] = []
  const audition = atomPreview(() => {
    const current = track()
    return {
      score: voices.filter((v) => v.shell === state?.selected.n),
      volume: current?.volume ?? 0.55,
      instrument: current?.instrument ?? 'bell',
    }
  })
  const light = () => document.documentElement.dataset.theme === 'light'
  function draw(now: number) {
    frame = 0
    if (!state || !visible || document.hidden) return
    const active = !paused && !media.matches
    if (last && active) state.time += Math.min(0.075, (now - last) / 1000) * state.speed
    last = now
    const dpr = Math.min(devicePixelRatio, 2)
    const w = stage.clientWidth,
      h = stage.clientHeight
    if (!w || !h) return
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const strength = active ? Math.max(peak, Math.max(0, (beat - now) / 550)) : 0
    sites = drawOrbitals(ctx, state, w, h, light(), strength, true)
    if (active) requestDraw()
  }
  function requestDraw() {
    if (state && !frame) frame = requestAnimationFrame(draw)
  }
  function describe() {
    if (!state) return
    const s = state.selected
    const shellCount = state.data.element.shells[s.n - 1]
    const info = document.createElement('bdi')
    info.dir = 'ltr'
    info.translate = false
    info.textContent =
      'n = ' +
      s.n +
      ' · ℓ = ' +
      s.l +
      ' · ' +
      notation(s) +
      ' · ' +
      (state.shape ? shapeNames[s.l] + ' · ' : '') +
      (state.electron < 0 ? shellCount + ' e⁻' : 'e⁻ ' + (state.electron + 1) + ' / ' + s.count)
    facts.replaceChildren(info)
    sub.value = s.n + s.type
    shape.setAttribute('aria-pressed', String(state.shape))
    for (const b of shells.querySelectorAll('button')) {
      b.setAttribute('aria-pressed', String(Number(b.value) === s.n))
      b.style.setProperty('--ring', shellColor(Number(b.value), light()))
    }
    const voice = voices.find((v) => v.shell === s.n)!
    const note = document.createElement('bdi')
    note.dir = 'ltr'
    note.textContent = noteName(voice.midi) + ' · ' + voice.hz.toFixed(1) + ' Hz'
    facts.append(note)
    requestDraw()
  }
  function choose(s: Subshell, electron = -1) {
    if (!state) return
    state.selected = s
    state.electron = electron
    describe()
    if (!panel.closest('[data-status]:not([data-status=ready])')) {
      const preview = audition.select({ el: state.data.element.symbol })
      preview.className = 'sr'
      facts.append(preview)
      if ((track()?.volume ?? 1) > 0) beat = performance.now() + 550
    }
    panel.dispatchEvent(new Event('modelchange', { bubbles: true }))
  }
  function syncMotion() {
    if (media.matches) paused = true
    pause.textContent = paused ? 'Resume' : 'Pause'
    pause.disabled = speed.disabled = media.matches
    last = 0
    requestDraw()
  }
  const resize = new ResizeObserver(requestDraw)
  const observer = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting
    last = 0
    requestDraw()
  })
  function close() {
    if (!state) return
    state = undefined
    peak = beat = last = 0
    audition.stop()
    cancelAnimationFrame(frame)
    frame = 0
    observer.disconnect()
    resize.disconnect()
    document.removeEventListener('visibilitychange', requestDraw)
    window.removeEventListener('themechange', describe)
    media.removeEventListener('change', syncMotion)
    host.removeEventListener('keydown', keys)
    canvas.remove()
    tools.hidden = true
  }
  function open(symbol: string, three: boolean) {
    if (state && state.data.element.symbol === symbol) {
      state.three = three
      audition.setVolume(track()?.volume ?? 0.55)
      requestDraw()
      return
    }
    close()
    const data = orbitalData(symbol)
    state = firstFrame(data, three)
    voices = makeScore({ [symbol]: 1 }, { mode: 'shells', duration: 4 }, [data.element])
    get('config').textContent =
      'Z = ' +
      data.element.number +
      ' · ' +
      data.element.configuration.replace(
        /([spdf])(\d+)/g,
        (_, l, count) => l + String(count).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]),
      )
    get('qualification').textContent = data.qualification
    get<HTMLAnchorElement>('orbit-source').href = data.reference
    shells.replaceChildren(
      ...data.element.shells.map((count, i) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.value = String(i + 1)
        button.translate = false
        button.textContent = 'n' + (i + 1) + ' · ' + count + 'e⁻'
        button.onclick = () => {
          if (state) state.shape = false
          choose(data.subshells.filter((s) => s.n === i + 1).at(-1)!)
        }
        return button
      }),
    )
    sub.replaceChildren(...data.subshells.map((s) => new Option(notation(s), s.n + s.type)))
    sub.onchange = () => choose(data.subshells[sub.selectedIndex])
    speed.value = '1'
    paused = media.matches
    stage.replaceChildren(canvas)
    tools.hidden = false
    observer.observe(canvas)
    resize.observe(stage)
    document.addEventListener('visibilitychange', requestDraw)
    window.addEventListener('themechange', describe)
    media.addEventListener('change', syncMotion)
    host.addEventListener('keydown', keys)
    describe()
    syncMotion()
  }
  shape.onclick = () => {
    if (!state) return
    state.shape = !state.shape
    state.electron = -1
    describe()
    panel.dispatchEvent(new Event('modelchange', { bubbles: true }))
  }
  pause.onclick = () => {
    paused = !paused
    syncMotion()
  }
  speed.onchange = () => {
    if (state) state.speed = Number(speed.value)
    panel.dispatchEvent(new Event('modelchange', { bubbles: true }))
  }
  const reset = () => {
    if (!state) return
    state.yaw = 0.36
    state.pitch = -0.22
    state.zoom = 1
    state.time = 0
    requestDraw()
  }
  get('orbit-reset').onclick = reset
  canvas.ondblclick = reset
  function zoom(factor: number) {
    if (state) state.zoom = Math.min(3.8, Math.max(0.55, state.zoom * factor))
    requestDraw()
  }
  function keys(e: KeyboardEvent) {
    if (!state || e.target !== host) return
    if (e.key === '0') reset()
    else if (['+', '=', '-'].includes(e.key)) zoom(e.key === '-' ? 0.88 : 1.14)
    else if (e.key.startsWith('Arrow')) {
      const d = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1
      if (!state.three || e.shiftKey) {
        const sections = state.data.subshells
        choose(sections[(sections.indexOf(state.selected) + d + sections.length) % sections.length])
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') state.yaw += d * 0.14
      else state.pitch += d * 0.14
    } else return
    e.preventDefault()
    requestDraw()
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(Math.exp(-e.deltaY * 0.0015))
    },
    { passive: false },
  )
  const pointers = new Map<number, PointerEvent>()
  let origin: PointerEvent | undefined
  canvas.onpointerdown = (e) => {
    origin = pointers.size ? undefined : e
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
  }
  canvas.onpointermove = (e) => {
    const prior = pointers.get(e.pointerId)
    if (!prior || !state) return
    if (origin && Math.hypot(e.clientX - origin.clientX, e.clientY - origin.clientY) > 5)
      origin = undefined
    const other = [...pointers.values()].find((p) => p.pointerId !== e.pointerId)
    if (other) {
      const distance = (p: PointerEvent) =>
        Math.hypot(other.clientX - p.clientX, other.clientY - p.clientY)
      zoom(distance(e) / Math.max(1, distance(prior)))
    } else if (state.three) {
      state.yaw += (e.clientX - prior.clientX) * 0.012
      state.pitch += (e.clientY - prior.clientY) * 0.012
      requestDraw()
    }
    pointers.set(e.pointerId, e)
  }
  canvas.onlostpointercapture = (e) => {
    pointers.delete(e.pointerId)
  }
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    if (!origin || !state) return
    origin = undefined
    const distance = (site: Site) => Math.hypot(e.offsetX - site.x, e.offsetY - site.y)
    const nearest = sites
      .filter((s) => distance(s) < (s.electron >= 0 ? 14 : 8))
      .sort(
        (a, b) => Number(b.electron >= 0) - Number(a.electron >= 0) || distance(a) - distance(b),
      )[0]
    if (nearest) choose(nearest.sub, nearest.electron)
    else if (state.shape) choose(state.selected)
  }
  return {
    open,
    close,
    canvas,
    frame: () => state && { ...state },
    notes: () => voices,
    setVolume: audition.setVolume,
    restore(value: string, rate = 1) {
      if (!state) return
      state.speed = rate
      speed.value = String(rate)
      const [id, mode] = value.split('/')
      state.selected = state.data.subshells.find((s) => s.n + s.type === id) ?? state.selected
      state.shape = mode === 'shape'
      state.electron = -1
      describe()
    },
    audio(time: number, active: Note[], analyser: AnalyserNode | null) {
      if (!state) return
      peak = analyser
        ? (meter(time, active, analyser).levels.get(state.data.element.symbol) ?? 0)
        : 0
      requestDraw()
    },
  }
}
