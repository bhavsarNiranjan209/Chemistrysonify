const brand = 'ChemistrySonify.com'
const angle = -Math.PI / 5
const maskSize = 120

// Probe the transparent drawing once, at low resolution. Keep the same placement
// for the whole video so the lettering never tracks individual moving atoms.
function placement(canvas: HTMLCanvasElement) {
  const { width, height } = canvas
  const unit = Math.min(width, height)
  const mask = document.createElement('canvas')
  const scale = maskSize / unit
  mask.width = Math.round(width * scale)
  mask.height = Math.round(height * scale)
  const ctx = mask.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(canvas, 0, 0, mask.width, mask.height)
  const { data } = ctx.getImageData(0, 0, mask.width, mask.height)
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  let best = { x: width / 2, y: height / 2, span: unit * 0.54 }
  let cost = Infinity
  // Prefer the centre. Move into a nearby opening if a large site would
  // obscure the word. Leave the header and caption bands clear.
  for (const fraction of [0.54, 0.44]) {
    const half = Math.round((maskSize * fraction) / 2)
    const margin = fraction === 0.54 ? 0.36 : 0.34
    for (let y = margin; y <= 1.02 - margin; y += 0.02) {
      for (let x = 0.26; x <= 0.75; x += 0.02) {
        const distance = Math.hypot((x - 0.5) * width, (y - 0.5) * height) / unit
        const penalty = distance + (0.54 - fraction)
        if (penalty >= cost) continue
        let covered = 0
        for (let i = -half; i <= half; i++) {
          for (let j = -2; j <= 2; j += 2) {
            const u = Math.floor(x * mask.width + i * dx - j * dy)
            const v = Math.floor(y * mask.height + i * dy + j * dx)
            covered += data[4 * (u + v * mask.width) + 3] / 255
          }
        }
        // Three samples across the letter height. Prioritize legibility over size.
        const score = penalty + covered / (2 * half + 1)
        if (score < cost) {
          cost = score
          best = { x: x * width, y: y * height, span: unit * fraction }
        }
      }
    }
  }
  return best
}

export function watermark(ctx: CanvasRenderingContext2D, orbital: boolean) {
  const { width, height } = ctx.canvas
  const unit = Math.min(width, height)
  let anchor = orbital ? { x: width / 2, y: height / 2, span: unit * (390 / 900) } : undefined
  return (background: string) => {
    anchor ??= placement(ctx.canvas)
    ctx.save()
    ctx.globalCompositeOperation = 'destination-over'
    ctx.save()
    ctx.translate(anchor.x, anchor.y)
    ctx.rotate(angle)
    ctx.direction = 'ltr'
    ctx.font = '100px Georgia, "Times New Roman", serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    const {
      actualBoundingBoxLeft: left,
      actualBoundingBoxRight: right,
      actualBoundingBoxAscent: ascent,
      actualBoundingBoxDescent: descent,
    } = ctx.measureText(brand)
    const { span } = anchor
    ctx.scale(span / (left + right), (span * 36) / (390 * (ascent + descent)))
    ctx.fillStyle = 'rgba(255,255,255,0.62)'
    ctx.fillText(brand, (left - right) / 2, (ascent - descent) / 2)
    ctx.restore()
    ctx.fillStyle = background
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
  }
}
