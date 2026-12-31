import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import sharp from 'sharp'

const asset = (file) => readFile(new URL('../public/' + file, import.meta.url))

test('Tab, touch, install and social images have the advertised dimensions and a dark field', async () => {
  const manifest = JSON.parse(await asset('manifest.webmanifest'))
  const sizes = [
    ['favicon-16x16.png', 16],
    ['favicon-32x32.png', 32],
    ['apple-touch-icon.png', 180],
    ...manifest.icons.map(({ src, sizes }) => [src, parseInt(sizes, 10)]),
    ['og-image.png', 1200, 630],
  ]
  for (const [file, width, height = width] of sizes) {
    const { data, info } = await sharp(await asset(file))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    assert.deepEqual([info.width, info.height], [width, height], file)
    assert.deepEqual([...data.subarray(0, 4)], [8, 8, 8, 255], file)
    let white = false
    let teal = false
    for (let i = 0; i < data.length; i += 4) {
      white ||= Math.min(data[i], data[i + 1], data[i + 2]) > 160
      teal ||= data[i + 1] - data[i] > 45 && data[i + 2] - data[i] > 40
    }
    assert.ok(white && teal, file + ' is missing the flask or waves')
  }
})

test('The ICO fallback contains both tab sizes', async () => {
  const ico = await asset('favicon.ico')
  assert.deepEqual([...ico.subarray(0, 6)], [0, 0, 1, 0, 2, 0])
  for (const [i, size] of [16, 32].entries()) {
    const entry = 6 + i * 16
    const bytes = ico.readUInt32LE(entry + 8)
    const start = ico.readUInt32LE(entry + 12)
    assert.deepEqual([ico[entry], ico[entry + 1]], [size, size])
    assert.ok(
      ico
        .subarray(start, start + bytes)
        .equals(await asset('favicon-' + size + 'x' + size + '.png')),
    )
  }
})
