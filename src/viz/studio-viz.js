import { readPalette } from './palette.ts'
const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const noteName = (midi) => names[midi % 12] + (Math.floor(midi / 12) - 1)
function readColors() {
  const color = readPalette()
  return {
    bg: color('--stage'),
    grid: color('--border'),
    text: color('--fg'),
    muted: color('--muted'),
    low: color('--muted'),
    high: color('--accent'),
    edge: color('--line'),
    note: color('--faint'),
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
    ctx.fillStyle = isActive ? colors.high : colors.note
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
export function mountStudioVisuals(roll, score) {
  const events = score ?? []
  const span = Math.max(0.001, ...events.map((e) => e.start + e.duration))
  const minMidi = events.length ? Math.min(...events.map((e) => e.midi)) - 2 : 48
  const maxMidi = events.length ? Math.max(...events.map((e) => e.midi)) + 2 : 72
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const weakDevice = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2
  const panels = [roll]
  const baseLabels = [`Piano roll for ${events.length} notes over ${span.toFixed(2)} seconds.`]
  panels.forEach((canvas, i) => {
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', baseLabels[i])
  })

  let dimensions = []
  let lastState = [0, null, false, null]
  let colors = readColors()
  let lastPaint = -Infinity
  let disposed = false

  function paint(position, analyser, playing, force) {
    if (disposed || !dimensions.length) return
    lastState = [position, analyser, playing, force]
    const stamp = performance.now()
    if (!force && playing && stamp - lastPaint < (motion.matches || weakDevice ? 65 : 30)) return
    lastPaint = stamp
    const seconds = Math.max(0, Math.min(span, Number(position) || 0))
    drawRoll(dimensions[0], events, span, seconds, playing, colors, minMidi, maxMidi)
  }
  function resize() {
    dimensions = panels.map((panel) => (panel.hidden ? null : resizePanel(panel)))
    paint(...lastState, true)
  }
  const refresh = () => paint(...lastState, true)
  const observer = new ResizeObserver(resize)
  panels.forEach((canvas) => observer.observe(canvas))
  const theme = new MutationObserver(() => {
    colors = readColors()
    refresh()
  })
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  motion.addEventListener('change', refresh)
  document.addEventListener('localechange', refresh)
  resize()
  return {
    frame: (position, analyser, isPlaying) => paint(position, analyser, Boolean(isPlaying), false),
    destroy() {
      disposed = true
      observer.disconnect()
      theme.disconnect()
      motion.removeEventListener('change', refresh)
      document.removeEventListener('localechange', refresh)
    },
  }
}
