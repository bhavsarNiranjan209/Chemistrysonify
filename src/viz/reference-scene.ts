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
  MeshBasicMaterial,
  ShaderMaterial,
  SphereGeometry,
  CylinderGeometry,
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
import { atomLabel, type Appearance, type Structure, type Point } from './reference-structures'
import { siteMotion, type Presentation } from './cinema'
import { lonePairDots } from './structure-annotations'
import { modelRadii, preferredAngle } from './geometry'
import { elementFill, readPalette, symbolInk } from './palette'

const sceneUnitsPerAngstrom = 1.7
const vector = (p: Point) => new Vector3(...p).multiplyScalar(sceneUnitsPerAngstrom)

// A single solid fill and a screen-width contour on the existing instanced spheres.
// The normal changes with the camera, so the edge follows the visible silhouette
// even where two space-filling atoms overlap. No lighting or extra picking surfaces.
function flatAtoms(shells: boolean, pixelRatio: number) {
  return new ShaderMaterial({
    uniforms: {
      edge: { value: new Color() },
      accent: { value: new Color() },
      hover: { value: -1 },
      selected: { value: -1 },
      pulse: { value: -1 },
      shells: { value: shells },
      pixelRatio: { value: pixelRatio },
    },
    vertexShader: `
      uniform int hover, selected, pulse;
      uniform bool shells;
      uniform vec3 edge, accent;
      varying vec3 fill, outline, surfaceNormal, toEye;
      varying float weight;
      void main() {
        vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        bool activeSite = gl_InstanceID == pulse;
        bool marked = activeSite || gl_InstanceID == hover || gl_InstanceID == selected;
        bool electron = shells && gl_InstanceID > 0;
        fill = instanceColor;
        outline = marked ? accent : edge;
        weight = activeSite ? 4.0 : marked ? 2.5 : electron ? 0.0 : 1.25;
        gl_Position = projectionMatrix * p;
        toEye = -p.xyz;
        surfaceNormal = normalMatrix * normal;
      }`,
    fragmentShader: `
      uniform float pixelRatio;
      varying vec3 fill, outline, surfaceNormal, toEye;
      varying float weight;
      void main() {
        float facing = dot(normalize(surfaceNormal), normalize(toEye));
        float d = facing * facing;
        float pixel = max(0.000001, length(vec2(dFdx(d), dFdy(d))));
        float border = min(weight * pixelRatio * pixel, 0.38);
        // Antialias just the single pixel crossing the inner edge of the contour.
        float coverage = weight == 0.0 ? 0.0 : clamp((border - d) / pixel + 0.5, 0.0, 1.0);
        gl_FragColor = vec4(mix(fill, outline, coverage), 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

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
  renderer.setPixelRatio(Math.min(Math.max(1.5, devicePixelRatio), 2))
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
  const view = camera.clone()
  const materialColors = new Map<Color, string>()
  let dipole: ArrowHelper | undefined
  function updatePalette() {
    color = readPalette(host)
    for (const [paint, token] of materialColors) paint.set(color(token))
    // Instance colours are constant between model and theme changes.
    if (record && balls) {
      const mesh = balls
      const paint = new Color()
      record.atoms.forEach((atom, i) => {
        mesh.setColorAt(i, paint.set(atom.shell ? color('--accent') : elementFill(atom.el)))
      })
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    dipole?.setColor(new Color(color('--lime')))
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
  const studio = Boolean(host.closest('#studio-visuals'))
  let presentation: Presentation = { spread: 0, sites: Infinity, camera: false }
  let shown: Vector3[] = []
  const axisY = new Vector3(0, 1, 0),
    from = new Vector3(),
    to = new Vector3(),
    axis = new Vector3()
  let envelope: { point: Vector3; radius: number }[] = []
  let angleMark: Vector3 | undefined, angleGuide: Line | undefined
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
  let manualMap: number[] | undefined,
    animationStart = 0,
    movingBonds: InstancedMesh | undefined
  let partsForAnimation: {
    a: number
    b: number
    start: number
    end: number
    offset: Vector3
    radius: number
  }[] = []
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
    // Fit against reference sites even when reset or resized mid-note.
    // frameModel separately protects displaced sites against clipping.
    for (let i = 0; i < pts.length; i++) shown[i].copy(pts[i])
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
    const vertical = 0.8 * Math.tan((camera.fov * Math.PI) / 360),
      horizontal = vertical * camera.aspect
    // Fit the four perspective planes to the actual surfaces and centre their silhouette.
    // World-axis bounding boxes leave asymmetric molecules off-centre at oblique angles.
    function fitAxis(axis: Vector3, slope: number) {
      const support = (sign: number) => {
        const normal = axis.clone().multiplyScalar(sign).addScaledVector(direction, slope)
        let outer = -Infinity
        for (const { point, radius } of envelope) {
          const reach = radius * normal.length()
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
  // Keep the orbit target, pan and requested zoom intact. Pull the drawing
  // camera back only when a surface would cross a padded perspective plane.
  const vertex = new Vector3()
  function frameModel() {
    view.copy(camera, false)
    const sound = presentation.sound
    if (presentation.camera && sound && !motion.matches) {
      const sweep = Math.sin(sound.time * 0.68) * 0.14
      view.position
        .sub(controls.target)
        .applyAxisAngle(axisY, sweep)
        .multiplyScalar(1 - 0.028 * sound.peak)
        .add(controls.target)
      view.lookAt(controls.target)
    }
    view.updateMatrixWorld()
    const padding = Math.min(16, width / 10, height / 10)
    const focalLength = height / (2 * Math.tan((view.fov * Math.PI) / 360))
    const x = focalLength / (width / 2 - padding),
      y = focalLength / (height / 2 - padding)
    const rx = Math.hypot(1, x),
      ry = Math.hypot(1, y)
    let back = 0
    for (const { point, radius } of envelope) {
      vertex.copy(point).multiplyScalar(group.scale.x).applyMatrix4(view.matrixWorldInverse)
      const r = radius * group.scale.x
      back = Math.max(
        back,
        vertex.z + Math.abs(vertex.x) * x + r * rx,
        vertex.z + Math.abs(vertex.y) * y + r * ry,
      )
    }
    if (back > 0) {
      view.translateZ(back)
      view.far += back
      view.updateProjectionMatrix()
      view.updateMatrixWorld()
    }
  }
  function resize() {
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    renderer.setSize(width, height, false)
    const ratio = renderer.getPixelRatio()
    overlay.width = Math.round(width * ratio)
    overlay.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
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
  const tracks: Color[] = []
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
    return line
  }
  function model(s: Structure, o: Appearance) {
    const same = record?.id === s.id
    const oldSizes = same ? sizes.slice() : []
    clear()
    manualMap = undefined
    movingBonds = undefined
    partsForAnimation = []
    record = s
    options = o
    hover = -1
    canvas.title = ''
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
    shown = pts.map((p) => p.clone())
    envelope = shown.map((point, i) => ({ point, radius: target[i] }))
    sizes = target.map((r, i) => oldSizes[i] ?? (motion.matches ? r : r * 0.65))
    started = performance.now()
    const material = flatAtoms(!!s.shellRadii, renderer.getPixelRatio())
    materialColors.set(material.uniforms.edge.value, '--bond')
    materialColors.set(material.uniforms.accent.value, '--accent')
    balls = new InstancedMesh(new SphereGeometry(1, 48, 32), material, pts.length)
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
    tracks.length = 0
    for (const [k, r] of (s.shellRadii ?? []).entries())
      tracks.push(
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
        ).material.color,
      )
    if (o.style !== 'spacefill') {
      const parts: { p: Vector3; q: Vector3; radius: number }[] = []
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
          const radius =
            b.kind === 'ionic' ? 0.04 : o.style === 'sticks' ? 0.13 : studio ? 0.058 : 0.085
          const n = b.kind === 'ionic' ? 10 : 2
          for (let k = 0; k < n; k++) {
            if (n > 2 && k % 2) continue
            partsForAnimation.push({
              a: b.a,
              b: b.b,
              start: k / n,
              end: (k + 1) / n,
              offset: p.clone().sub(a),
              radius,
            })
            parts.push({
              p: p.clone().lerp(q, k / n),
              q: p.clone().lerp(q, (k + 1) / n),
              radius,
            })
          }
        }
      }
      if (parts.length) {
        const bondMaterial = new MeshBasicMaterial()
        materialColors.set(bondMaterial.color, '--bond')
        const sticks = new InstancedMesh(
          new CylinderGeometry(1, 1, 1, 12),
          bondMaterial,
          parts.length,
        )
        parts.forEach(({ p, q, radius }, i) => {
          const dir = q.clone().sub(p)
          scratch.position.copy(p).lerp(q, 0.5)
          scratch.scale.set(radius, dir.length(), radius)
          scratch.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize())
          scratch.updateMatrix()
          sticks.setMatrixAt(i, scratch.matrix)
        })
        sticks.frustumCulled = false
        movingBonds = sticks
        group.add(sticks)
      }
    }
    angleGuide = undefined
    angleMark = undefined
    if (o.angle && s.angle) {
      const [i, v, j] = s.angle.ids,
        first = pts[i].clone().sub(pts[v]).normalize(),
        last = pts[j].clone().sub(pts[v]).normalize()
      const angle = first.angleTo(last),
        ortho = last.clone().addScaledVector(first, -last.dot(first))
      if (ortho.lengthSq() < 0.000001) ortho.set(0, 1, 0).addScaledVector(first, -first.y)
      ortho.normalize()
      const arc = Array.from({ length: 33 }, (_, k) =>
        pts[v]
          .clone()
          .addScaledVector(first, 0.46 * sceneUnitsPerAngstrom * Math.cos((angle * k) / 32))
          .addScaledVector(ortho, 0.46 * sceneUnitsPerAngstrom * Math.sin((angle * k) / 32)),
      )
      angleMark = arc[16]
      angleGuide = path(arc, '--muted', true)
    }
    if (o.polar && s.dipole && s.atoms.every((a) => a.partial !== null)) {
      const d = pts.reduce(
        (sum, p, i) => sum.addScaledVector(p, -s.atoms[i].partial!),
        new Vector3(),
      )
      if (d.lengthSq()) {
        dipole = new ArrowHelper(d.normalize(), new Vector3(), extent * 0.93)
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
    const sound = motion.matches ? undefined : presentation.sound
    const mapping = manualMap ?? (sound?.progress !== undefined ? presentation.mapping : undefined)
    const progress = manualMap
      ? motion.matches
        ? 1
        : Math.min(1, (now - animationStart) / 2200)
      : (sound?.progress ?? 0)
    const t = progress * progress * (3 - 2 * progress)
    const limit = Math.min(presentation.sites, pts.length)
    const nucleus = record.atoms[0]
    tracks.forEach((paint, i) => {
      const active = sound?.levels.get(nucleus.el + ':' + (i + 1))
      paint.set(color(active ? '--accent' : '--bond'))
    })
    const waves = record.atoms.map((a, i) => siteMotion(a, i, sound))
    shown.forEach((p, i) => {
      const wave = waves[i]
      p.copy(pts[i]).multiplyScalar(1 + presentation.spread * 0.65)
      const travel = Math.min(target[i] * 0.3, 0.11)
      p.x += wave.x * travel
      p.y += wave.y * travel
      p.z += wave.z * travel
    })
    if (movingBonds && (mapping || studio)) {
      // Reconnect each existing stroke (including ionic gaps) to its displaced sites.
      partsForAnimation.forEach(({ a, b, start, end, offset, radius }, i) => {
        from.copy(shown[a]).lerp(shown[b], start).add(offset)
        to.copy(shown[a]).lerp(shown[b], end).add(offset)
        axis.subVectors(to, from)
        scratch.position.copy(from).lerp(to, 0.5)
        scratch.quaternion.setFromUnitVectors(axisY, axis.normalize())
        scratch.scale.set(radius, from.distanceTo(to), radius)
        if (mapping) {
          const product = a >= mapping.length
          // Fade the old bonds out before the sites separate. Introduce only
          // known product bonds as the corresponding sites arrive.
          scratch.scale.multiplyScalar(
            product ? Math.max(0, (t - 0.82) / 0.18) : Math.max(0, 1 - t / 0.18),
          )
        }
        if (a >= limit || b >= limit) scratch.scale.setScalar(0)
        scratch.updateMatrix()
        movingBonds!.setMatrixAt(i, scratch.matrix)
      })
      movingBonds.instanceMatrix.needsUpdate = true
    }
    if (balls.material instanceof ShaderMaterial) {
      balls.material.uniforms.selected.value = options.selected
      balls.material.uniforms.hover.value = hover
      balls.material.uniforms.pulse.value = now < pulseEnd ? pulse : -1
    }
    record.atoms.forEach((_, i) => {
      sizes[i] += (target[i] - sizes[i]) * ease
      scratch.position.copy(shown[i])
      if (mapping && i < mapping.length) scratch.position.lerp(shown[mapping[i]], t)
      scratch.quaternion.identity()
      scratch.scale.setScalar(mapping && i >= mapping.length ? 0 : sizes[i])
      scratch.updateMatrix()
      balls!.setMatrixAt(i, scratch.matrix)
    })
    balls.count = limit
    balls.boundingSphere = null
    balls.instanceMatrix.needsUpdate = true
    group.scale.setScalar(
      !studio && options.vibrate && !motion.matches ? 1 + 0.014 * Math.sin(now * 0.008) : 1,
    )
    frameModel()
    if (angleGuide) angleGuide.visible = !presentation.spread
    renderer.render(scene, view)
    ctx.clearRect(0, 0, width, height)
    function textAt(
      p: Vector3,
      str: string,
      dy: number,
      kind: 'tag' | 'symbol' | 'outside' | 'angle' = 'tag',
      size = 12,
      dx = 0,
    ) {
      const v = p.clone().multiplyScalar(group.scale.x).project(view)
      ctx.font = '600 ' + size + 'px ' + color('--mono')
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      const metrics = ctx.measureText(str),
        w = metrics.width + 10
      const x = Math.min(width - w / 2 - 1, Math.max(w / 2 + 1, ((v.x + 1) * width) / 2 + dx))
      const y = Math.min(height - 11, Math.max(11, ((1 - v.y) * height) / 2 + dy))
      if (kind === 'tag' || kind === 'angle') {
        ctx.fillStyle = color('--bg')
        ctx.beginPath()
        ctx.roundRect(x - w / 2, y - 10, w, 20, 2)
        ctx.fill()
        if (kind === 'tag') {
          ctx.strokeStyle = color('--border')
          ctx.stroke()
        }
      }
      ctx.fillStyle =
        kind === 'angle'
          ? color('--muted')
          : kind === 'tag'
            ? color('--accent')
            : kind === 'outside'
              ? color('--ink')
              : symbolInk(str)
      const baseline = y + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2
      // Keep ink legible when a foreshortened stick crosses the letter.
      if (kind === 'symbol' || kind === 'outside') {
        ctx.save()
        ctx.strokeStyle = kind === 'symbol' ? elementFill(str) : color('--bg')
        ctx.lineJoin = 'round'
        ctx.lineWidth = 2
        ctx.strokeText(str, x, baseline)
        ctx.restore()
      }
      ctx.fillText(str, x, baseline)
    }
    // Keep symbols on visible faces. Small reaction sites can use adjacent text
    // pointing away from their bonds, without enlarging or moving the atoms.
    const projected = shown.slice(0, mapping?.length ?? limit).map((position, i) => {
      const p = mapping ? position.clone().lerp(shown[mapping[i]], t) : position
      const v = p.clone().multiplyScalar(group.scale.x).applyMatrix4(view.matrixWorldInverse)
      const pixels = height / (-2 * v.z * Math.tan((camera.fov * Math.PI) / 360))
      return {
        p,
        i,
        x: v.x * pixels,
        y: v.y * pixels,
        z: v.z,
        r: sizes[i] * group.scale.x * pixels,
      }
    })
    const visibleFaces: typeof projected = []
    for (const face of projected.toSorted((a, b) => b.z - a.z)) {
      const { p, i, x, y, r } = face,
        a = record.atoms[i]
      // Space-filling surfaces intersect. Shift the symbol towards the exposed
      // part of the disk before testing whether a nearer atom hides its anchor.
      const label = new Vector2(x, y)
      if (options.style === 'spacefill' && options.labels) {
        const offset = new Vector2()
        for (const other of projected) {
          if (i === other.i) continue
          const dx = x - other.x,
            dy = y - other.y
          const overlap = r + other.r - Math.hypot(dx, dy)
          if (overlap > 0) offset.add(new Vector2(dx, dy).setLength(overlap / 2))
        }
        label.add(offset.clampLength(0, 0.45 * r))
      }
      const outside = r < (record.reaction ? 12 : 7) && projected.length <= 32 && !record.shellRadii
      if (
        (!outside && r < 3) ||
        visibleFaces.some((near) => Math.hypot(near.x - label.x, near.y - label.y) < near.r)
      )
        continue
      visibleFaces.push(face)
      const spotlight = waves[i].ring
      if (spotlight && (!a.shell || sound?.levels.has(a.el + ':' + a.shell))) {
        ctx.beginPath()
        ctx.lineWidth = 1.7
        ctx.strokeStyle = color('--accent')
        ctx.arc(
          width / 2 + x,
          height / 2 - y,
          r + (a.shell ? 1 + spotlight * 2 : (a.pairs && options.lone ? 10 : 4) + spotlight * 6),
          0,
          2 * Math.PI,
        )
        ctx.stroke()
        ctx.lineWidth = 1
      }
      if ((studio || options.labels) && !a.shell) {
        if (outside) {
          const offset = new Vector2()
          for (const bond of record.bonds) {
            if (bond.a !== i && bond.b !== i) continue
            const other = projected[bond.a === i ? bond.b : bond.a]
            if (other) offset.add(new Vector2(x - other.x, other.y - y).normalize())
          }
          if (offset.lengthSq() < 0.01) offset.set(0, -1)
          offset.setLength(r + 7.5)
          textAt(p, a.el, offset.y, 'outside', 12, offset.x)
        } else {
          const font = Math.min(
            options.labels ? 24 : 12,
            Math.max(10, r * (a.el.length > 1 ? 1 : 1.35)),
          )
          textAt(p, a.el, y - label.y, 'symbol', font, label.x - x)
        }
      }
      if (options.lone && a.pairs && !record.shellRadii && !record.reaction) {
        const occupied = record.bonds
          .filter((b) => b.a === i || b.b === i)
          .map((b) => {
            const other = projected[b.a === i ? b.b : b.a]
            return other ? Math.atan2(y - other.y, other.x - x) : 0
          })
        ctx.fillStyle = color('--muted')
        lonePairDots(a.pairs, r, occupied, (dx, dy) => {
          ctx.beginPath()
          ctx.arc(width / 2 + x + dx, height / 2 - y + dy, 1.6, 0, Math.PI * 2)
          ctx.fill()
        })
      }
      if (r >= 8 && (a.formal || (options.polar && a.partial)))
        textAt(
          p,
          a.formal ? (a.formal > 0 ? '+' : '') + a.formal : a.partial! > 0 ? 'δ+' : 'δ−',
          -r - 12,
        )
    }
    if (
      !presentation.spread &&
      options.angle &&
      record.angle &&
      angleMark &&
      record.angle.ids[1] < limit
    ) {
      const v = projected[record.angle.ids[1]]
      const midpoint = angleMark.clone().multiplyScalar(group.scale.x).project(view)
      const offset = new Vector2((midpoint.x * width) / 2 - v.x, v.y - (midpoint.y * height) / 2)
      if (offset.lengthSq() < 0.001) offset.set(0, 1)
      const clearance = 18 + 15 * Math.abs(offset.x / offset.length())
      offset.setLength(Math.max(offset.length(), v.r) + clearance)
      textAt(v.p, record.angle.degrees + '°', offset.y, 'angle', 12, offset.x)
    }
    if (options.length && !mapping)
      for (const b of record.bonds)
        if (b.a < limit && b.b < limit)
          textAt(shown[b.a].clone().lerp(shown[b.b], 0.5), b.length.toFixed(2) + ' Å', -9)
    if (manualMap && progress < 1) invalidate()
    if (
      changes ||
      ease < 1 ||
      (options.rotate && !motion.matches) ||
      (!studio && options.vibrate && !motion.matches) ||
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
      view,
    )
    return ray.intersectObject(balls)[0]?.instanceId ?? -1
  }
  let down: [number, number, number] | undefined
  let lastTap: { x: number; y: number; time: number } | undefined
  canvas.onpointerdown = (e) => {
    down = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY, e.pointerId] : undefined
    if (e.pointerType === 'touch') hover = -1
  }
  canvas.onpointermove = (e) => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) >= 5) down = undefined
    if (!e.buttons && e.pointerType !== 'touch') {
      hover = hit(e)
      canvas.title = record && hover >= 0 ? atomLabel(record.atoms[hover], hover) : ''
      invalidate()
    }
  }
  canvas.onpointerleave = () => {
    hover = -1
    invalidate()
  }
  canvas.onpointercancel = () => {
    down = undefined
    lastTap = undefined
  }
  canvas.onpointerup = (e) => {
    const start = down
    down = undefined
    if (
      !start ||
      e.pointerId !== start[2] ||
      Math.hypot(e.clientX - start[0], e.clientY - start[1]) >= 5
    ) {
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
    override()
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
  const override = () => {
    if (!presentation.camera) return
    // Hand the current viewpoint to the user's orbit without a jump.
    if (presentation.sound) {
      camera.position.copy(view.position)
      camera.quaternion.copy(view.quaternion)
    }
    host.dispatchEvent(new Event('cameraoverride'))
  }
  controls.addEventListener('start', override)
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
    present(state: Presentation) {
      presentation = state
      invalidate()
    },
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
      manualMap = map
      animationStart = performance.now() - (motion.matches ? 2200 : 0)
      invalidate()
    },
    reset: () => {
      if (manualMap && record) model(record, options)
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
      controls.removeEventListener('start', override)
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
