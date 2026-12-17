import { atomRadius, type Structure, type Point, type Pair } from './reference-structures.ts'

export function project([x, y, z]: Point, yaw: number, pitch: number): Point {
  const away = x * Math.sin(yaw) + z * Math.cos(yaw)
  return [
    x * Math.cos(yaw) - z * Math.sin(yaw),
    away * Math.sin(pitch) - y * Math.cos(pitch),
    away * Math.cos(pitch) + y * Math.sin(pitch),
  ]
}

// Cell boundaries are guides, not bonds. Size their sites in projection so
// a long lattice constant cannot turn a rear site into a foreground disk.
export function modelRadii(s: Structure, style: string) {
  if (s.displayRadii) return s.displayRadii
  const radii = s.atoms.map((a) => atomRadius(a, style))
  if (style !== 'ballstick' || s.reaction || s.shellRadii) return radii
  const angle = preferredAngle(s, true)!
  const points = s.atoms.map((a) => project(a.xyz, ...angle))
  return displayRadii(s, points)
}

function displayRadii(s: Structure, points: Point[]) {
  const cell = Boolean(s.edges?.length)
  const depths = points.map((p) => p[2])
  const back = Math.min(...depths)
  const span = Math.max(...depths) - back
  const separation = points.map(([x, y], i) => {
    let distance = Infinity
    for (let j = 0; j < points.length; j++) {
      if (i !== j) distance = Math.min(distance, Math.hypot(x - points[j][0], y - points[j][1]))
    }
    return distance
  })
  const typical = separation.toSorted((a, b) => a - b)[Math.floor(points.length / 2)]
  return s.atoms.map((a, i) => {
    const size = atomRadius(a, 'ballstick')
    const depth = span ? (depths[i] - back) / span : 1
    if (cell && Number.isFinite(typical)) {
      const fraction = Math.min(1, size / 0.24)
      const dense = points.length > 32
      const room = Math.min(
        separation[i] * (dense ? 0.4 : 0.295),
        typical * (dense ? 0.48 : 0.29) * fraction,
      )
      return room * (0.76 + 0.24 * depth)
    }
    const factor = s.shellRadii ? 1 : s.atoms.length > 15 ? (a.el === 'H' ? 0.85 : 1.32) : 1.15
    return Math.min(separation[i] * 0.42, size * factor)
  })
}

