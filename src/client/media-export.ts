import { makeScore } from '../audio/score'
import { parseFormula } from '../chem/formula-parser'
import { balanceReaction } from '../chem/reaction-balancer'
import { download } from '../core/dom.js'
import { exportError, exportTemplates, exportText, exportUnit } from '../i18n/exports'
import elements from '../data/elements.json'
import { exportSize } from '../viz/export-timing'
import { framePainter, type ExportInput, type Soundtrack } from '../viz/export-frame'

function soundtrack(input: ExportInput): Soundtrack {
  if (input.soundtrack) return input.soundtrack
  const reaction = input.reaction && balanceReaction(input.reaction.equation, elements)
  const counts =
    reaction?.reactants ?? parseFormula(input.element || input.model!.formula, elements).counts
  const mode = reaction ? 'reaction' : input.element ? 'element' : 'chord'
  return {
    score: makeScore(counts, { mode, duration: 4 }, elements, reaction),
    instrument: 'bell',
    volume: 0.55,
  }
}

const sizeText = (bytes: number) =>
  bytes < 1e6
    ? exportUnit(Math.ceil(bytes / 1000), 'kilobyte', 0)
    : exportUnit(bytes / 1e6, 'megabyte', 1)

function png(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error('Could not encode the PNG.'))),
      'image/png',
    ),
  )
}

