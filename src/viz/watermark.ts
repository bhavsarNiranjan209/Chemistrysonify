export function watermark(ctx: CanvasRenderingContext2D) {
  const { width, height } = ctx.canvas
  const brand = 'ChemistrySonify.com'
  // Oxygen reference: the ink spans 390 × 36 px along a 36° diagonal at 1600 × 900.
  const scale = Math.min(width, height) / 900
  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.rotate(-Math.PI / 5)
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
  ctx.scale((390 * scale) / (left + right), (36 * scale) / (ascent + descent))
  ctx.fillStyle = 'rgba(255,255,255,0.62)'
  ctx.fillText(brand, (left - right) / 2, (ascent - descent) / 2)
  ctx.restore()
}