function clearance(points: Point[], radii: number[], threshold: number) {
  let score = Infinity
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i]
    for (let j = 0; j < i; j++) {
      const dx = x - points[j][0],
        dy = y - points[j][1]
      const diameter = radii[i] + radii[j]
      score = Math.min(score, (dx * dx + dy * dy) / (diameter * diameter))
      if (score <= threshold) return score
    }
  }
  return score
}
const angles = new WeakMap<Structure, Pair | null>()
const cameraAngles = new WeakMap<Structure, Pair | null>()
export function preferredAngle(s: Structure, camera = false): Pair | null {
  const cache = camera ? cameraAngles : angles
  if (cache.has(s)) return cache.get(s)!
  if (s.shellRadii || s.reaction) return camera ? [0, 0] : null
  if (camera && s.atoms.length === 2 && !s.edges?.length) {
    const [p, q] = s.atoms.map((a) => a.xyz)
    return [Math.atan2(p[2] - q[2], q[0] - p[0]), 0]
  }
  const radii = s.atoms.map((a) => atomRadius(a, 'ballstick'))
  let best: Pair | null = camera ? [0.245, 0.154] : null
  const authored = s.atoms.map((a): Point => (best ? project(a.xyz, ...best) : [...a.xy, a.xyz[2]]))
  // Face the plane of a measured three-site angle directly on reset.
  if (camera && s.angle && s.atoms.length === 3) {
    const [a, v, b] = s.angle.ids.map((i) => s.atoms[i].xyz)
    const u = a.map((value, i) => value - v[i])
    const w = b.map((value, i) => value - v[i])
    const x = u[1] * w[2] - u[2] * w[1],
      y = u[2] * w[0] - u[0] * w[2],
      z = u[0] * w[1] - u[1] * w[0]
    if (Math.hypot(x, y, z) > 0.0001) {
      best = [Math.atan2(x, z), Math.atan2(y, Math.hypot(x, z))]
      cache.set(s, best)
      return best
    }
  }
  const cell = Boolean(s.edges?.length)
  const optimize = cell || s.id.startsWith('special-') || (camera && s.atoms.length > 3)
  let score = optimize ? 0 : clearance(authored, radii, 0)
  if (!s.reaction && score < 1.1 && s.atoms.length > 1) {
    // Uniform directions over a hemisphere. Opposite directions have identical clearance.
    for (let k = 0; k < 96; k++) {
      const yaw = k * Math.PI * (3 - Math.sqrt(5)),
        pitch = Math.asin((k + 0.5) / 96)
      const points = s.atoms.map((a) => project(a.xyz, yaw, pitch))
      let candidate = clearance(points, radii, score)
      if (candidate <= score) continue
      // Prefer views where a projected segment does not run through an
      // unrelated site. Keep all coordinates and atom indices unchanged.
      const segments = cell
        ? s.edges!.map((edge) => edge.map((p) => project(p, yaw, pitch)))
        : s.bonds.map((b) => [points[b.a], points[b.b]])
      let crossings = 0
      for (const [a, b] of segments) {
        const dx = b[0] - a[0],
          dy = b[1] - a[1]
        for (const [i, p] of points.entries()) {
          const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)
          if (!(t > 0.01 && t < 0.99)) continue
          if (Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) < radii[i] * 1.3) crossings++
        }
      }
      if (cell && points.length <= 32) {
        // Favour a legible three-axis frame over a nearly edge-on face.
        const foreshortening = Math.min(
          ...segments.map(([a, b]) => {
            const dx = a[0] - b[0],
              dy = a[1] - b[1]
            return Math.hypot(dx, dy) / Math.hypot(dx, dy, a[2] - b[2])
          }),
        )
        candidate *= Math.min(1, foreshortening / 0.62)
      }
      candidate /= 1 + crossings * (cell ? 0.18 : 0.45)
      if (candidate > score) {
        score = candidate
        best = [yaw, pitch]
      }
    }
  }
  cache.set(s, best)
  return best
}

export function diagramLayout(s: Structure, width: number, height: number, orbit?: Pair) {
  const angle = orbit ?? preferredAngle(s)
  const points = s.atoms.map((a): Point => (angle ? project(a.xyz, ...angle) : [...a.xy, a.xyz[2]]))
  const edges = (s.edges ?? []).map((edge) =>
    edge.map((p) => project(p, ...(angle ?? ([0, 0] as Pair)))),
  )
  const depths = points.map((p) => p[2])
  const back = Math.min(...depths),
    front = Math.max(...depths)
  const depth = depths.map((z) => (front > back ? (z - back) / (front - back) : 1))
  const radii = s.displayRadii ?? displayRadii(s, points)
  const bounds = points.flatMap(([x, y], i) => [
    [x - radii[i], y - radii[i]],
    [x + radii[i], y + radii[i]],
  ])
  for (const edge of edges) bounds.push(...edge)
  const shell = s.shellRadii?.at(-1)
  if (shell) bounds.push([-shell, -shell], [shell, shell])
  const xs = bounds.map((p) => p[0]),
    ys = bounds.map((p) => p[1])
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys)
  const compact = s.shellRadii || s.edges?.length || points.length > 15
  const scale = Math.min(
    (width * (compact ? 0.85 : 0.82)) / Math.max(0.01, right - left),
    (height * (compact ? 0.85 : 0.79)) / Math.max(0.01, bottom - top),
  )
  const screen = (p: number[]): Pair => [
    width / 2 + (p[0] - (left + right) / 2) * scale,
    height / 2 + (p[1] - (top + bottom) / 2) * scale,
  ]
  return {
    points: points.map(screen),
    edges: edges.map((e) => e.map(screen)),
    frame: edges.map(([a, b]) => [a, b].map((p) => [...screen(p), p[2]] as Point)),
    radii: radii.map((r) => r * scale),
    depth,
    scale,
    origin: screen([0, 0]),
    order: points.map((_, i) => i).sort((a, b) => depth[a] - depth[b]),
  }
}
