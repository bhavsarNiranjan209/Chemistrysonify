import { test } from 'node:test'
import assert from 'node:assert/strict'

import { parse } from 'parse5'
import preview from '../netlify/edge-functions/share-preview.js'
import card from '../netlify/functions/share-image.mjs'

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
    const response = await preview(new Request(url), { next })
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
    const png = Buffer.from(await (await card(new Request(meta['og:image']))).arrayBuffer())
    assert.equal(png.toString('ascii', 1, 4), 'PNG')
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630])
  }
  assert.equal(
    await (await preview(new Request('https://example.org/create/'), { next })).text(),
    source,
  )
})
