import type { OrbitalData, Subshell } from '../chem/orbitals.ts'

export interface OrbitalFrame {
  data: OrbitalData
  three: boolean
  selected: Subshell
  shape: boolean
  electron: number
  yaw: number
  pitch: number
  zoom: number
  speed: number
  time: number
}
export interface Site {
  x: number
  y: number
  sub: Subshell
  electron: number
}

const tau = Math.PI * 2
const colors = ['#61dcff', '#ffbb6f', '#a698ff', '#64dfbd', '#ff87b0', '#91d876', '#f9df82']
const daylight = ['#0079a7', '#bc5700', '#6849c9', '#007a66', '#ba336b', '#447b0b', '#926300']
export function shellColor(n: number, light: boolean) {
  return (light ? daylight : colors)[n - 1]
}

export function firstFrame(data: OrbitalData, three: boolean): OrbitalFrame {
  const selected = data.subshells.reduce((a, b) => (b.l >= a.l ? b : a))
  return {
    data,
    three,
    selected,
    shape: false,
    electron: -1,
    yaw: 0.36,
    pitch: -0.22,
    zoom: 1,
    speed: 1,
    time: 0,
  }
}

// A real angular harmonic for each l. The radius of the teaching surface
// encodes relative amplitude. This does not model radial nodes or energies.
export function harmonic(l: number, x: number, y: number, z: number) {
  return l === 0 ? 1 : l === 1 ? x : l === 2 ? 2 * x * y : 3 * Math.sqrt(3) * x * y * z
}
export const shapeNames = ['s', 'pₓ', 'dₓᵧ', 'fₓᵧ𝓏']
type Point = [number, number, number]
const clouds = new Map<number, Float32Array>()
function envelope(l: number) {
  const saved = clouds.get(l)
  if (saved) return saved
  const points: number[] = []
  // Fibonacci sampling is deterministic in stills, live playback and video.
  for (let i = 0; i < 18000; i++) {
    const z = (i + 0.5) / 9000 - 1,
      r = Math.sqrt(1 - z * z),
      a = i * 2.3999632297
    const x = r * Math.cos(a),
      y = r * Math.sin(a)
    const f = harmonic(l, x, y, z)
    if (Math.abs(f) < 0.12) continue
    const radius = 180 * Math.abs(f) * (0.93 + 0.07 * Math.sin(i * 74.9))
    points.push(radius * x, radius * y, radius * z, f)
  }
  const result = Float32Array.from(points)
  clouds.set(l, result)
  return result
}

