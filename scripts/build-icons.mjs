import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const asset = (file) => new URL('../public/' + file, import.meta.url)
const logo = await readFile(asset('logo.svg'), 'utf8')

// The 16px version has less than a fifth of a pixel per original stroke.
// Thicken the same contours for the tab strip, leaving the large artwork alone.
function compact(size) {
  return logo
    .replace(
      '<g id="waves">',
      '<g id="waves" stroke="#2bb1a4" stroke-linejoin="round" stroke-width="' +
        (size === 16 ? 31 : 18) +
        '">',
    )
    .replace('stroke-width="14.2"', 'stroke-width="' + (size === 16 ? 61 : 39) + '"')
    .replace('<g fill="#2bb1a4">', '<g fill="#2bb1a4" stroke="#2bb1a4" stroke-width="12">')
}

function raster(svg, size) {
  return sharp(Buffer.from(svg), { density: 144 }).resize(size, size).png().toBuffer()
}

await writeFile(asset('favicon.svg'), compact(32))
const icons = []
for (const size of [16, 32, 180, 192, 512]) {
  const png = await raster(size <= 32 ? compact(size) : logo, size)
  const file =
    size === 180 ? 'apple-touch-icon' : size <= 32 ? 'favicon-' + size + 'x' + size : 'icon-' + size
  await writeFile(asset(file + '.png'), png)
  if (size <= 32) icons.push({ size, png })
}

// Legacy browsers request /favicon.ico directly. Reuse the two PNGs verbatim.
const directory = Buffer.alloc(6 + 16 * icons.length)
directory.writeUInt16LE(1, 2)
directory.writeUInt16LE(icons.length, 4)
let offset = directory.length
for (const [i, { size, png }] of icons.entries()) {
  const pos = 6 + 16 * i
  directory[pos] = directory[pos + 1] = size
  directory.writeUInt16LE(1, pos + 4)
  directory.writeUInt16LE(32, pos + 6)
  directory.writeUInt32LE(png.length, pos + 8)
  directory.writeUInt32LE(offset, pos + 12)
  offset += png.length
}
await writeFile(asset('favicon.ico'), Buffer.concat([directory, ...icons.map(({ png }) => png)]))

const card = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">' +
    '<rect width="1200" height="630" fill="#080808"/>' +
    '<text x="600" y="551" text-anchor="middle" font-family="Arial, sans-serif" font-size="74" font-weight="bold" letter-spacing="-3" fill="#fafafa">Chemistry<tspan fill="#46d9c2">Sonify</tspan></text></svg>',
)
await sharp(card)
  .composite([{ input: await raster(logo, 416), left: 392, top: 50 }])
  .png()
  .toFile(fileURLToPath(asset('og-image.png')))
