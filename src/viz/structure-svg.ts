import {
  atomColor,
  bondColor,
  atomLabel,
  type Structure,
  type Appearance,
  type Pair,
} from './reference-structures'
import { diagramLayout } from './geometry'
const ns = 'http://www.w3.org/2000/svg'
let serial = 0
function node(tag: string, attrs: Record<string, string | number>, value?: string) {
  const e = document.createElementNS(ns, tag)
  for (const [key, v] of Object.entries(attrs)) e.setAttribute(key, String(v))
  if (value !== undefined) e.textContent = value
  return e
}
export function structureSVG(
  s: Structure,
  opts: Appearance,
  onPick: ((i: number) => void) | undefined,
  width = 540,
  height = 320,
  orbit?: Pair,
) {
  const svg = node('svg', {
    viewBox: '0 0 ' + width + ' ' + height,
    role: onPick ? 'group' : 'img',
    'aria-label': s.name + ' structure',
  }) as SVGSVGElement
  const id = 'mol-' + ++serial + '-',
    defs = node('defs', {})
  svg.append(defs)
  const skeletal = opts.style === 'skeletal'
  const layout = diagramLayout(s, width, height, orbit)
  const pts = layout.points,
    scale = layout.scale,
    k = Math.min(1, scale / 95)
  const line = (p: Pair, q: Pair, c: string, sw: number, extra = {}) =>
    svg.append(
      node('line', {
        x1: p[0],
        y1: p[1],
        x2: q[0],
        y2: q[1],
        stroke: c,
        'stroke-width': sw,
        'stroke-linecap': 'round',
        ...extra,
      }),
    )
  const label = (p: Pair, t: string) => {
    const w = t.length * 6.6 + 12
    svg.append(
      node('rect', {
        x: p[0] - w / 2,
        y: p[1] - 10,
        width: w,
        height: 19,
        rx: 9,
        fill: 'var(--panel)',
        stroke: 'var(--line)',
      }),
      node(
        'text',
        { x: p[0], y: p[1] + 3.5, 'text-anchor': 'middle', fill: 'var(--ink)', 'font-size': 11 },
        t,
      ),
    )
  }
  for (const [a, b] of layout.edges)
    line(a, b, 'var(--line)', 1, { 'stroke-dasharray': '4 4', 'data-cell-edge': '' })
  for (const r of s.shellRadii ?? [])
    svg.append(
      node('circle', {
        cx: layout.origin[0],
        cy: layout.origin[1],
        r: r * scale,
        fill: 'none',
        stroke: 'var(--muted)',
        'stroke-width': 1,
      }),
    )
  for (const b of s.bonds) {
    const p = pts[b.a],
      q = pts[b.b],
      dx = q[0] - p[0],
      dy = q[1] - p[1],
      len = Math.hypot(dx, dy) || 1,
      nx = -dy / len,
      ny = dx / len
    const bond = 'var(--bond)'
    const point = (t: number, d: number): Pair => [p[0] + dx * t + nx * d, p[1] + dy * t + ny * d]
    if (b.stereo === 'wedge')
      svg.append(
        node('polygon', {
          points: [p, point(1, 8 * k), point(1, -8 * k)].map((v) => v.join(',')).join(' '),
          fill: bond,
        }),
      )
    else if (b.stereo === 'dash') {
      for (let i = 1; i <= 8; i++) line(point(i / 9, -i * k), point(i / 9, i * k), bond, 2 * k)
    } else
      for (let i = 0; i < (b.order ?? 1); i++) {
        const d = (i - ((b.order ?? 1) - 1) / 2) * 7 * k,
          sw = Math.max(
            1.3,
            (opts.style === 'lewis' || skeletal ? 2.6 : b.order === 1 ? 7.5 : 5.2) * k,
          )
        const dash = ['ionic', 'contact', 'coordination'].includes(b.kind)
          ? { 'stroke-dasharray': '4 5' }
          : {}
        if (opts.style === 'lewis' || skeletal)
          line(point(0, d), point(1, d), 'var(--ink)', sw, dash)
        else {
          line(point(0, d), point(0.5, d), bondColor(s.atoms[b.a]), sw, dash)
          line(point(0.5, d), point(1, d), bondColor(s.atoms[b.b]), sw, dash)
        }
      }
    if (opts.length) label(point(0.5, 15), b.length.toFixed(2) + ' Å')
  }
  if (opts.angle && s.angle) {
    const [a, v, b] = s.angle.ids,
      center = pts[v],
      p = pts[a],
      q = pts[b]
    const ta = Math.atan2(p[1] - center[1], p[0] - center[0]),
      tb = Math.atan2(q[1] - center[1], q[0] - center[0])
    const delta = Math.atan2(Math.sin(tb - ta), Math.cos(tb - ta))
    const polar = (t: number, r: number): Pair => [
      center[0] + r * Math.cos(t),
      center[1] + r * Math.sin(t),
    ]
    const rad = Math.min(38, Math.hypot(p[0] - center[0], p[1] - center[1]) * 0.4)
    svg.append(
      node('path', {
        d:
          'M ' +
          polar(ta, rad) +
          ' A ' +
          rad +
          ' ' +
          rad +
          ' 0 0 ' +
          Number(delta > 0) +
          ' ' +
          polar(tb, rad),
        fill: 'none',
        stroke: 'var(--accent)',
        'stroke-width': 2,
      }),
    )
    label(polar(ta + delta / 2, rad + 13), s.angle.degrees + '°')
  }
  for (const i of layout.order) {
    const a = s.atoms[i]
    const [x, y] = pts[i],
      color = atomColor(a)
    const gradient = node('radialGradient', { id: id + i, cx: '33%', cy: '26%', r: '80%' })
    for (const [off, shade] of [
      ['0%', '#ffffff'],
      ['28%', color],
      ['100%', `color-mix(in srgb, ${color} 38%, #050910)`],
    ])
      gradient.append(node('stop', { offset: off, 'stop-color': shade, 'stop-opacity': 1 }))
    defs.append(gradient)
    const radius = layout.radii[i]
    const literal = a.shell === undefined && (opts.style === 'lewis' || skeletal)
    const g = node('g', {
      ...(onPick
        ? { role: 'button', tabindex: 0, 'aria-pressed': String(opts.selected === i) }
        : {}),
      'aria-label': atomLabel(a, i),
      'data-atom': i,
      opacity: 0.72 + 0.28 * layout.depth[i],
      ...(!literal ? { class: 'structure-ball' } : {}),
    })
    const r = literal ? Math.min(radius, 10) : radius
    g.append(
      node('circle', {
        cx: x,
        cy: y,
        r,
        fill: literal ? 'transparent' : 'url(#' + id + i + ')',
        stroke: opts.selected === i ? 'var(--accent)' : 'transparent',
        'stroke-width': 3,
      }),
    )
    if (!a.shell && opts.labels && r >= 3) {
      g.append(
        node(
          'text',
          {
            x,
            y: y + 1,
            'text-anchor': 'middle',
            'dominant-baseline': 'middle',
            'font-size': Math.min(22, r * (a.el.length > 1 ? 0.95 : 1.25)),
            'font-weight': 750,
            fill: literal ? 'var(--ink)' : 'var(--atom-ink)',
            stroke: literal ? 'var(--panel)' : 'none',
            'stroke-width': 3,
            'paint-order': 'stroke',
          },
          a.el,
        ),
      )
    }
    if (onPick) {
      g.addEventListener('click', () => onPick(i))
      g.addEventListener('keydown', (e) => {
        const k = (e as KeyboardEvent).key
        if (k === 'Enter' || k === ' ') {
          e.preventDefault()
          onPick(i)
        }
      })
    }
    svg.append(g)
    const occupied = s.bonds
      .filter((b) => b.a === i || b.b === i)
      .map((b) => {
        const p = pts[b.a === i ? b.b : b.a]
        return Math.atan2(p[1] - y, p[0] - x)
      })
    function free() {
      let best = 0,
        max = -1
      for (let j = 0; j < 36; j++) {
        const t = (j * Math.PI) / 18,
          clear = Math.min(
            Math.PI,
            ...occupied.map((v) => Math.abs(Math.atan2(Math.sin(v - t), Math.cos(v - t)))),
          )
        if (clear > max) {
          best = t
          max = clear
        }
      }
      occupied.push(best)
      return best
    }
    if (opts.lone && !skeletal)
      for (let n = 0; n < (a.pairs ?? 0); n++) {
        const t = free()
        for (const offset of [-2.8, 2.8])
          svg.append(
            node('circle', {
              cx: x + (r + 7) * Math.cos(t) - offset * Math.sin(t),
              cy: y + (r + 7) * Math.sin(t) + offset * Math.cos(t),
              r: 1.8,
              fill: 'var(--accent)',
            }),
          )
      }
    if (a.formal || (opts.polar && a.partial)) {
      const t = free()
      label(
        [x + (r + 15) * Math.cos(t), y + (r + 15) * Math.sin(t)],
        a.formal ? (a.formal > 0 ? '+' : '') + a.formal : a.partial! > 0 ? 'δ+' : 'δ−',
      )
    }
  }
  if (opts.polar && s.dipole !== null) {
    const p: Pair = [width - 64, 24]
    label(p, s.dipole.toFixed(2) + ' D')
    if (s.dipole > 0 && s.atoms.every((a) => a.partial !== null)) {
      const vector = s.atoms.reduce<Pair>(
        (sum, a, i) => [sum[0] - pts[i][0] * a.partial!, sum[1] - pts[i][1] * a.partial!],
        [0, 0],
      )
      const mag = Math.hypot(...vector)
      if (mag > 0) {
        const dx = vector[0] / mag,
          dy = vector[1] / mag,
          x = width - 64,
          y = 52
        const tip: Pair = [x + dx * 14, y + dy * 14]
        line([x - dx * 14, y - dy * 14], tip, '#ff7a90', 2)
        svg.append(
          node('polygon', {
            points: [
              tip,
              [tip[0] - dx * 7 + dy * 4, tip[1] - dy * 7 - dx * 4],
              [tip[0] - dx * 7 - dy * 4, tip[1] - dy * 7 + dx * 4],
            ]
              .map((v) => v.join(','))
              .join(' '),
            fill: '#ff7a90',
          }),
        )
      }
    }
  }
  return svg
}
