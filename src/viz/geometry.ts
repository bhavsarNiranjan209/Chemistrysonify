import { atomRadius, type Structure, type Point, type Pair } from './reference-structures.ts'

export function project([x, y, z]: Point, yaw: number, pitch: number): Point {
  const away = x * Math.sin(yaw) + z * Math.cos(yaw)
  return [
    x * Math.cos(yaw) - z * Math.sin(yaw),
    away * Math.sin(pitch) - y * Math.cos(pitch),
    away * Math.cos(pitch) + y * Math.sin(pitch),
  ]
}

export function modelRadii(s: Structure, style: string) {
  const radii = s.atoms.map((a) => atomRadius(a, style))
  if (!s.edges || s.bonds.length || style === 'sticks') return radii
  return radii.map((r, i) => {
    const [x, y, z] = s.atoms[i].xyz
    let nearest = Infinity
    for (const [j, a] of s.atoms.entries()) {
      if (j !== i) nearest = Math.min(nearest, Math.hypot(x - a.xyz[0], y - a.xyz[1], z - a.xyz[2]))
    }
    return Math.min(nearest * 0.45, Math.max(r, nearest * 0.24))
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
  const radii = modelRadii(s, 'ballstick')
  let best: Pair | null = camera ? [0.245, 0.154] : null
  const authored = s.atoms.map((a): Point => (best ? project(a.xyz, ...best) : [...a.xy, a.xyz[2]]))
  let score = s.edges ? 0 : clearance(authored, radii, 0)
  if (!s.shellRadii && score < 1.1 && s.atoms.length > 1) {
    // Uniform directions over a hemisphere. Opposite directions have identical clearance.
    for (let k = 0; k < 96; k++) {
      const yaw = k * Math.PI * (3 - Math.sqrt(5)),
        pitch = Math.asin((k + 0.5) / 96)
      const points = s.atoms.map((a) => project(a.xyz, yaw, pitch))
      const candidate = clearance(points, radii, score)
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
  const radii = modelRadii(s, 'ballstick').map((base, i) => {
    const [x, y] = points[i]
    let nearest = Infinity
    for (let j = 0; j < points.length; j++)
      if (i !== j) nearest = Math.min(nearest, Math.hypot(x - points[j][0], y - points[j][1]))
    return Math.min(nearest * 0.47, base * (0.76 + 0.24 * depth[i]))
  })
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
  const scale = Math.min(
    (width * 0.82) / Math.max(0.01, right - left),
    (height * 0.79) / Math.max(0.01, bottom - top),
  )
  const screen = (p: number[]): Pair => [
    width / 2 + (p[0] - (left + right) / 2) * scale,
    height / 2 + (p[1] - (top + bottom) / 2) * scale,
  ]
  return {
    points: points.map(screen),
    edges: edges.map((e) => e.map(screen)),
    radii: radii.map((r) => r * scale),
    depth,
    scale,
    origin: screen([0, 0]),
    order: points.map((_, i) => i).sort((a, b) => depth[a] - depth[b]),
  }
}
