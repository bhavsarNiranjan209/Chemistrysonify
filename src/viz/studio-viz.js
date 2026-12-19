const translated = (text) => document.localize?.(text) ?? text
import { readPalette } from './palette.ts'
import { watermark } from './watermark.ts'
import { exportUnit } from '../i18n/exports.ts'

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

function drawSpectrum(panel, buffer, colors, particles, playing, externalCaption) {
  const { ctx, width, height } = panel
  background(panel, colors.bg)

  const segments = Math.max(1, Math.min(56, Math.floor(width / 5)))
  // On phones, keep the tick values beside the bars and the axis title in the caption.
  const plotWidth = externalCaption ? width - 40 : width
  const pitch = plotWidth / segments
  const count = buffer?.length || 0

  // Amplitude axis (y-axis) - right side
  const yAxisWidth = externalCaption ? 6 : 36
  const yAxisX = width - yAxisWidth - 6
  const maxAmplitude = 255

  // Draw amplitude axis ticks and labels
  ctx.strokeStyle = colors.grid
  ctx.lineWidth = 1
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.font = '10px ui-monospace, Consolas, monospace'
  ctx.fillStyle = colors.muted

  const numTicks = 5
  for (let i = 0; i <= numTicks; i++) {
    const amp = (numTicks - i) * (maxAmplitude / numTicks)
    const y = height - 6 - (amp / maxAmplitude) * (height - 12)
    ctx.beginPath()
    ctx.moveTo(yAxisX, y)
    ctx.lineTo(yAxisX + yAxisWidth, y)
    ctx.stroke()
    ctx.fillText(amp.toFixed(0), yAxisX - 4, y)
  }

  if (!externalCaption) {
    ctx.save()
    ctx.translate(yAxisX - 14, (height - 6) / 2)
    ctx.rotate(-Math.PI / 2)
    ctx.fillStyle = colors.muted
    ctx.font = '11px ui-monospace, Consolas, monospace'
    ctx.fillText(translated('Amplitude'), 0, 0)
    ctx.restore()
  }

  // Frequency axis (x-axis) labels at key points
  // Note: with fftSize=512, frequency resolution is 22050/512 ≈ 43.1 Hz per bin
  // Bin 0 = 0 Hz (DC), Bin 12 = ~500 Hz, Bin 46 = ~2kHz, Bin 92 = ~4kHz
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = colors.muted

  // Calculate x positions for key frequencies
  // The bin-to-frequency mapping: frequency = bin * sampleRate / fftSize
  // For bin positions that map to round frequencies:
  const freqKeyPoints = [
    { bin: 0, label: 'DC' },
    { bin: 6, label: '250 Hz' },
    { bin: 12, label: '500 Hz' },
    { bin: 46, label: '2 kHz' },
    { bin: 92, label: '4 kHz' },
  ]

  for (const { bin, label } of freqKeyPoints) {
    const segmentIndex = (bin / count) * segments
    if (!externalCaption && segmentIndex >= 0 && segmentIndex < segments) {
      const x = segmentIndex * pitch + pitch / 2
      ctx.fillText(label, x - 25, height + 4)
    }
  }

  if (!count) {
    ctx.fillStyle = colors.grid
    ctx.fillRect(0, Math.floor(height / 2), plotWidth, 1)
    return
  }

  for (let index = 0; index < segments; index++) {
    const first = Math.floor((count + 1) ** (index / segments)) - 1
    const end = Math.min(
      count,
      Math.max(first + 1, Math.floor((count + 1) ** ((index + 1) / segments)) - 1),
    )
    let peak = 0
    for (let bin = first; bin < end; bin++) peak = Math.max(peak, buffer[bin])
    const level = peak / 255

    // Use theme colors (main branch design)
    ctx.fillStyle = level > 0.001 ? (level > 0.75 ? colors.high : colors.low) : colors.grid
    const size = Math.max(2, level * Math.max(1, height - 8 - 24)) // Leave room for axis
    const barX = index * pitch + 1
    const barY = height - size - 6

    if (level > 0.001) {
      ctx.fillRect(barX, barY, Math.max(1, pitch - 2), size)
    } else {
      ctx.strokeStyle = colors.grid
      ctx.strokeRect(barX, barY, Math.max(1, pitch - 2), size)
    }
  }

  // Draw deterministic particles when playing (mapped to vibration, no random)
  // Particles are computed from the actual sound frequency/amplitude
  if (playing && particles && particles.length > 0) {
    const particleHeight = height - 36 // Leave room for labels and caption
    for (const p of particles) {
      // Particle position determined by frequency and amplitude (deterministic mapping)
      const freqBin = Math.floor((p.hz / 22050) * count) // Map Hz to bin
      const freqIndex = Math.min(
        segments - 1,
        Math.max(0, Math.floor((freqBin / count) * segments)),
      )
      const x = freqIndex * pitch + pitch / 2

      // Y position based on amplitude (higher amplitude = higher position, visual "vibration")
      // This represents the intensity of atom/bond vibration in the sound
      const y = particleHeight - (p.amplitude / 255) * particleHeight

      // Size based on amplitude - larger = stronger vibration
      const size = 1.5 + (p.amplitude / 255) * 3

      // No shadowBlur, no glow, no gradients - flat colors only
      ctx.fillStyle = colors.high
      ctx.beginPath()
      ctx.arc(x, y, size, 0, Math.PI * 2)
      ctx.fill()

      // Particle trail to show vibration direction/movement (flat, no glow)
      ctx.strokeStyle = colors.high + '44'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(x - size * 0.7, y)
      ctx.lineTo(x + size * 0.7, y)
      ctx.stroke()
    }
  }

  if (externalCaption) return

  // Caption explaining what is vibrating (Artistic mapping, no fake physics)
  ctx.fillStyle = colors.muted
  ctx.textAlign = 'left'
  ctx.textBaseline = 'bottom'
  ctx.font = '10px ui-monospace, Consolas, monospace'

  const captionY = height - 6
  if (!playing || !buffer) {
    // Idle state explanation
    ctx.fillText(
      translated('Spectrum displays frequency content from the audio.'),
      6,
      captionY,
      width - 12,
    )
    ctx.fillText(
      translated('Idle: bars hidden. Hover/Play to see active vibrations.'),
      6,
      captionY + 14,
      width - 12,
    )
  } else {
    // Playing state - explain the artistic mapping
    ctx.fillText(
      translated('Artistic mapping: amplitude→height = vibration strength'),
      6,
      captionY,
      width - 12,
    )
    ctx.fillText(
      translated('Particles = atom/bond vibrations mapped to sound (no physics)'),
      6,
      captionY + 16,
      width - 12,
    )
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

  // Generate deterministic particles from score for spectrum visualization
  // Particles are mapped to atom/bond vibration frequencies (not random)
  function computeParticles(buffer, playing) {
    if (!playing || !buffer || events.length === 0) return []
    const count = buffer.length
    const particles = []

    // Map each note in the score to potential particle positions
    // Using deterministic seed based on note properties
    for (const event of events) {
      // Map MIDI to frequency
      const hz = 440 * Math.pow(2, (event.midi - 69) / 12)

      // Check if this note is currently sounding
      const currentPosition = options._position ?? 0
      if (currentPosition >= event.start && currentPosition < event.start + event.duration) {
        // Map frequency to FFT bin
        const freqBin = Math.min(count - 1, Math.floor((hz / 22050) * count))
        const amplitude = event.gain || 0.5

        particles.push({
          hz: hz,
          freqBin: freqBin,
          amplitude: amplitude * 255,
          symbol: event.symbol,
          midi: event.midi,
        })
      }
    }

    return particles
  }

  let samples = null
  let dimensions = []
  let externalCaption = false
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
    let bins = null
    if (playing && analyser) {
      if (samples?.length !== analyser.frequencyBinCount)
        samples = new Uint8Array(analyser.frequencyBinCount)
      analyser.getByteFrequencyData(samples)
      bins = samples
    }
    // Compute particles deterministically from score
    const particles = computeParticles(bins, playing)

    // Store position for particle computation
    options._position = seconds

    drawSpectrum(dimensions[0], bins, colors, particles, playing, externalCaption)
    drawRoll(dimensions[1], events, span, seconds, playing, colors, minMidi, maxMidi)
  }
  function resize() {
    externalCaption = Boolean(document.getElementById('spectrum-caption')?.offsetHeight)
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
      const height = 226 + heights.reduce((sum, h) => sum + h + 48, 0)
      canvas.width = width * 2
      canvas.height = height * 2
      const ctx = canvas.getContext('2d')
      ctx.scale(2, 2)
      ctx.fillStyle = colors.bg
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = colors.text
      ctx.font = '600 34px system-ui, sans-serif'
      const rtl = document.documentElement.dir === 'rtl'
      const start = rtl ? width - padding : padding
      ctx.direction = rtl ? 'rtl' : 'ltr'
      ctx.textAlign = 'start'
      ctx.fillText(translated('Score'), start, 52)
      ctx.fillStyle = colors.muted
      ctx.font = '22px ui-monospace, Consolas, monospace'
      ctx.fillText(
        translated(options.caption || formula || description || 'Element score'),
        start,
        91,
        content,
      )
      ctx.font = '19px system-ui, sans-serif'
      ctx.fillText(
        `${translated(options.interpretation ?? 'Artistic mapping')} · ${translated('Number of notes')} ${events.length} · ${exportUnit(span, 'second', 2)}`,
        start,
        122,
        content,
      )
      let y = 163
      pictures.forEach(({ image, label }, index) => {
        ctx.fillStyle = colors.text
        ctx.fillText(translated(label), start, y, content)
        y += 13
        const factor = Math.min(content / image.width, heights[index] / image.height)
        const w = image.width * factor,
          h = image.height * factor
        ctx.drawImage(image, padding + (content - w) / 2, y + (heights[index] - h) / 2, w, h)
        y += heights[index] + 35
      })
      ctx.resetTransform()
      watermark(ctx)
      return new Promise((resolve, reject) =>
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the snapshot.'))),
          'image/png',
        ),
      )
    },
  }
}
