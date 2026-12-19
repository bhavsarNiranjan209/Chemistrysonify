import { readPalette } from './palette'

export async function svgImage(svg: SVGSVGElement, host = svg.parentElement!, scale = 1) {
  const copy = svg.cloneNode(true) as SVGSVGElement
  const { width, height } = svg.viewBox.baseVal
  copy.setAttribute('width', String(width * scale))
  copy.setAttribute('height', String(height * scale))
  copy.setAttribute('font-family', getComputedStyle(host).fontFamily)
  const color = readPalette(host)
  const xml = new XMLSerializer()
    .serializeToString(copy)
    .replace(/var\((--[\w-]+)\)/g, (_, token: string) => color(token))
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function captureStructureSVG(
  stage: HTMLElement,
  capture?: (figure: Element) => HTMLCanvasElement | undefined,
) {
  const scheme = stage.querySelector('.structure-scheme')
  if (!scheme) {
    const svg = stage.querySelector('svg')
    return svg ? svgImage(svg) : undefined
  }
  // Include the entire equation, including species scrolled out of the stage.
  const parts = await Promise.all(
    Array.from(scheme.querySelectorAll('figure'), async (figure) => {
      const svg = figure.querySelector('svg')
      return {
        image: svg ? await svgImage(svg) : capture?.(figure),
        caption: figure.querySelector('strong')!.textContent,
        separator: (figure as HTMLElement).dataset.separator?.trim(),
      }
    }),
  )
  const output = document.createElement('canvas')
  const cell = 220,
    gap = 24
  output.width = parts.length * (cell + gap) - gap
  output.height = 190
  const ctx = output.getContext('2d')!
  ctx.fillStyle = readPalette(stage)('--fg')
  ctx.font = '14px system-ui'
  ctx.textAlign = 'center'
  parts.forEach(({ image, caption, separator }, i) => {
    const left = i * (cell + gap)
    if (separator) ctx.fillText(separator, left - gap / 2, 80)
    if (image) {
      const scale = Math.min(cell / image.width, 160 / image.height)
      ctx.drawImage(
        image,
        left + (cell - image.width * scale) / 2,
        (160 - image.height * scale) / 2,
        image.width * scale,
        image.height * scale,
      )
    } else {
      ctx.fillText(
        document.localize?.('Structure unavailable') ?? 'Structure unavailable',
        left + cell / 2,
        80,
        cell,
      )
    }
    ctx.fillText(caption, left + cell / 2, 176, cell)
  })
  return output
}
