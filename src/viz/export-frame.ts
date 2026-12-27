import type { Note } from '../audio/score'
import { reactionProgress, type Presentation } from './cinema'
import { soundAt, speciesIndex } from './export-timing'
import {
  defaults,
  displayFormula,
  reactionParts,
  type Pair,
  type Reaction,
  type Structure,
} from './reference-structures'
import type { reactionLayout } from './reaction-layout'
import { readPalette } from './palette'
import { structureSVG } from './structure-svg'
import { svgImage } from './structure-snapshot'
import { preferredAngle } from './geometry'
import { coverAtomGaps, watermark, type ProjectedAtom } from './watermark'
import { drawOrbitals, type OrbitalFrame } from './orbital-scene'
import { notation } from '../chem/orbitals'
import { exportText } from '../i18n/exports'

export interface Soundtrack {
  score: Note[]
  volume: number
  instrument: string
}
export interface ExportInput {
  orbital?: OrbitalFrame
  model?: Structure
  reaction?: Reaction
  layout?: ReturnType<typeof reactionLayout>
  separate: boolean
  stepIndex: number
  title?: string
  scientist?: string
  readOnly?: boolean
  element?: string
  soundtrack?: Soundtrack
  three: boolean
  angle?: Pair
  labels: boolean
}

export async function framePainter(
  host: HTMLElement,
  canvas: HTMLCanvasElement,
  input: ExportInput,
  video: boolean,
  signal: AbortSignal,
) {
  const { width, height } = canvas
  const ctx = canvas.getContext('2d', { alpha: false })!
  const palette = readPalette(host)
  const unit = Math.min(width, height)
  const { model, reaction, layout, separate, angle } = input
  const sides = reaction && reactionParts(reaction)
  const parts = sides?.flat()
  const pair = !video && !separate && !!layout
  const stacked = pair && height > width
  const w = 2 * Math.floor((width * (pair && !stacked ? 0.42 : 0.9)) / 2)
  const h = 2 * Math.floor((height * (stacked ? 0.29 : 0.66)) / 2)
  const options = { ...defaults, lone: false, angle: false, labels: input.labels }
  const factory =
    input.three && !input.orbital ? (await import('./reference-scene')).referenceScene : undefined
  signal.throwIfAborted()
  const scene = factory?.(
    host,
    () => {},
    () => {},
    false,
    { width: w / 2, height: h / 2, angle },
  )
  if (factory && !scene) throw Error('3D rendering unavailable. Switch the viewer to 2D.')
  let current: Structure | undefined
  let diagram: ReturnType<typeof structureSVG> | undefined
  const still: Presentation = { spread: 0, sites: Infinity, camera: false }
  let turn = 0
  async function paint(record: Structure, state: Presentation, x: number, y: number) {
    if (record !== current) {
      if (scene) scene.model(record, options)
      else diagram = structureSVG(record, options, undefined, w / 2, h / 2, angle)
      current = record
    }
    const left = Math.round(x - w / 2),
      top = Math.round(y - h / 2)
    if (turn) {
      const [yaw, pitch] = angle ?? preferredAngle(record, !!scene) ?? [0, 0]
      if (scene) scene.orient(yaw + turn, pitch)
      else diagram = structureSVG(record, options, undefined, w / 2, h / 2, [yaw + turn, pitch])
    }
    // Both renderers project in logical pixels at half the export resolution.
    function underlay(atoms: ProjectedAtom[]) {
      ctx.save()
      ctx.translate(left, top)
      ctx.scale(2, 2)
      coverAtomGaps(ctx, atoms, palette('--bg'))
      ctx.restore()
    }
    if (scene) scene.paint(ctx, state, left, top, underlay)
    else if (diagram) {
      diagram.present(state, underlay)
      const image = await svgImage(diagram, host, 2)
      signal.throwIfAborted()
      ctx.drawImage(image, left, top, w, h)
    }
  }
  function text(value: string, y: number, size: number, color: string, family = 'Inter') {
    ctx.font = '600 ' + size * unit + 'px "' + family + '", sans-serif'
    ctx.fillStyle = palette(color)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(value, width / 2, y * height, width * 0.91)
  }
  const equation = displayFormula(reaction?.equation ?? model?.formula ?? '')
  const name =
    input.title || model?.name || parts?.map((p) => p.record!.name).join(' · ') || 'Reaction'
  const caption = [input.scientist, exportText(name)].filter(Boolean).join(' · ')
  return {
    dispose: () => scene?.dispose(),
    async draw(
      time = 0,
      audio?: AudioBuffer,
      track?: Soundtrack,
      vibrate = false,
      revolve = false,
    ) {
      signal.throwIfAborted()
      ctx.fillStyle = palette('--bg')
      ctx.fillRect(0, 0, width, height)
      watermark(ctx)
      text(equation, 0.069, 0.056, '--ink', 'IBM Plex Mono')
      text(caption, 0.136, 0.032, '--muted')
      const state = { ...still }
      if (vibrate && audio && track) state.sound = soundAt(track.score, audio, time)
      const end = audio?.duration ?? 1
      turn = revolve ? (time / end) * Math.PI * 2 : 0
      const onset = track?.score.find((n) => n.phase === 1)?.start ?? end / 2
      let label = model?.edges?.length ? 'Unit cell' : ''
      if (model && input.title && input.title !== model.name) label = model.name
      if (input.orbital) {
        const view = input.orbital
        ctx.save()
        ctx.translate(0, height * 0.18)
        ctx.beginPath()
        ctx.rect(0, 0, width, height * 0.66)
        ctx.clip()
        drawOrbitals(
          ctx,
          {
            ...view,
            three: view.three || revolve,
            yaw: view.yaw + turn - 0.14 * time * view.speed,
            time: view.time + time * view.speed,
          },
          width,
          height * 0.66,
          state.sound?.peak,
        )
        ctx.restore()
        label = ['Orbital view', notation(view.selected), view.data.qualification]
          .filter(Boolean)
          .join(' · ')
      } else if (sides && parts && separate) {
        const index = video
          ? speciesIndex(time, onset, end, sides[0].length, sides[1].length)
          : input.stepIndex
        const part = parts[index]
        label =
          (index < sides[0].length ? 'Reactant' : 'Product') +
          ' · ' +
          part.count +
          ' × ' +
          displayFormula(part.formula) +
          ' · ' +
          part.record!.name
        await paint(part.record!, state, width / 2, height * 0.512)
      } else if (layout && pair) {
        const dx = stacked ? 0 : width * 0.238
        const dy = stacked ? height * 0.18 : 0
        await paint(
          layout.s,
          { ...still, mapping: layout.map, transition: 0 },
          width / 2 - dx,
          height * 0.512 - dy,
        )
        await paint(layout.products, still, width / 2 + dx, height * 0.512 + dy)
        text(
          equation.includes('⇌') ? (stacked ? '⇅' : '⇌') : stacked ? '↓' : '→',
          0.512,
          0.055,
          '--accent',
        )
      } else if (layout) {
        state.mapping = layout.map
        state.transition = reactionProgress(time, onset)
        label =
          state.transition <= 0.08
            ? 'Reactants'
            : state.transition >= 0.9
              ? 'Products'
              : 'Illustrative rearrangement'
        await paint(layout.s, state, width / 2, height * 0.512)
      } else if (model) await paint(model, state, width / 2, height * 0.512)
      else if (input.soundtrack) {
        // Curve scores and formulas without coordinates can still export their notes.
        const notes = input.soundtrack.score
        const span = Math.max(...notes.map((n) => n.start + n.duration))
        const low = Math.min(...notes.map((n) => n.midi)) - 1
        const high = Math.max(...notes.map((n) => n.midi)) + 1
        for (const note of notes) {
          ctx.fillStyle = palette(
            video && time >= note.start && time < note.start + note.duration ? '--accent' : '--fg',
          )
          ctx.fillRect(
            width * (0.08 + (0.84 * note.start) / span),
            height * (0.8 - (0.58 * (note.midi - low)) / (high - low)),
            Math.max(3, (width * 0.84 * note.duration) / span),
            unit * 0.014,
          )
        }
        if (video) {
          ctx.fillStyle = palette('--accent')
          ctx.fillRect(
            width * (0.08 + (0.84 * time) / span),
            height * 0.2,
            unit * 0.004,
            height * 0.63,
          )
        }
        label = 'Piano roll'
      } else throw Error('No verified structure available.')
      const description = [label, video ? 'Artistic mapping' : ''].filter(Boolean).join(' · ')
      if (description) text(exportText(description), 0.878, 0.024, '--muted')
    },
  }
}
