import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parse } from 'parse5'
import { initWasm } from '@resvg/resvg-wasm'
import sharp from 'sharp'
import { onRequest as preview } from '../functions/create.ts'
import { shareImage } from '../src/lib/share-card.ts'
import { subjectOf } from '../src/lib/share-subject.ts'

await initWasm(await readFile(new URL(import.meta.resolve('@resvg/resvg-wasm/index_bg.wasm'))))
const assets = {
  async fetch(url) {
    assert.equal(url.origin, 'https://example.org')
    return new Response(await readFile(new URL('../public' + url.pathname, import.meta.url)))
  },
}

test('shared Create links return formula-specific social metadata without JavaScript', async () => {
  const source =
    '<html><head><title>Studio</title>' +
    [
      'og:title',
      'twitter:title',
      'og:description',
      'twitter:description',
      'og:image:alt',
      'twitter:image:alt',
      'og:image',
      'twitter:image',
      'og:url',
    ]
      .map((field) => '<meta property="' + field + '" content="default">')
      .join('') +
    '</head></html>'
  const next = async () => new Response(source, { headers: { 'content-type': 'text/html' } })
  for (const subject of [
    'H2O · Water',
    'Fe · Iron',
    '2H2 + O2 → 2H2O',
    '<img src=x onerror="alert(1)"> & $&',
  ]) {
    const url = new URL('https://example.org/create/?q=H2O')
    url.searchParams.set('subject', subject)
    const response = await preview({ request: new Request(url), next })
    const doc = parse(await response.text())
    const head = doc.childNodes
      .find((n) => n.tagName === 'html')
      .childNodes.find((n) => n.tagName === 'head')
    const meta = Object.fromEntries(
      head.childNodes
        .filter((n) => n.tagName === 'meta')
        .map((n) => {
          const a = Object.fromEntries(n.attrs.map(({ name, value }) => [name, value]))
          return [a.property || a.name, a.content]
        }),
    )
    for (const key of [
      'og:title',
      'twitter:title',
      'og:description',
      'twitter:description',
      'og:image:alt',
      'twitter:image:alt',
    ])
      assert.ok(meta[key].includes(subject), key)
    assert.equal(meta['og:url'], url.href)
    assert.equal(meta['og:image'], meta['twitter:image'])
    assert.equal(new URL(meta['og:image']).searchParams.get('subject'), subject)
    assert.equal(new URL(meta['og:image']).pathname, '/share-image')
    assert.equal(response.headers.get('cache-control'), 'private, no-store')
    const card = await shareImage(new Request(meta['og:image']), assets)
    assert.equal(card.headers.get('content-type'), 'image/png')
    assert.equal(card.headers.get('cache-control'), 'public, max-age=86400')
    const png = Buffer.from(await card.arrayBuffer())
    assert.equal(png.toString('ascii', 1, 4), 'PNG')
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630])
  }
  assert.equal(
    await (await preview({ request: new Request('https://example.org/create/'), next })).text(),
    source,
  )
})

test('preview metadata uses the same cleaned, bounded subject as the PNG', () => {
  for (const [query, expected] of [
    ['subject=Water&q=H2O&el=Fe&els=O,H', 'Water'],
    ['subject=&q=H2O&el=Fe&els=O,H', 'H2O'],
    ['el=Fe&els=O,H', 'Fe'],
    ['els=O,H', 'O,H'],
    ['q=++H2O%00%0A%E2%80%8B+++Water++', 'H2O Water'],
    ['subject=' + 'x'.repeat(150), 'x'.repeat(120)],
    ['view=3d', ''],
  ])
    assert.equal(subjectOf(new URL('https://example.org/create/?' + query)), expected)
})

test('Pages passes through plain requests, non-HTML, redirects and errors', async () => {
  for (const [query, method, status, type] of [
    ['', 'GET', 200, 'text/html'],
    ['?q=O2', 'HEAD', 200, 'text/html'],
    ['?q=O2', 'POST', 200, 'text/html'],
    ['?q=O2', 'GET', 301, 'text/html'],
    ['?q=O2', 'GET', 404, 'text/html'],
    ['?q=O2', 'GET', 200, 'application/json'],
  ]) {
    const request = new Request('https://example.org/create/' + query, { method })
    const original = new Response(null, { status, headers: { 'content-type': type } })
    assert.equal(await preview({ request, next: async () => original }), original)
  }
})

test('Pages preserves security headers and drops stale entity headers', async () => {
  const response = await preview({
    request: new Request('https://example.org/create/?q=H2O'),
    next: async () =>
      new Response(
        '<title>Original</title><meta name="description" content="Original"><body>Same</body>',
        {
          headers: {
            'content-type': 'text/html;charset=utf-8',
            'content-security-policy': "default-src 'self'",
            'content-length': '100',
            'content-encoding': 'gzip',
            etag: '"old"',
          },
        },
      ),
  })
  for (const key of ['etag', 'content-encoding', 'content-length'])
    assert.equal(response.headers.has(key), false)
  assert.equal(response.headers.get('content-security-policy'), "default-src 'self'")
  assert.equal(
    await response.text(),
    '<title>H2O · ChemistrySonify</title><meta name="description" content="H2O · Turn chemistry into sound."><body>Same</body>',
  )
})

test('share cards draw the logo and distinct chemistry and localized subjects on dark pixels', async () => {
  const subjects = new Set()
  for (const subject of ['', 'O₂', 'H₂O', '⇌', '水', '酸素', '산소', 'الماء']) {
    const url = new URL('https://example.org/share-image')
    url.searchParams.set('subject', subject)
    const response = await shareImage(new Request(url), assets)
    const png = sharp(Buffer.from(await response.arrayBuffer())).removeAlpha()
    const corner = await png
      .clone()
      .extract({ left: 0, top: 0, width: 1, height: 1 })
      .raw()
      .toBuffer()
    assert.deepEqual([...corner], [8, 8, 8])
    const logo = await png
      .clone()
      .extract({ left: 74, top: 54, width: 96, height: 96 })
      .raw()
      .toBuffer()
    assert.ok(logo.some((n) => n > 100))
    const center = png.clone().extract({ left: 74, top: 185, width: 1090, height: 265 })
    assert.ok(
      (await center.clone().raw().toBuffer()).some((n) => n > 200),
      subject,
    )
    subjects.add((await center.resize(64).png().toBuffer()).toString('base64'))
  }
  assert.equal(subjects.size, 8)
})
