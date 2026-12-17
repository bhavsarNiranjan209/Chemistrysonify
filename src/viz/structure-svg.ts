import { atomLabel, type Structure, type Appearance, type Pair } from './reference-structures'
import { elementFill, symbolInk } from './palette'
import {
  bondStrokes,
  freeDirection,
  labelSpace,
  lonePairDots,
  repeatedCell,
  symbolPriority,
  symbolSize,
} from './structure-annotations'
import { bondVisibility, reactionTween, siteMotion, type Presentation } from './cinema'
import { cellFaces } from './cell-frame'
import { diagramLayout } from './geometry'
const ns = 'http://www.w3.org/2000/svg'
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
  studio = false,
) {
  const svg = node('svg', {
    'shape-rendering': 'geometricPrecision',
    viewBox: '0 0 ' + width + ' ' + height,
    role: onPick ? 'group' : 'img',
    'aria-label': s.name + ' structure',
  }) as SVGSVGElement
  const skeletal = opts.style === 'skeletal'
  const layout = diagramLayout(s, width, height, orbit)
  const pts = layout.points,
    scale = layout.scale,
    k = Math.min(1, scale / 95)
  const pair =
    opts.style === 'atoms' &&
    s.atoms.length === 2 &&
    s.bonds[0]?.kind === 'covalent' &&
    s.atoms[0].el === s.atoms[1].el
  const pairRadius = pair ? Math.min(height * 0.205, ...layout.radii) : 0
  if (pair) {
    const left = (pts[0][0] + pts[1][0] - width) / 2
    const top = (pts[0][1] + pts[1][1] - height) / 2
    svg.setAttribute('viewBox', [left, top, width, height].join(' '))
  }
  const space = labelSpace()
  const labels = new Set<number>()
  // Reserve heteroatom and charged labels before repeated backbone sites.
  const cellKey = repeatedCell(s)
  const priority = s.atoms.map((a, i) => [i, symbolPriority(a)])
  for (const [i] of priority.sort((a, b) => b[1] - a[1])) {
    const atom = s.atoms[i]
    if (atom.shell || !(studio || opts.labels)) continue
    const radius = pairRadius || layout.radii[i]
    if (cellKey && radius < 8) continue
    const size = symbolSize(atom.el, radius, opts.labels)
    if (space(...pts[i], size * atom.el.length * 0.64, size)) labels.add(i)
  }
  let layer: SVGElement = svg
  const line = (p: Pair, q: Pair, c: string, sw: number, extra = {}) =>
    layer.append(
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
  const label = (position: Pair, t: string, quiet = false) => {
    const w = t.length * 7.2 + 10
    const p = [
      Math.max(w / 2 + 1, Math.min(width - w / 2 - 1, position[0])),
      Math.max(11, Math.min(height - 11, position[1])),
    ]
    if (!space(p[0], p[1], w, 19)) return
    layer.append(
      node('rect', {
        x: p[0] - w / 2,
        y: p[1] - 10,
        width: w,
        height: 19,
        rx: 2,
        fill: 'var(--bg)',
        stroke: quiet ? 'none' : 'var(--border)',
      }),
      node(
        'text',
        {
          x: p[0],
          y: p[1] + 4,
          'text-anchor': 'middle',
          fill: quiet ? 'var(--muted)' : 'var(--accent)',
          'font-size': 12,
          'font-weight': 600,
        },
        t,
      ),
    )
  }
  if (layout.frame.length) {
    const frame = layout.frame
    const center = frame.flat().reduce((sum, p) => sum + p[2], 0) / (2 * frame.length)
    for (const [i, face] of cellFaces(frame).entries()) {
      svg.append(
        node('polygon', {
          points: face.map(([x, y]) => x + ',' + y).join(' '),
          fill: 'var(--accent)',
          opacity: [0.055, 0.025, 0.012][i % 3],
        }),
      )
    }
    for (const [i, [a, b]] of layout.edges.entries()) {
      const front = frame[i][0][2] + frame[i][1][2] >= center * 2
      line(a, b, front ? 'var(--ink)' : 'var(--muted)', front ? 1.65 : 1.15, {
        'data-cell-edge': '',
        opacity: front ? 0.65 : 0.52,
      })
    }
  }
  const tracks = (s.shellRadii ?? []).map((r) => {
    const track = node('circle', {
      cx: layout.origin[0],
      cy: layout.origin[1],
      r: r * scale,
      fill: 'none',
      stroke: 'var(--control)',
      'stroke-width': 1,
    })
    svg.append(track)
    return track
  })
  const links = s.bonds.map((b) => {
    layer = node('g', { 'data-link': b.a + '-' + b.b })
    svg.append(layer)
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
      layer.append(
        node('polygon', {
          points: [p, point(1, 8 * k), point(1, -8 * k)].map((v) => v.join(',')).join(' '),
          fill: bond,
        }),
      )
    else if (b.stereo === 'dash') {
      for (let i = 1; i <= 8; i++) line(point(i / 9, -i * k), point(i / 9, i * k), bond, 2 * k)
    } else {
      const thin = opts.style === 'lewis' || skeletal
      const radius = Math.min(
        pairRadius || layout.radii[b.a],
        pairRadius || layout.radii[b.b],
        thin ? 9 : 32,
      )
      const strokes = bondStrokes(b)
      for (const { offset, dash } of strokes) {
        const d = offset * Math.max(4, radius)
        const sw = thin
          ? 1.7
          : Math.max(1.15, radius * (strokes.length > 1 ? 0.24 : dash ? 0.23 : 0.4))
        const step = len / (2 * dash || 1)
        const pattern = dash
          ? { 'stroke-dasharray': step + ' ' + step, 'stroke-linecap': 'butt' }
          : {}
        line(point(0, d), point(1, d), thin ? 'var(--ink)' : bond, sw, pattern)
      }
    }
    if (opts.length) label(point(0.5, 15), b.length.toFixed(2) + ' Å')
    return { layer, a: b.a, b: b.b, p, dx, dy, len }
  })
  layer = svg
  const guide = opts.angle && s.angle ? node('g', {}) : undefined
  if (guide && s.angle) {
    layer = guide
    svg.append(guide)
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
    const length = Math.hypot(p[0] - center[0], p[1] - center[1])
    const rad = Math.max(layout.radii[v] + 10, Math.min(56, length * 0.4))
    guide.append(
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
        stroke: 'var(--muted)',
        'stroke-width': 1,
        'stroke-dasharray': '3 3',
      }),
    )
    label(
      polar(ta + delta / 2, Math.max(rad + 14, Math.min(length * 0.93, rad + 26))),
      s.angle.degrees + '°',
      true,
    )
  }
  const sites: { g: SVGElement; ring: SVGElement; r: number }[] = []
  for (const i of layout.order) {
    const a = s.atoms[i]
    const [x, y] = pts[i]
    const radius = pairRadius || layout.radii[i]
    const literal = a.shell === undefined && (opts.style === 'lewis' || skeletal)
    const g = node('g', {
      ...(onPick
        ? { role: 'button', tabindex: 0, 'aria-pressed': String(opts.selected === i) }
        : {}),
      'aria-label': atomLabel(a, i),
      'data-atom': i,
    })
    const r = literal ? Math.min(radius, studio ? 16 : 10) : radius
    g.append(
      node('title', {}, atomLabel(a, i)),
      node('circle', {
        cx: x,
        cy: y,
        r,
        fill: literal ? 'var(--stage)' : a.shell ? 'var(--accent)' : elementFill(a.el),
        stroke: literal || a.shell ? 'none' : 'var(--bond)',
        'stroke-width': cellKey ? Math.min(1, r * 0.28) : 1.25,
      }),
    )
    if (s.edges?.length && !literal && r > 6) {
      g.append(
        node('path', {
          d:
            'M ' +
            (x - r * 0.78) +
            ' ' +
            y +
            ' A ' +
            r * 0.78 +
            ' ' +
            r * 0.78 +
            ' 0 0 1 ' +
            x +
            ' ' +
            (y - r * 0.78),
          stroke: '#fff',
          opacity: 0.52,
          'stroke-width': Math.min(2, r * 0.1),
          fill: 'none',
          'stroke-linecap': 'round',
        }),
      )
    }
    if (!a.shell && (studio || opts.labels)) {
      const fontSize = symbolSize(a.el, r, opts.labels)
      const halo = literal || r < fontSize * (a.el.length > 1 ? 0.86 : 0.61)
      g.append(
        node(
          'text',
          {
            x,
            y: y + fontSize * 0.35,
            'text-anchor': 'middle',
            'font-size': fontSize,
            'font-weight': 600,
            ...(labels.has(i) ? {} : { 'data-detail': '', opacity: 0 }),
            fill: halo ? 'var(--ink)' : symbolInk(a.el),
            stroke: halo ? 'var(--stage)' : 'none',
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
    const ring = node('ellipse', {
      cx: x,
      cy: y,
      fill: 'none',
      stroke: 'var(--accent)',
      'stroke-width': 1.7,
      'pointer-events': 'none',
      visibility: 'hidden',
    })
    sites[i] = { g, ring, r }
    svg.append(ring, g)
    layer = g
    const occupied = s.bonds
      .filter((b) => b.a === i || b.b === i)
      .map((b) => {
        const p = pts[b.a === i ? b.b : b.a]
        return Math.atan2(p[1] - y, p[0] - x)
      })
    if (opts.lone && !skeletal && a.pairs && (r >= 8 || s.atoms.length <= 6))
      lonePairDots(a.pairs, r, occupied, (dx, dy) => {
        g.append(
          node('ellipse', {
            cx: x + dx,
            cy: y + dy,
            rx: 1.6,
            ry: 1.6,
            fill: 'var(--muted)',
            'pointer-events': 'none',
          }),
        )
      })
    if (a.formal || (opts.polar && a.partial)) {
      const t = freeDirection(occupied)
      label(
        [x + (r + 15) * Math.cos(t), y + (r + 15) * Math.sin(t)],
        a.formal ? (a.formal > 0 ? '+' : '') + a.formal : a.partial! > 0 ? 'δ+' : 'δ−',
      )
    }
  }
  layer = svg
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
        line([x - dx * 14, y - dy * 14], tip, 'var(--lime)', 2)
        svg.append(
          node('polygon', {
            points: [
              tip,
              [tip[0] - dx * 7 + dy * 4, tip[1] - dy * 7 - dx * 4],
              [tip[0] - dx * 7 - dy * 4, tip[1] - dy * 7 + dx * 4],
            ]
              .map((v) => v.join(','))
              .join(' '),
            fill: 'var(--lime)',
          }),
        )
      }
    }
  }
  // Keep the SVG nodes (including keyboard focus) intact throughout playback.
  const display = pts.map(([x, y]): Pair => [x, y])
  const cx = svg.viewBox.baseVal.x + width / 2,
    cy = svg.viewBox.baseVal.y + height / 2
  const travel = Math.min(6, scale * 0.075)
  function present({ sound, spread, sites: count, mapping, transition }: Presentation) {
    const map = transition === undefined ? undefined : mapping
    const t = reactionTween(transition ?? 0)
    tracks.forEach((track, i) => {
      const active = sound?.levels.get(s.atoms[0].el + ':' + (i + 1))
      track.setAttribute('stroke', active ? 'var(--accent)' : 'var(--control)')
    })
    if (guide) guide.setAttribute('visibility', spread ? 'hidden' : 'visible')
    const shrink = 1 - 0.24 * spread
    for (const [i, site] of sites.entries()) {
      const { g, ring, r } = site
      const [x, y] = pts[i]
      const wave = siteMotion(s.atoms[i], i, sound)
      const endpoint = map && i < map.length ? pts[map[i]] : pts[i]
      const px = x + (endpoint[0] - x) * t + (x - cx) * spread * 0.095 + wave.x * travel
      const py = y + (endpoint[1] - y) * t + (y - cy) * spread * 0.095 + wave.y * travel
      if (map) g.setAttribute('visibility', i < map.length ? 'visible' : 'hidden')
      display[i][0] = px
      display[i][1] = py
      if (!map && (count !== Infinity || g.hasAttribute('visibility')))
        g.setAttribute('visibility', i < count ? 'visible' : 'hidden')
      g.setAttribute(
        'transform',
        'matrix(' + [shrink, 0, 0, shrink, px - x * shrink, py - y * shrink].join(' ') + ')',
      )
      const atom = s.atoms[i]
      if (
        wave.ring &&
        i < count &&
        (!atom.shell || sound?.levels.has(atom.el + ':' + atom.shell))
      ) {
        const radius =
          r * shrink +
          (atom.shell ? 1 + wave.ring * 2 : (atom.pairs && opts.lone ? 10 : 4) + wave.ring * 6)
        ring.setAttribute('visibility', 'visible')
        ring.setAttribute('cx', String(px))
        ring.setAttribute('cy', String(py))
        ring.setAttribute('rx', String(radius))
        ring.setAttribute('ry', String(radius))
      } else if (ring.getAttribute('visibility') !== 'hidden')
        ring.setAttribute('visibility', 'hidden')
    }
    // Align the whole stroke group, including multiple bonds and stereo wedges.
    for (const { layer, a, b, p, dx, dy, len } of links) {
      const [x, y] = display[a]
      const u = display[b][0] - x,
        v = display[b][1] - y
      const cos = (u * dx + v * dy) / (len * len),
        sin = (v * dx - u * dy) / (len * len)
      layer.setAttribute(
        'transform',
        'matrix(' +
          [cos, sin, -sin, cos, x - cos * p[0] + sin * p[1], y - sin * p[0] - cos * p[1]].join(
            ' ',
          ) +
          ')',
      )
      if (map) layer.setAttribute('opacity', String(bondVisibility(t, a >= map.length)))
      if (count !== Infinity || layer.hasAttribute('visibility'))
        layer.setAttribute('visibility', Math.max(a, b) < count ? 'visible' : 'hidden')
    }
  }
  return Object.assign(svg, { present })
}
