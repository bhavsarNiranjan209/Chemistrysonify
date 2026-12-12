import {
  WebGLRenderer,
  PerspectiveCamera,
  Scene,
  Group,
  Vector2,
  Vector3,
  Color,
  Object3D,
  InstancedMesh,
  MeshPhysicalMaterial,
  MeshBasicMaterial,
  SphereGeometry,
  CylinderGeometry,
  AmbientLight,
  DirectionalLight,
  Raycaster,
  BufferGeometry,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  Mesh,
  ArrowHelper,
  type Material,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  atomColor,
  bondColor,
  type Appearance,
  type Structure,
  type Point,
} from './reference-structures'
import { modelRadii, preferredAngle } from './geometry'
import { readPalette } from './palette'

const sceneUnitsPerAngstrom = 1.7
const vector = (p: Point) => new Vector3(...p).multiplyScalar(sceneUnitsPerAngstrom)

export function referenceScene(
  host: HTMLElement,
  pick: (i: number) => void,
  fallback: () => void,
  exhibit = false,
) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!gl) return
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  renderer.setClearColor(readPalette(host)('--bg'), 0)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new Scene(),
    camera = new PerspectiveCamera(34, 1, 0.01, 1500),
    controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.minTargetRadius = 0
  controls.autoRotateSpeed = exhibit ? 0.24 : 0.8
  if (exhibit) {
    controls.enablePan = false
    controls.enableZoom = false
    canvas.style.touchAction = 'pan-y pinch-zoom'
  }
  const overlay = document.createElement('canvas')
  overlay.className = 'structure-overlay'
  overlay.style.pointerEvents = 'none'
  overlay.setAttribute('aria-hidden', 'true')
  canvas.setAttribute('role', 'img')
  host.append(canvas, overlay)
  const ctx = overlay.getContext('2d')!
  let color = readPalette(host)
  const ambient = new AmbientLight(color('--white'), 0.48)
  const lights = [
    ambient,
    ...[
      [0xffffff, 2.65, -3, 4, 5],
      [0x5eead4, 0.55, -5, 2, -4],
      [0xb79cff, 0.25, 4, -4, 2],
    ].map(([tint, power, x, y, z]) => {
      const light = new DirectionalLight(tint, power)
      light.position.set(x, y, z)
      return light
    }),
  ]
  // Keep the broad key highlight visible as the user orbits a molecule or a unit cell.
  camera.add(...lights)
  scene.add(camera)
  const materialColors = new Map<Color, string>()
  let dipole: ArrowHelper | undefined
  let atomColors: Color[] = []
  function updatePalette() {
    color = readPalette(host)
    for (const [paint, token] of materialColors) paint.set(color(token))
    atomColors = record?.atoms.map((atom) => new Color(atomColor(atom))) ?? []
    invalidate()
  }
  let group = new Group()
  scene.add(group)
  const motion = matchMedia('(prefers-reduced-motion: reduce)'),
    scratch = new Object3D(),
    ray = new Raycaster()
  let record: Structure | undefined,
    options: Appearance,
    balls: InstancedMesh | undefined,
    pts: Vector3[] = [],
    center = new Vector3(),
    extent = 1,
    distance = 5
  let envelope: { point: Vector3; radius: number; longAxis?: Vector3 }[] = []
  let frame = 0,
    visible = false,
    active = true,
    disposed = false,
    lost = false,
    hover = -1,
    pulse = -1,
    pulseEnd = 0,
    previous = 0,
    width = 1,
    height = 1,
    changes = false
  let mapping: number[] | undefined,
    animationStart = 0,
    movingBonds: InstancedMesh | undefined
  let partsForAnimation: { a: number; b: number }[] = [],
    originalBonds = new Float32Array(0)
  let sizes: number[] = [],
    target: number[] = [],
    started = 0
  function clear() {
    const materials = new Set<Material>(),
      geometries = new Set<BufferGeometry>()
    group.traverse((o) => {
      if (o instanceof Mesh || o instanceof Line) {
        geometries.add(o.geometry)
        for (const m of [o.material].flat()) materials.add(m)
      }
      if (o instanceof InstancedMesh) o.dispose()
    })
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    materialColors.clear()
    dipole = undefined
    scene.remove(group)
    group = new Group()
    scene.add(group)
  }
  function invalidate() {
    if (!disposed && !lost && visible && active && !document.hidden && !frame)
      frame = requestAnimationFrame(draw)
  }
  function fit(reset = true) {
    // A manual fit can run between animation frames with idle rotation still enabled.
    controls.autoRotate = false
    if (reset) {
      controls.enableDamping = false
      controls.update()
    }
    camera.aspect = width / height
    const direction = camera.position.clone().sub(controls.target).normalize()
    if (reset || !direction.length()) {
      hover = -1
      if (record && !record.shellRadii && !record.reaction) {
        const [yaw, pitch] = preferredAngle(record, true)!
        direction.set(
          Math.sin(yaw) * Math.cos(pitch),
          Math.sin(pitch),
          Math.cos(yaw) * Math.cos(pitch),
        )
      } else if (record?.shellRadii?.length) {
        const middleTilt = 0.14 * (record.shellRadii.length - 1)
        direction.set(0.23, -Math.sin(middleTilt), Math.cos(middleTilt)).normalize()
      } else direction.set(0.25, 0.16, 1).normalize()
    }
    const zoom = reset ? 1 : camera.position.distanceTo(controls.target) / distance
    if (reset && envelope.length) {
      const min = new Vector3(Infinity, Infinity, Infinity),
        max = new Vector3(-Infinity, -Infinity, -Infinity)
      for (const { point, radius } of envelope) {
        min.min(point.clone().addScalar(-radius))
        max.max(point.clone().addScalar(radius))
      }
      controls.target.copy(min).add(max).multiplyScalar(0.5)
    }
    const right = new Vector3().crossVectors(camera.up, direction).normalize()
    const up = new Vector3().crossVectors(direction, right)
    const vertical = 0.7 * Math.tan((camera.fov * Math.PI) / 360),
      horizontal = vertical * camera.aspect
    // Fit the four perspective planes to the actual surfaces and centre their silhouette.
    // World-axis bounding boxes leave asymmetric molecules off-centre at oblique angles.
    function fitAxis(axis: Vector3, slope: number) {
      const support = (sign: number) => {
        const normal = axis.clone().multiplyScalar(sign).addScaledVector(direction, slope)
        let outer = -Infinity
        for (const { point, radius, longAxis } of envelope) {
          const reach = Math.hypot(radius * normal.length(), longAxis?.dot(normal) ?? 0)
          outer = Math.max(outer, point.dot(normal) - controls.target.dot(normal) + reach)
        }
        return outer
      }
      const positive = support(1),
        negative = support(-1)
      return {
        offset: (positive - negative) / 2,
        distance: (reset ? (positive + negative) / 2 : Math.max(positive, negative)) / slope,
      }
    }
    const x = fitAxis(right, horizontal),
      y = fitAxis(up, vertical)
    const dist = Math.max(0.1, x.distance, y.distance)
    if (reset && envelope.length)
      controls.target.addScaledVector(right, x.offset).addScaledVector(up, y.offset)
    distance = dist
    controls.minDistance = dist * 0.55
    controls.maxDistance = dist * 2.2
    camera.position
      .copy(controls.target)
      .addScaledVector(direction, dist * Math.min(2.2, Math.max(0.55, zoom)))
    camera.far = Math.max(100, dist * 10)
    camera.updateProjectionMatrix()
    controls.update()
    invalidate()
  }
  function resize() {
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    renderer.setSize(width, height, false)
    overlay.width = width
    overlay.height = height
    fit(false)
  }
  const resizer = new ResizeObserver(resize)
  resizer.observe(host)
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) invalidate()
    else {
      cancelAnimationFrame(frame)
      frame = 0
    }
  })
  observer.observe(host)
  function path(points: Vector3[], token: string, dashed = false) {
    const length = points[0].distanceTo(points.at(-1)!)
    const material = dashed
      ? new LineDashedMaterial({ color: color(token), dashSize: length / 26, gapSize: length / 34 })
      : new LineBasicMaterial({ color: color(token) })
    materialColors.set(material.color, token)
    const line = new Line(new BufferGeometry().setFromPoints(points), material)
    if (dashed) line.computeLineDistances()
    group.add(line)
    for (const point of points) envelope.push({ point, radius: 0 })
  }
  function model(s: Structure, o: Appearance) {
    const same = record?.id === s.id
    const oldSizes = same ? sizes.slice() : []
    clear()
    mapping = undefined
    movingBonds = undefined
    partsForAnimation = []
    record = s
    options = o
    hover = -1
    canvas.setAttribute('aria-label', s.name + ' ' + o.style + ' model')
    const all = s.atoms.map((a) => vector(a.xyz))
    const bounds = [...all, ...(s.edges ?? []).flat().map(vector)]
    const min = new Vector3(Infinity, Infinity, Infinity),
      max = min.clone().multiplyScalar(-1)
    bounds.forEach((v) => {
      min.min(v)
      max.max(v)
    })
    center = s.shellRadii ? new Vector3() : min.add(max).multiplyScalar(0.5)
    pts = all.map((p) => p.sub(center))
    target = modelRadii(s, o.style).map((r) => r * sceneUnitsPerAngstrom)
    envelope = pts.map((point, i) => ({ point, radius: target[i] }))
    sizes = target.map((r, i) => oldSizes[i] ?? (motion.matches ? r : r * 0.65))
    started = performance.now()
    balls = new InstancedMesh(
      new SphereGeometry(1, 36, 24),
      new MeshPhysicalMaterial({
        roughness: 0.29,
        clearcoat: 1,
        clearcoatRoughness: 0.25,
        ior: 1.65,
      }),
      pts.length,
    )
    balls.frustumCulled = false
    group.add(balls)
    extent = Math.max(
      0.65,
      (s.shellRadii?.at(-1) ?? 0) * sceneUnitsPerAngstrom,
      ...pts.map((p, i) => p.length() + target[i]),
      ...(s.edges ?? []).flat().map((p) => vector(p).sub(center).length()),
    )
    for (const [p, q] of s.edges ?? [])
      path(
        [p, q].map((v) => vector(v).sub(center)),
        '--line',
        true,
      )
    for (const [k, r] of (s.shellRadii ?? []).entries())
      path(
        Array.from({ length: 81 }, (_, j) =>
          new Vector3(
            r * Math.cos((j * Math.PI) / 40),
            r * Math.sin((j * Math.PI) / 40) * Math.cos(0.28 * k),
            r * Math.sin((j * Math.PI) / 40) * Math.sin(0.28 * k),
          )
            .multiplyScalar(sceneUnitsPerAngstrom)
            .sub(center),
        ),
        '--bond',
      )
    if (o.style !== 'spacefill') {
      const parts: { p: Vector3; q: Vector3; radius: number; atom: number }[] = []
      for (const b of s.bonds) {
        const a = pts[b.a],
          z = pts[b.b],
          dir = z.clone().sub(a).normalize(),
          side = dir
            .clone()
            .cross(Math.abs(dir.z) < 0.9 ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0))
            .normalize()
        const strokes = b.order ?? 1
        for (let j = 0; j < strokes; j++) {
          const p = a
              .clone()
              .addScaledVector(side, (j - (strokes - 1) / 2) * 0.15 * sceneUnitsPerAngstrom),
            q = z
              .clone()
              .addScaledVector(side, (j - (strokes - 1) / 2) * 0.15 * sceneUnitsPerAngstrom)
          const n = b.kind === 'ionic' ? 10 : 2
          for (let k = 0; k < n; k++) {
            if (n > 2 && k % 2) continue
            partsForAnimation.push({ a: b.a, b: b.b })
            parts.push({
              p: p.clone().lerp(q, k / n),
              q: p.clone().lerp(q, (k + 1) / n),
              atom: k < n / 2 ? b.a : b.b,
              radius: b.kind === 'ionic' ? 0.04 : o.style === 'sticks' ? 0.13 : 0.085,
            })
          }
        }
      }
      if (parts.length) {
        const sticks = new InstancedMesh(
          new CylinderGeometry(1, 1, 1, 12),
          new MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.3 }),
          parts.length,
        )
        parts.forEach(({ p, q, radius, atom }, i) => {
          sticks.setColorAt(i, new Color(bondColor(s.atoms[atom])))
          const dir = q.clone().sub(p)
          scratch.position.copy(p).lerp(q, 0.5)
          scratch.scale.set(radius, dir.length(), radius)
          scratch.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize())
          scratch.updateMatrix()
          sticks.setMatrixAt(i, scratch.matrix)
        })
        movingBonds = sticks
        originalBonds = new Float32Array(sticks.instanceMatrix.array)
        group.add(sticks)
      }
    }
    if (o.lone && !s.shellRadii && !s.reaction) {
      const geom = new SphereGeometry(1, 14, 10),
        mat = new MeshBasicMaterial({
          color: 0x5eead4,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        })
      let used = false
      for (const [i, a] of s.atoms.entries()) {
        if (!a.pairs) continue
        const links = s.bonds
          .filter((b) => b.a === i || b.b === i)
          .map((b) => pts[b.a === i ? b.b : b.a].clone().sub(pts[i]).normalize())
        const axis = links.reduce((acc, v) => acc.sub(v), new Vector3()).normalize()
        if (axis.lengthSq() < 0.01) axis.set(0, 1, 0)
        const side = axis
            .clone()
            .cross(Math.abs(axis.z) < 0.98 ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0))
            .normalize(),
          normal = axis.clone().cross(side)
        for (let j = 0; j < a.pairs; j++) {
          const t = (2 * Math.PI * j) / a.pairs
          const dir = axis.clone()
          if (a.pairs > 1)
            dir
              .addScaledVector(side, 0.78 * Math.cos(t))
              .addScaledVector(normal, 0.78 * Math.sin(t))
              .normalize()
          const mesh = new Mesh(geom, mat)
          mesh.position.copy(pts[i]).addScaledVector(dir, target[i] + 0.42)
          mesh.scale.set(0.2, 0.2, 0.37)
          mesh.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), dir)
          group.add(mesh)
          envelope.push({
            point: mesh.position,
            radius: 0.2,
            longAxis: dir.clone().multiplyScalar(Math.sqrt(0.37 ** 2 - 0.2 ** 2)),
          })
          used = true
        }
      }
      if (!used) {
        geom.dispose()
        mat.dispose()
        materialColors.delete(mat.color)
      }
    }
    if (o.angle && s.angle) {
      const [i, v, j] = s.angle.ids,
        first = pts[i].clone().sub(pts[v]).normalize(),
        last = pts[j].clone().sub(pts[v]).normalize()
      const angle = first.angleTo(last),
        ortho = last.clone().addScaledVector(first, -last.dot(first))
      if (ortho.lengthSq() < 0.000001) ortho.set(0, 1, 0).addScaledVector(first, -first.y)
      ortho.normalize()
      path(
        Array.from({ length: 32 }, (_, k) =>
          pts[v]
            .clone()
            .addScaledVector(first, 0.46 * sceneUnitsPerAngstrom * Math.cos((angle * k) / 31))
            .addScaledVector(ortho, 0.46 * sceneUnitsPerAngstrom * Math.sin((angle * k) / 31)),
        ),
        '--accent',
      )
    }
    if (o.polar && s.dipole && s.atoms.every((a) => a.partial !== null)) {
      const d = pts.reduce(
        (sum, p, i) => sum.addScaledVector(p, -s.atoms[i].partial!),
        new Vector3(),
      )
      if (d.lengthSq()) {
        dipole = new ArrowHelper(d.normalize(), new Vector3(), extent * 0.93, 0xff7a90)
        group.add(dipole)
      }
    }
    updatePalette()
    if (!same) fit()
    else fit(false)
    invalidate()
  }
  function draw(now: number, capture = false) {
    if (!capture) frame = 0
    if ((!capture && (!visible || !active || document.hidden)) || !balls || !record || lost) return
    const dt = Math.min(0.05, (now - previous) / 1000)
    previous = now
    controls.enableDamping = !motion.matches
    controls.autoRotate = options.rotate && !motion.matches
    changes = controls.update(dt)
    const ease = motion.matches ? 1 : Math.min(1, (now - started) / 230)
    const paint = new Color()
    const progress = mapping ? Math.min(1, (now - animationStart) / 2200) : 0
    const t = progress * progress * (3 - 2 * progress)
    if (mapping && movingBonds) {
      partsForAnimation.forEach((part, i) => {
        const product = part.a >= mapping!.length
        const mask = product ? Math.max(0, (t - 0.82) / 0.18) : Math.max(0, 1 - t / 0.18)
        const matrices = movingBonds!.instanceMatrix.array
        // Keep each endpoint fixed and shrink its bonds before the atoms travel.
        for (let j = 0; j < 12; j++) matrices[i * 16 + j] = originalBonds[i * 16 + j] * mask
      })
      movingBonds.visible = t < 0.18 || t > 0.82
      // Collapse the opposite endpoint's cylinders while its atoms are travelling.
      movingBonds.count = partsForAnimation.length
      movingBonds.instanceMatrix.needsUpdate = true
    }
    const highlightColor = new Color(color('--white'))
    record.atoms.forEach((_, i) => {
      sizes[i] += (target[i] - sizes[i]) * ease
      const highlight = i === hover || i === options.selected || (i === pulse && now < pulseEnd)
      scratch.position.copy(pts[i])
      if (mapping && i < mapping.length) scratch.position.lerp(pts[mapping[i]], t)
      scratch.quaternion.identity()
      scratch.scale.setScalar(
        (mapping && i >= mapping.length ? 0 : sizes[i]) * (highlight ? 1.15 : 1),
      )
      scratch.updateMatrix()
      balls!.setMatrixAt(i, scratch.matrix)
      paint.copy(atomColors[i])
      if (highlight) paint.lerp(highlightColor, 0.43)
      balls!.setColorAt(i, paint)
    })
    balls.instanceMatrix.needsUpdate = true
    if (balls.instanceColor) balls.instanceColor.needsUpdate = true
    group.scale.setScalar(
      options.vibrate && !motion.matches ? 1 + 0.014 * Math.sin(now * 0.008) : 1,
    )
    renderer.render(scene, camera)
    ctx.clearRect(0, 0, width, height)
    function textAt(p: Vector3, str: string, dy: number, pill = false, size = 12) {
      const v = p.clone().multiplyScalar(group.scale.x).project(camera),
        x = ((v.x + 1) * width) / 2,
        y = ((1 - v.y) * height) / 2 + dy
      ctx.font = 'bold ' + size + 'px system-ui'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      if (pill) {
        const w = ctx.measureText(str).width + 10
        ctx.fillStyle = color('--surface')
        ctx.beginPath()
        ctx.roundRect(x - w / 2, y - 8, w, 16, 8)
        ctx.fill()
        ctx.strokeStyle = color('--accent')
        ctx.stroke()
      }
      ctx.fillStyle = color(pill ? '--accent' : '--atom-ink')
      ctx.fillText(str, x, y)
    }
    // Keep symbols on the visible face of a sphere. Occluded or subpixel sites stay inspectable.
    const projected = pts
      .slice(0, mapping?.length ?? pts.length)
      .map((position, i) => {
        const p = mapping ? position.clone().lerp(pts[mapping[i]], t) : position
        const v = p.clone().multiplyScalar(group.scale.x).applyMatrix4(camera.matrixWorldInverse)
        const pixels = height / (-2 * v.z * Math.tan((camera.fov * Math.PI) / 360))
        return { p, i, x: v.x * pixels, y: v.y * pixels, z: v.z, r: sizes[i] * pixels }
      })
      .sort((a, b) => b.z - a.z)
    const visibleFaces: typeof projected = []
    for (const face of projected) {
      const { p, i, x, y, r } = face,
        a = record.atoms[i]
      if (r < 3 || visibleFaces.some((near) => Math.hypot(near.x - x, near.y - y) < near.r))
        continue
      visibleFaces.push(face)
      const font = Math.min(22, r * (a.el.length > 1 ? 0.94 : 1.2))
      if (options.labels && !a.shell) textAt(p, a.el, 0, false, font)
      if (r >= 8 && (a.formal || (options.polar && a.partial)))
        textAt(
          p,
          a.formal ? (a.formal > 0 ? '+' : '') + a.formal : a.partial! > 0 ? 'δ+' : 'δ−',
          -r - 6,
          true,
        )
    }
    if (options.angle && record.angle)
      textAt(pts[record.angle.ids[1]], record.angle.degrees + '°', 24, true)
    if (options.length)
      for (const b of record.bonds)
        textAt(pts[b.a].clone().lerp(pts[b.b], 0.5), b.length.toFixed(2) + ' Å', -9, true)
    if (mapping && progress < 1) invalidate()
    if (
      changes ||
      ease < 1 ||
      (options.rotate && !motion.matches) ||
      (options.vibrate && !motion.matches) ||
      now < pulseEnd
    )
      invalidate()
  }
  function hit(e: PointerEvent) {
    if (!balls) return -1
    const b = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new Vector2(
        (2 * (e.clientX - b.left)) / b.width - 1,
        1 - (2 * (e.clientY - b.top)) / b.height,
      ),
      camera,
    )
    return ray.intersectObject(balls)[0]?.instanceId ?? -1
  }
  let down = [0, 0]
  let lastTap: { x: number; y: number; time: number } | undefined
  canvas.onpointerdown = (e) => {
    down = [e.clientX, e.clientY]
    if (e.pointerType === 'touch') hover = -1
  }
  canvas.onpointermove = (e) => {
    if (!e.buttons && e.pointerType !== 'touch') {
      hover = hit(e)
      invalidate()
    }
  }
  canvas.onpointerleave = () => {
    hover = -1
    invalidate()
  }
  canvas.onpointercancel = () => {
    lastTap = undefined
  }
  canvas.onpointerup = (e) => {
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) >= 5) {
      lastTap = undefined
      return
    }
    const i = hit(e)
    if (i >= 0) pick(i)
    if (e.pointerType !== 'touch') return
    if (
      lastTap &&
      e.timeStamp - lastTap.time < 500 &&
      Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 24
    ) {
      fit()
      lastTap = undefined
    } else lastTap = { x: e.clientX, y: e.clientY, time: e.timeStamp }
  }
  canvas.ondblclick = () => fit()
  const key = (e: KeyboardEvent) => {
    if (e.target !== host && e.target !== canvas) return
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '0', '+', '=', '-'].includes(e.key))
      return
    e.preventDefault()
    if (e.key === '0') {
      fit()
      return
    }
    const dir = camera.position.clone().sub(controls.target)
    if (e.key.startsWith('Arrow'))
      dir.applyAxisAngle(
        new Vector3(
          ...((e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? [0, 1, 0] : [1, 0, 0]) as Point),
        ),
        (['ArrowLeft', 'ArrowDown'].includes(e.key) ? 1 : -1) * 0.16,
      )
    else
      dir.setLength(
        Math.max(
          distance * 0.55,
          Math.min(distance * 2.2, dir.length() * (e.key === '-' ? 1.12 : 0.89)),
        ),
      )
    camera.position.copy(controls.target).add(dir)
    controls.update()
    invalidate()
  }
  const hidden = () => invalidate()
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    if (!disposed) {
      lost = true
      fallback()
    }
  })
  host.addEventListener('keydown', key)
  controls.addEventListener('change', invalidate)
  motion.addEventListener('change', invalidate)
  document.addEventListener('visibilitychange', hidden)
  const theme = new MutationObserver(updatePalette)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  resize()
  return {
    model,
    snapshot() {
      // A WebGL drawing buffer can be cleared after presentation. Copy this frame immediately.
      draw(performance.now(), true)
      const image = document.createElement('canvas')
      image.width = canvas.width
      image.height = canvas.height
      const ctx = image.getContext('2d')!
      ctx.drawImage(canvas, 0, 0)
      ctx.drawImage(overlay, 0, 0, image.width, image.height)
      return image
    },
    rearrange: (map: number[]) => {
      mapping = map
      animationStart = performance.now() - (motion.matches ? 2200 : 0)
      invalidate()
    },
    reset: () => {
      if (mapping && record) model(record, options)
      fit()
    },
    pulse: (i: number) => {
      pulse = i
      pulseEnd = performance.now() + 260
      invalidate()
    },
    select: (i: number) => {
      options.selected = i
      invalidate()
    },
    rotate: (v: boolean) => {
      options.rotate = v
      invalidate()
    },
    visible: (v: boolean) => {
      active = v
      invalidate()
    },
    orient: (yaw: number, pitch: number) => {
      camera.position
        .setFromSphericalCoords(distance, Math.PI / 2 - pitch, yaw)
        .add(controls.target)
      controls.update()
      invalidate()
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      theme.disconnect()
      resizer.disconnect()
      observer.disconnect()
      controls.dispose()
      host.removeEventListener('keydown', key)
      motion.removeEventListener('change', invalidate)
      document.removeEventListener('visibilitychange', hidden)
      clear()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
      overlay.remove()
    },
  }
}
