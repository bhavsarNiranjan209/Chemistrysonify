import { elementFill, readPalette } from './palette.ts'

const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const noteName = (midi) => names[midi % 12] + (Math.floor(midi / 12) - 1)
function readColors() {
  const color = readPalette()
  return {
    bg: color('--stage'),
    grid: color('--border'),
    text: color('--fg'),
    muted: color('--muted'),
    low: color('--accent'),
    high: color('--lime'),
    edge: color('--line'),
    atom: elementFill,
  }
}

function resizePanel(canvas) {
  const bounds = canvas.getBoundingClientRect()
  const width = Math.max(1, Math.round(bounds.width))
  const height = Math.max(1, Math.round(bounds.height))
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  const physicalWidth = Math.round(width * ratio)
  const physicalHeight = Math.round(height * ratio)
  if (canvas.width !== physicalWidth || canvas.height !== physicalHeight) {
    canvas.width = physicalWidth
    canvas.height = physicalHeight
  }
  const ctx = canvas.getContext('2d')
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  return { ctx, width, height }
}

function background(panel, color) {
  panel.ctx.fillStyle = color
  panel.ctx.fillRect(0, 0, panel.width, panel.height)
}

function drawSpectrum(panel, buffer, colors, particles) {
  const { ctx, width, height } = panel
  background(panel, colors.bg)
  const segments = Math.max(1, Math.min(56, Math.floor(width / 5)))
  const pitch = width / segments
  const count = buffer?.length || 0
  if (!count) {
    ctx.fillStyle = colors.grid
    ctx.fillRect(0, Math.floor(height / 2), width, 1)
    return
  }
  for (let index = 0; index < segments; index++) {
    // Pool FFT bins onto a logarithmic axis, retaining narrow real spectral peaks.
    const first = Math.floor((count + 1) ** (index / segments)) - 1
    const end = Math.min(
      count,
      Math.max(first + 1, Math.floor((count + 1) ** ((index + 1) / segments)) - 1),
    )
    let peak = 0
    for (let bin = first; bin < end; bin++) peak = Math.max(peak, buffer[bin])
    const level = peak / 255
    ctx.fillStyle = level > 0.001 ? (level > 0.75 ? colors.high : colors.low) : colors.grid
    const size = Math.max(2, level * Math.max(1, height - 8))
    ctx.fillRect(index * pitch + 1, height - size - 2, Math.max(1, pitch - 2), size)
    // One flat marker at the measured peak of each audible band.
    if (particles && level > 0.08) {
      ctx.fillStyle = colors.high
      ctx.beginPath()
      ctx.arc((index + 0.5) * pitch, height - size - 5, 1.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function drawRoll(panel, events, span, position, sounding, colors, minMidi, maxMidi) {
  const { ctx, width, height } = panel
  background(panel, colors.bg)
  const inset = width > 180 ? 39 : 4
  const area = Math.max(1, width - inset - 6)
  const top = 8,
    bottom = Math.max(top + 2, height - 9)
  const y = (midi) => top + ((maxMidi - midi) / (maxMidi - minMidi)) * (bottom - top)
  const x = (seconds) => inset + (seconds / span) * area
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = '11px ui-monospace, Consolas, monospace'
  const labelPitches = [maxMidi, Math.round((maxMidi + minMidi) / 2), minMidi]
  for (const pitch of labelPitches) {
    ctx.strokeStyle = colors.grid
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(inset, y(pitch))
    ctx.lineTo(width - 4, y(pitch))
    ctx.stroke()
    if (inset > 4) {
      ctx.fillStyle = colors.muted
      ctx.fillText(noteName(pitch), 3, y(pitch))
    }
  }
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath()
    ctx.moveTo(inset + (area * i) / 4, 0)
    ctx.lineTo(inset + (area * i) / 4, height)
    ctx.stroke()
  }
  for (const event of events) {
    const length = Math.max(2, (event.duration / span) * area)
    const isActive = sounding && position >= event.start && position < event.start + event.duration
    ctx.fillStyle = colors.edge
    ctx.fillRect(x(event.start), y(event.midi) - 3.5, length, 7)
    ctx.fillStyle = isActive ? colors.text : colors.atom(event.symbol)
    ctx.fillRect(x(event.start), y(event.midi) - 2.5, length, isActive ? 6 : 5)
  }
  if (position > 0 || sounding) {
    ctx.strokeStyle = colors.text
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(x(position), 0)
    ctx.lineTo(x(position), height)
    ctx.stroke()
  }
}

/**
 * Canvas sizes follow their CSS boxes. Call frame with the audio clock while the
 * transport runs, and once more when stopping. The renderer owns no playback timer.
 */
export function mountStudioVisuals({ spectrum, roll }, counts, score, options = {}) {
  const events = score ?? []
  const span = Math.max(0.001, ...events.map((e) => e.start + e.duration))
  const minMidi = events.length ? Math.min(...events.map((e) => e.midi)) - 2 : 48
  const maxMidi = events.length ? Math.max(...events.map((e) => e.midi)) + 2 : 72
  const formula = options.formula
  const species = Object.entries(counts ?? {})
  const description = species.map(([symbol, count]) => `${symbol} × ${count}`).join(', ')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const weakDevice = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2
  const panels = [spectrum, roll]
  const baseLabels = [
    'Live frequency spectrum from the audio analyser.',
    `Piano roll for ${events.length} notes over ${span.toFixed(2)} seconds.`,
  ]
  panels.forEach((canvas, i) => {
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', baseLabels[i])
  })
  let samples = null
  let dimensions = []
  let lastState = [0, null, false]
  let colors = readColors()
  let lastPaint = -Infinity
  let disposed = false
  function paint(position, analyser, playing, force) {
    if (disposed || !dimensions.length) return
    lastState = [position, analyser, playing]
    const stamp = performance.now()
    if (!force && playing && stamp - lastPaint < (motion.matches || weakDevice ? 65 : 30)) return
    lastPaint = stamp
    const seconds = Math.max(0, Math.min(span, Number(position) || 0))
    let bins = null
    if (playing && analyser) {
      if (samples?.length !== analyser.frequencyBinCount)
        samples = new Uint8Array(analyser.frequencyBinCount)
      analyser.getByteFrequencyData(samples)
      bins = samples
    }
    drawSpectrum(dimensions[0], bins, colors, options.particles && !motion.matches)
    drawRoll(dimensions[1], events, span, seconds, playing, colors, minMidi, maxMidi)
  }
  function resize() {
    dimensions = panels.map((panel) => (panel.hidden ? null : resizePanel(panel)))
    paint(...lastState, true)
  }
  const refresh = () => paint(...lastState, true)
  const watcher = new ResizeObserver(resize)
  panels.forEach((canvas) => watcher.observe(canvas))
  const theme = new MutationObserver(() => {
    colors = readColors()
    refresh()
  })
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  motion.addEventListener('change', refresh)
  resize()
  return {
    frame: (position, analyser, isPlaying) => paint(position, analyser, Boolean(isPlaying), false),
    destroy() {
      disposed = true
      watcher.disconnect()
      theme.disconnect()
      motion.removeEventListener('change', refresh)
    },
    snapshot(reference) {
      const canvas = document.createElement('canvas')
      const width = 1100,
        padding = 40
      const content = width - padding * 2
      const pictures = [
        ...(reference ? [reference] : []),
        { image: spectrum, label: 'Frequency spectrum' },
        { image: roll, label: 'Piano roll' },
      ]
      const heights = pictures.map(({ image }) =>
        Math.max(80, Math.min(560, Math.round((content * image.height) / image.width))),
      )
      canvas.width = width
      canvas.height = 164 + heights.reduce((sum, h) => sum + h + 48, 0)
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = colors.text
      ctx.font = '600 34px system-ui, sans-serif'
      ctx.fillText('ChemistrySonify', padding, 52)
      ctx.fillStyle = colors.muted
      ctx.font = '22px ui-monospace, Consolas, monospace'
      ctx.fillText(
        options.caption || formula || description || 'Element score',
        padding,
        91,
        content,
      )
      ctx.font = '19px system-ui, sans-serif'
      ctx.fillText(
        `${options.interpretation ?? 'Artistic mapping'} · ${events.length} notes · ${span.toFixed(2)} s`,
        padding,
        122,
      )
      let y = 163
      pictures.forEach(({ image, label }, index) => {
        ctx.fillStyle = colors.text
        ctx.fillText(label, padding, y, content)
        y += 13
        const factor = Math.min(content / image.width, heights[index] / image.height)
        const w = image.width * factor,
          h = image.height * factor
        ctx.drawImage(image, padding + (content - w) / 2, y + (heights[index] - h) / 2, w, h)
        y += heights[index] + 35
      })
      return new Promise((resolve, reject) =>
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the snapshot.'))),
          'image/png',
        ),
      )
    },
  }
}
