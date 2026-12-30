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

function soundDownloads(
  dialog: HTMLDialogElement,
  input: ExportInput,
  title: string,
  cover: () => File | undefined,
) {
  const track = soundtrack(input)
  const template = document.querySelector<HTMLTemplateElement>('#sound-template')!
  dialog.querySelector('.media-preview')!.before(template.content.cloneNode(true))
  const status = dialog.querySelector<HTMLElement>('[role=status]')!
  const settings = dialog.querySelector('fieldset')!
  const trackName = [input.scientist, title].filter(Boolean).join(' · ')
  const stem = 'ChemistrySonify-' + trackName.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 64)
  const buttons = dialog.querySelectorAll<HTMLButtonElement>('[data-wav],[data-midi]')
  for (const button of buttons)
    button.onclick = async () => {
      settings.disabled = true
      for (const b of buttons) b.disabled = true
      status.textContent = 'Preparing download…'
      try {
        const { exportWav, exportMidi } = await import('../audio/engine')
        const wav = button.hasAttribute('data-wav')
        const image = cover()
        const blob = !wav
          ? exportMidi(track.score, { ...track, trackName })
          : image
            ? await (await import('./encode-wav')).wavWithCover(track, trackName, image)
            : await exportWav(track.score, track)
        if (dialog.open) {
          download(blob, stem + (wav ? '.wav' : '.mid'))
          status.textContent = 'Download started.'
        }
      } catch (error) {
        status.textContent = exportError(error)
      } finally {
        settings.disabled = false
        for (const b of buttons) b.disabled = false
      }
    }
  return dialog.querySelector<HTMLButtonElement>('[data-wav]')!
}

export function openExport(input: ExportInput, kind: 'image' | 'video' | 'sound') {
  if (input.readOnly && kind !== 'image') return
  const sound = kind === 'sound'
  const video = kind === 'video'
  const template = document.querySelector<HTMLTemplateElement>('#media-template')!
  const dialog = template.content.querySelector('dialog')!.cloneNode(true) as HTMLDialogElement
  const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
    dialog.querySelector<T>(selector)!
  const format = get<HTMLSelectElement>('[data-format]')
  const heading = get('#export-title')
  heading.textContent = sound ? 'Sound' : video ? 'Video' : 'Image'
  if (sound) {
    heading.id = 'sound-title'
    dialog.setAttribute('aria-labelledby', heading.id)
  }
  const size = get<HTMLSelectElement>('[data-size]')
  const revolve = get<HTMLInputElement>('[data-revolve]')
  const spatial = !!(input.model || input.reaction)
  size.parentElement!.hidden = video
  format.parentElement!.hidden = !video
  revolve.parentElement!.hidden = !video || !spatial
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
    [input.scientist, title]
      .filter(Boolean)
      .join('-')
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .slice(0, 64) +
    (input.three ? '-3D' : '-2D') +
    (sound ? '-cover' : '')
  const mobile =
    matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && innerWidth < 1024)
  let job = new AbortController()
  let url = ''
  let file: File | undefined
  const wav = sound ? soundDownloads(dialog, input, title, () => file) : undefined
  if (sound) {
    orientation.value = 'square'
    size.value = '1080'
  }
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
    const { width, height, bitrate } = exportSize(
      orientation.value,
      video ? Number(quality.value) : Number(size.value),
    )
    canvas.width = width
    canvas.height = height
    canvas.hidden = false
    direct.hidden = preview.hidden = true
    if (wav) wav.disabled = true
    save.disabled = true
    save.textContent = video ? 'Create video' : 'Save PNG'
    status.textContent = 'Preparing preview…'
    detail.textContent = ''
    quality.parentElement!.hidden = !video
    vibration.parentElement!.hidden = !video || !spatial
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
      const encoder = await (
        await import('./encode-video')
      ).videoEncoder(canvas, bitrate, format.value)
      signal.throwIfAborted()
      format.value = encoder.extension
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
            (t, audio) => renderer.draw(t, audio, track, vibration.checked, revolve.checked),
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
    } finally {
      if (wav && !signal.aborted) wav.disabled = false
    }
  }
  layout.parentElement!.hidden = !input.reaction
  layout.value = input.separate || !input.layout ? 'separate' : 'together'
  layout.disabled = !input.layout
  vibration.checked = spatial && !matchMedia('(prefers-reduced-motion: reduce)').matches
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
