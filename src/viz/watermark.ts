export function watermark(ctx: CanvasRenderingContext2D) {
  const { width, height } = ctx.canvas
  const light = document.documentElement.dataset.theme === 'light'
  const size = Math.min(width, height) * 0.023
  const brand = 'ChemistrySonify'
  ctx.save()
  ctx.font = '600 ' + size + 'px Inter, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const w = ctx.measureText(brand).width + 1.65 * size
  const y = height - size * 2.2
  ctx.shadowColor = 'rgba(0,0,0,0.28)'
  ctx.shadowBlur = size * 0.45
  ctx.shadowOffsetY = size * 0.12
  ctx.fillStyle = light ? 'rgba(245,245,245,0.78)' : 'rgba(255,255,255,0.1)'
  ctx.beginPath()
  ctx.roundRect((width - w) / 2, y - size, w, size * 2, size)
  ctx.fill()
  ctx.globalAlpha = 0.55
  ctx.shadowBlur = size * 0.13
  ctx.shadowOffsetY = size * 0.06
  ctx.fillStyle = light ? '#000' : '#fff'
  ctx.fillText(brand, width / 2, y)
  ctx.restore()
}
