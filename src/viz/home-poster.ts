import { diagramLayout } from './geometry'
import { elementFill, symbolInk } from './palette'
import { lonePairDots, sphereStops, dotRadius } from './structure-annotations'
import type { Structure } from './reference-structures'

// Build-time artwork for the four fixed Home examples and the WebGL fallback.
// No client data or extra interactive scenes are needed for the thumbnails.
export function homePoster(model: Structure, hero = false) {
  const width = hero ? 460 : 180,
    height = hero ? 260 : 134
  const { points, radii, order } = diagramLayout(model, width, height)
  const line = hero ? 14 : 5
  const shapes: string[] = []
  for (const el of new Set(model.atoms.map((a) => a.el))) {
    const stops = sphereStops(elementFill(el))
      .map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`)
      .join('')
    shapes.push(`<radialGradient id="atom-${el}" fx="30%" fy="23%">${stops}</radialGradient>`)
  }
  for (const { a, b, order = 1, stereo } of model.bonds) {
    const [x, y] = points[a],
      [u, v] = points[b]
    const length = Math.hypot(u - x, v - y)
    const rotation = (Math.atan2(v - y, u - x) * 180) / Math.PI
    shapes.push(
      `<g transform="translate(${x} ${y}) rotate(${rotation})" fill="#808080" stroke="none">`,
    )
    if (stereo === 'wedge') shapes.push(`<path d="M0 0 L${length} -5 V5 Z"/>`)
    else if (stereo === 'dash') {
      for (let i = 1; i < 9; i++)
        shapes.push(`<rect x="${(length * i) / 9}" y="-${i / 2}" width="2" height="${i}"/>`)
    } else {
      for (let i = 0; i < (order ?? 1); i++) {
        const dy = (i - ((order ?? 1) - 1) / 2) * 5
        const weight = order === 1 ? line : 2.7
        shapes.push(`<rect y="${dy - weight / 2}" width="${length}" height="${weight}"/>`)
      }
    }
    shapes.push('</g>')
  }
  for (const i of order) {
    const { el, pairs } = model.atoms[i]
    const [x, y] = points[i],
      r = radii[i]
    const size = Math.min(hero ? 24 : 15, r * 1.22)
    shapes.push(`<circle cx="${x}" cy="${y}" r="${r}" stroke="#808080" fill="url(#atom-${el})"/>`)
    shapes.push(
      `<text x="${x}" y="${y + size * 0.35}" font-size="${size}" fill="${symbolInk(el)}">${el}</text>`,
    )
    if (!pairs) continue
    const directions = model.bonds
      .filter((b) => b.a === i || b.b === i)
      .map((b) => {
        const [u, v] = points[b.a === i ? b.b : b.a]
        return Math.atan2(v - y, u - x)
      })
    lonePairDots(pairs, r, directions, (dx, dy) => {
      shapes.push(`<circle cx="${x + dx}" cy="${y + dy}" r="${dotRadius(r)}" fill="#808080"/>`)
    })
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-weight="600">${shapes.join('')}</svg>`
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}
