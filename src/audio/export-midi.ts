import type { Note } from './score.ts'
type MidiEvent = { time: number; status: number; key: number; vel: number }
const programs: Record<string, number> = {
  sine: 80,
  triangle: 80,
  sawtooth: 81,
  square: 80,
  piano: 0,
  'piano-style': 0,
  bell: 10,
  pluck: 24,
  pad: 89,
}
const channels = Array.from({ length: 16 }, (_, ch) => ch).filter((ch) => ch !== 9)
const limit = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function variableLength(value: number) {
  const bytes = [value & 127]
  for (value >>>= 7; value; value >>>= 7) bytes.unshift((value & 127) | 128)
  return bytes
}

export function exportMidi(
  score: Pick<Note, 'midi' | 'start' | 'duration' | 'gain'>[],
  options: { instrument?: string; volume?: number; trackName?: string } = {},
) {
  if (!score.length) throw new Error('Choose a playable score before exporting MIDI.')
  const edges: MidiEvent[] = []
  const occupied = new Map<number, { end: number; off: MidiEvent }[]>()
  const used = new Set<number>()
  // Separate overlapping equal pitches across channels so a note-off cannot silence another voice.
  for (const e of [...score].sort((a, b) => a.start - b.start)) {
    const start = Math.round(e.start * 960)
    const end = Math.max(start + 1, Math.round((e.start + e.duration) * 960))
    const lanes = occupied.get(e.midi) ?? []
    const lane = lanes.findIndex((slot) => slot.end <= start)
    const index = lane >= 0 ? lane : lanes.length
    if (index === channels.length) {
      // More than 15 simultaneous unisons exceed the melodic channel count. Merge the sustained unison.
      const longest = lanes.reduce((a, b) => (a.end >= b.end ? a : b))
      longest.end = longest.off.time = Math.max(longest.end, end)
      continue
    }
    const channel = channels[index]
    const on = {
      time: start,
      status: 0x90 + channel,
      key: e.midi,
      vel: limit(Math.round(e.gain * 127), 1, 127),
    }
    const off = { time: end, status: 0x80 + channel, key: e.midi, vel: 0 }
    lanes[index] = { end, off }
    occupied.set(e.midi, lanes)
    used.add(channel)
    edges.push(on, off)
  }
  edges.sort((a, b) => a.time - b.time || a.status - b.status || a.key - b.key)
  const track = [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20] // 120 BPM.
  if (options.trackName) {
    const bytes = new TextEncoder().encode(options.trackName)
    track.push(0, 0xff, 0x03, ...variableLength(bytes.length), ...bytes)
  }
  const program = programs[String(options.instrument ?? '').toLowerCase()] ?? 80
  const volume = limit(Math.round(Number(options.volume ?? 0.6) * 127), 0, 127)
  for (const channel of used) track.push(0, 0xc0 + channel, program, 0, 0xb0 + channel, 7, volume)
  let previous = 0
  for (const edge of edges) {
    track.push(...variableLength(edge.time - previous), edge.status, edge.key, edge.vel)
    previous = edge.time
  }
  track.push(0, 0xff, 0x2f, 0)
  const length = track.length
  const header = [
    77,
    84,
    104,
    100,
    0,
    0,
    0,
    6,
    0,
    0,
    0,
    1,
    1,
    224,
    77,
    84,
    114,
    107,
    (length >>> 24) & 255,
    (length >>> 16) & 255,
    (length >>> 8) & 255,
    length & 255,
  ]
  return new Blob([new Uint8Array(header), new Uint8Array(track)], { type: 'audio/midi' })
}
