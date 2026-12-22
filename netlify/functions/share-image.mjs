import sharp from 'sharp'
import { readFile } from 'node:fs/promises'
import { subjectOf, escapeMarkup } from '../subject.js'

// Swap the placeholder artwork at this path when the final logo arrives.
const logoPath = 'public/icon-192.png'
export default async function card(request) {
  const subject = subjectOf(new URL(request.url)) || 'ChemistrySonify'
  const lines =
    Array.from(subject)
      .join('')
      .match(/.{1,30}/gu) || []
  const size =
    lines.length === 1 ? Math.min(120, Math.floor(1020 / Math.max(1, subject.length))) : 36
  const text = lines
    .map(
      (line, i) =>
        '<text x="74" y="' +
        (350 + (i - (lines.length - 1) / 2) * 62) +
        '" fill="#ffffff" font-size="' +
        size +
        '" font-weight="bold">' +
        escapeMarkup(line) +
        '</text>',
    )
    .join('')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" font-family="sans-serif"><rect width="1200" height="630" fill="#090b0d"/><text x="173" y="118" font-size="40" fill="#46d9c2">ChemistrySonify</text>' +
    text +
    '<text x="76" y="558" fill="#a8b6ba" font-size="32">Turn chemistry into sound</text></svg>'
  const logo = await sharp(await readFile(logoPath))
    .resize(72, 72)
    .png()
    .toBuffer()
  const png = await sharp(new TextEncoder().encode(svg))
    .composite([{ input: logo, top: 66, left: 74 }])
    .png()
    .toBuffer()
  return new Response(png, {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' },
  })
}