export function openExport(input: ExportInput) {
  const template = document.querySelector<HTMLTemplateElement>('#media-template')!
  const dialog = template.content.querySelector('dialog')!.cloneNode(true) as HTMLDialogElement
  const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
    dialog.querySelector<T>(selector)!
  const format = get<HTMLSelectElement>('[data-format]')
  const orientation = get<HTMLSelectElement>('[data-orientation]')
  const quality = get<HTMLSelectElement>('[data-quality]')
  const layout = get<HTMLSelectElement>('[data-layout]')
  const vibration = get<HTMLInputElement>('[data-vibration]')
  const settings = get<HTMLFieldSetElement>('fieldset')
  const canvas = get<HTMLCanvasElement>('canvas')
  const preview = get<HTMLVideoElement>('video')
  const save = get<HTMLButtonElement>('[data-save]')
  const direct = get<HTMLButtonElement>('[data-download]')
  const progress = get<HTMLProgressElement>('progress')
  const status = get('[role=status]')
  const detail = get('[data-detail]')
  const title = input.title || input.model?.name || input.reaction!.equation
  const stem =
    'ChemistrySonify-' +
    title.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 64) +
    (input.three ? '-3D' : '-2D')
  const mobile =
    matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && innerWidth < 1024)
  let job = new AbortController()
  let url = ''
  let file: File | undefined
  let painter: Awaited<ReturnType<typeof framePainter>> | undefined
  function showDetails(extension: string, ...values: string[]) {
    // Isolate width × height so it stays in that order in RTL dialogs.
    const dimensions = document.createElement('bdi')
    dimensions.dir = 'ltr'
    dimensions.textContent = canvas.width + ' × ' + canvas.height
    detail.replaceChildren(dimensions)
    for (const value of [extension.toUpperCase(), ...values]) {
      const field = document.createElement('bdi')
      field.textContent = value
      detail.append(' · ', field)
    }
  }
  function reset() {
    job.abort()
    painter?.dispose()
    painter = undefined
    if (url) {
      preview.pause()
      preview.removeAttribute('src')
      preview.load()
      URL.revokeObjectURL(url)
      url = ''
    }
    file = undefined
  }
  function ready(blob: Blob, extension: string) {
    file = new File([blob], stem + '.' + extension, { type: blob.type })
    if (extension !== 'png') {
      url = URL.createObjectURL(file)
      preview.src = url
      canvas.hidden = true
      preview.hidden = false
    }
    showDetails(extension, sizeText(file.size))
    save.textContent =
      extension === 'png' ? 'Save PNG' : extension === 'mp4' ? 'Save MP4' : 'Save WebM'
    save.disabled = false
    save.onclick = async () => {
      if (!file) return
      try {
        if (mobile && navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: exportText(title) })
          status.textContent = 'Shared.'
        } else {
          download(file, file.name)
          status.textContent = 'Download started.'
        }
      } catch (error) {
        if (!dialog.open) return
        status.textContent =
          error instanceof Error && error.name === 'AbortError'
            ? 'Sharing cancelled.'
            : 'Sharing failed. Download the file instead.'
        direct.hidden = false
      }
    }
    direct.onclick = () => {
      if (file) {
        download(file, file.name)
        status.textContent = 'Download started.'
      }
    }
  }
  function failed(error: unknown) {
    status.textContent = exportError(error)
    save.textContent = 'Retry'
    save.onclick = configure
    save.disabled = false
  }
  async function configure() {
    reset()
    job = new AbortController()
    const { signal } = job
    const video = format.value === 'video'
    const { width, height, bitrate } = exportSize(
      orientation.value,
      video ? Number(quality.value) : 1440,
    )
    canvas.width = width
    canvas.height = height
    canvas.hidden = false
    direct.hidden = preview.hidden = true
    save.disabled = true
    save.textContent = video ? 'Create video' : 'Save PNG'
    status.textContent = 'Preparing preview…'
    detail.textContent = ''
    quality.parentElement!.hidden = vibration.parentElement!.hidden = !video
    const source = { ...input, separate: layout.value === 'separate' }
    try {
      await Promise.all([
        document.fonts.load('600 20px Inter'),
        document.fonts.load('600 20px "IBM Plex Mono"'),
      ])
      signal.throwIfAborted()
      const renderer = await framePainter(get('[data-paint]'), canvas, source, video, signal)
      if (signal.aborted) return renderer.dispose()
      painter = renderer
      await renderer.draw()
      signal.throwIfAborted()
      if (!video) {
        const blob = await png(canvas)
        signal.throwIfAborted()
        status.textContent = ''
        ready(blob, 'png')
        return
      }
      const track = soundtrack(source)
      if (!track.score.length) throw Error('No playable notes. Choose PNG or change the score.')
      const duration = Math.max(...track.score.map((n) => n.start + n.duration)) + 0.035
      const encoder = await (await import('./encode-video')).videoEncoder(canvas, bitrate)
      signal.throwIfAborted()
      const estimated = (duration * (bitrate + 128000)) / 8
      showDetails(
        encoder.extension,
        exportUnit(duration, 'second', 1),
        exportText(exportTemplates.estimate, { size: sizeText(estimated) }),
      )
      status.textContent = track.volume ? '' : 'Studio volume is muted. This video will be silent.'
      save.disabled = false
      save.onclick = async () => {
        settings.disabled = save.disabled = true
        progress.hidden = false
        progress.value = 0
        status.textContent = 'Rendering audio and video…'
        try {
          const blob = await encoder.encode(
            track,
            signal,
            (t, audio) => renderer.draw(t, audio, track, vibration.checked),
            (value) => {
              progress.value = value
            },
          )
          signal.throwIfAborted()
          status.textContent = 'Video ready. Preview with sound or save the file.'
          ready(blob, encoder.extension)
        } catch (error) {
          if (!signal.aborted) failed(error)
        } finally {
          settings.disabled = false
          progress.hidden = true
          if (dialog.open) save.focus()
        }
      }
    } catch (error) {
      if (!signal.aborted) failed(error)
    }
  }
  layout.parentElement!.hidden = !input.reaction
  layout.value = input.separate || !input.layout ? 'separate' : 'together'
  layout.disabled = !input.layout
  vibration.checked = !matchMedia('(prefers-reduced-motion: reduce)').matches
  format.options[1].disabled = !!input.readOnly || input.soundtrack?.score.length === 0
  canvas.setAttribute(
    'aria-label',
    exportText(input.three ? exportTemplates.preview3D : exportTemplates.preview2D, {
      title: exportText(title),
    }),
  )
  dialog.onclose = () => {
    reset()
    dialog.remove()
  }
  get('[data-dismiss]').onclick = get('[data-cancel]').onclick = () => dialog.close()
  settings.onchange = configure
  document.body.append(dialog)
  dialog.showModal()
  void configure()
}