export function drawOrbitals(
  ctx: CanvasRenderingContext2D,
  state: OrbitalFrame,
  width: number,
  height: number,
  light: boolean,
  pulse = 0,
  interactive = false,
) {
  const { three, selected, shape, time, zoom, data } = state
  const sites: Site[] = []
  const scale = (Math.min(width, height) / 432) * zoom
  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.scale(scale, scale)
  const yaw = three ? state.yaw + time * 0.14 : 0
  const pitch = three ? state.pitch : 0
  const ca = Math.cos(yaw),
    sa = Math.sin(yaw),
    cb = Math.cos(pitch),
    sb = Math.sin(pitch)
  const project = (x: number, y: number, z: number): Point => {
    const depth = z * ca - x * sa
    return [x * ca + z * sa, y * cb - depth * sb, y * sb + depth * cb]
  }
  const hit = (x: number, y: number, sub: Subshell, electron = -1) => {
    if (interactive)
      sites.push({ x: x * scale + width / 2, y: y * scale + height / 2, sub, electron })
  }
  function sphere(x: number, y: number, r: number, base: string, core = false) {
    const gradient = ctx.createRadialGradient(x - r * 0.34, y - r * 0.42, 0, x, y, r)
    gradient.addColorStop(0, '#ffffff')
    gradient.addColorStop(core ? 0.45 : 0.5, base)
    gradient.addColorStop(1, core ? '#571e35' : light ? '#0a3552' : base + '94')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fill()
  }
  function halo(x: number, y: number, r: number, color: string) {
    const shade = ctx.createRadialGradient(x, y, 0, x, y, r)
    shade.addColorStop(0, color + (light ? '44' : '9b'))
    shade.addColorStop(1, color + '00')
    ctx.fillStyle = shade
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const shells = data.element.shells
  const coreRadius = shape ? 15 : Math.min(35, 59 - 5.7 * shells.length)
  function nucleus() {
    const r = coreRadius * (1 + pulse * 0.12)
    if (three) halo(0, 0, r * 1.68, '#ff7752')
    ctx.save()
    // Keep the bright edge outside the symbol's dark reading area.
    const glass = ctx.createRadialGradient(-r * 0.24, -r * 0.36, 0, 0, 0, r)
    glass.addColorStop(0, light ? '#ae4146' : '#bf4954')
    glass.addColorStop(0.58, '#81253e')
    glass.addColorStop(0.83, '#4c142f')
    glass.addColorStop(0.96, '#ed6446')
    glass.addColorStop(1, light ? '#a23537' : '#ffcb92')
    ctx.fillStyle = glass
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, tau)
    ctx.fill()
    const glint = ctx.createLinearGradient(0, -r, 0, -r * 0.48)
    glint.addColorStop(0, '#fff7cf')
    glint.addColorStop(1, '#ffb48300')
    ctx.strokeStyle = glint
    ctx.lineWidth = r * 0.085
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.86, Math.PI * 1.1, Math.PI * 1.69)
    ctx.stroke()

    const symbol = data.element.symbol
    ctx.direction = 'ltr'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.font = '700 ' + r * (symbol.length === 1 ? 1.06 : 0.87) + 'px Inter, sans-serif'
    const m = ctx.measureText(symbol)
    const width = m.actualBoundingBoxRight + m.actualBoundingBoxLeft
    const fit = Math.min(1, (1.38 * r) / width)
    ctx.scale(fit, fit)
    ctx.fillStyle = '#fffaf1'
    ctx.shadowColor = '#30031e'
    ctx.shadowBlur = 2
    ctx.fillText(
      symbol,
      (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
      (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
    )
    ctx.restore()
  }
  if (shape) {
    const cloud = envelope(selected.l)
    for (const front of [false, true]) {
      if (front) nucleus()
      for (let i = 0; i < cloud.length; i += 4) {
        const [x, y, z] = project(cloud[i], cloud[i + 1], cloud[i + 2])
        if (z >= 0 !== front) continue
        const f = cloud[i + 3]
        const s = (1.05 + Math.abs(f) * 1.2 + z / 210) * (1 + pulse * 0.25)
        ctx.globalAlpha = (front ? 0.6 : 0.25) * Math.abs(f)
        ctx.fillStyle = shellColor(f > 0 ? 1 : 2, light)
        ctx.fillRect(x, y, s, s)
      }
      ctx.globalAlpha = 1
    }
  } else {
    const particles: { p: Point; sub: Subshell; index: number; trail: Point[]; radius: number }[] =
      []
    for (let j = 0; j < shells.length; j++) {
      const n = j + 1,
        total = shells[j]
      const sections = data.subshells.filter((s) => s.n === n)
      const focused = selected.n === n
      const ink = shellColor(n, light)
      const radius =
        (190 - (shells.length - n) * Math.min(78, 151 / Math.max(1, shells.length - 1))) *
        (1 + 0.018 * pulse * Math.sin(19 * time + j))
      const tilt = three ? (j % 2 ? -1 : 1) * (0.72 + 0.12 * Math.sin(n * 3)) : 0
      const roll = three ? 0.43 + j * 1.13 : 0
      const point = (t: number): Point => {
        const x = radius * Math.cos(t),
          y = radius * Math.sin(t)
        return project(
          x * Math.cos(roll) - y * Math.cos(tilt) * Math.sin(roll),
          x * Math.sin(roll) + y * Math.cos(tilt) * Math.cos(roll),
          y * Math.sin(tilt),
        )
      }
      ctx.beginPath()
      for (let k = 0; k <= 144; k++) {
        const [x, y] = point((tau * k) / 144)
        if (k === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
        hit(x, y, focused ? selected : sections.at(-1)!)
      }
      ctx.strokeStyle = ink
      ctx.globalAlpha = focused ? 0.78 : 0.38
      ctx.lineWidth = (focused ? 1.8 : 1.2) + pulse
      ctx.stroke()
      ctx.globalAlpha = 1
      let ordinal = 0
      for (const sub of sections)
        for (let i = 0; i < sub.count; i++) {
          const t = (tau * ordinal++) / total - 1.12 + j * 0.63 + time * (0.93 / Math.sqrt(n))
          const trail: Point[] = []
          if (three)
            for (let k = 0; k <= 6; k++) trail.push(point(t - k * Math.min(0.058, 0.75 / total)))
          particles.push({
            p: point(t),
            sub,
            index: i,
            trail,
            radius: Math.max(4.5, 11 - shells.length * 0.82),
          })
        }
    }
    particles.sort((a, b) => a.p[2] - b.p[2])
    let behind = true
    for (const {
      p: [x, y, z],
      sub,
      index,
      trail,
      radius,
    } of particles) {
      if (behind && z >= 0) {
        nucleus()
        behind = false
      }
      const ink = shellColor(sub.n, light)
      const r = radius * (1 + z / 640) * (1 + pulse * 0.2)
      for (let k = 1; k < trail.length; k++) {
        ctx.strokeStyle = ink
        ctx.globalAlpha = 0.82 - k * 0.12
        ctx.lineWidth = r * (1 - k / 7)
        ctx.beginPath()
        ctx.moveTo(trail[k - 1][0], trail[k - 1][1])
        ctx.lineTo(trail[k][0], trail[k][1])
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      if (three) halo(x, y, r * 2.85, ink)
      if (three) sphere(x, y, r, ink)
      else {
        ctx.fillStyle = ink
        ctx.beginPath()
        ctx.arc(x, y, r, 0, tau)
        ctx.fill()
      }
      if (state.electron === index && sub === selected) {
        ctx.beginPath()
        ctx.arc(x, y, r + 5, 0, tau)
        ctx.lineWidth = 2
        ctx.strokeStyle = light ? '#111' : '#fff'
        ctx.stroke()
      }
      hit(x, y, sub, index)
    }
    if (behind) nucleus()
  }
  ctx.restore()
  return sites
}
