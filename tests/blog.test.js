import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { author, minutes, newest, postSchema, published, related, rss } from '../src/lib/blog.ts'

const template = JSON.parse(readFileSync(new URL('../docs/blog-draft.json', import.meta.url)))
const when = Date.parse(template.publishAt)
test('blog is opt-in and cannot publish before its instant', () => {
  assert.equal(template.draft, true)
  assert.equal(published(template, when + 1), false)
  const { draft, ...noFlag } = template
  assert.equal(draft, true)
  assert.equal(published(noFlag, when + 1), false)
  const scheduled = { ...template, draft: false }
  assert.equal(published(scheduled, when - 1), false)
  assert.equal(published(scheduled, when), true)
  assert.equal(published(scheduled, when + 1), true)
  assert.equal(published({ ...scheduled, publishAt: new Date(when).toISOString() }, when), true)
  for (const publishAt of ['later', '2027-02-30T02:00:00Z', '2027-02-02T02:00:00'])
    assert.throws(() => published({ draft: false, publishAt }, when))
})
test('publication fields, descriptive cover and reading time', () => {
  const data = postSchema.parse(template)
  assert.equal(author, 'NiJo Bros')
  for (const field of ['title', 'excerpt', 'hook', 'category', 'tags', 'cover', 'sections'])
    assert.equal(postSchema.safeParse({ ...data, [field]: undefined }).success, false)
  assert.equal(
    postSchema.safeParse({ ...data, cover: { file: '../asset.webp', alt: 'Description' } }).success,
    false,
  )
  assert.equal(minutes({ id: 'a', data }), 1)
  data.sections[0].paragraphs = ['word '.repeat(205)]
  assert.equal(minutes({ id: 'a', data }), 2)
})
test('related posts use shared topics, omit the current item and break ties by date', () => {
  const item = (id, category, tags, offset) => ({
    id,
    data: { ...template, category, tags, publishAt: new Date(when + offset).toISOString() },
  })
  const a = item('a', 'X', ['t'], 0)
  const options = [
    a,
    item('b', 'X', ['t'], 1),
    item('c', 'Y', ['t'], 3),
    item('d', 'Y', ['z'], 4),
    item('e', 'Y', ['t'], 5),
    item('f', 'Y', ['t'], 6),
  ]
  assert.deepEqual(
    related(a, options).map((p) => p.id),
    ['b', 'f', 'e'],
  )
  assert.equal([...options].sort(newest)[0].id, 'f')
})
test('the feed supports an empty catalogue, escapes markup and keeps deployment prefixes', () => {
  const url = new URL('https://example.test/base/blog/')
  assert.doesNotMatch(rss([], url), /<item>/)
  const xml = rss([{ id: 'a', data: { ...template, draft: false, title: '<A> & B' } }], url)
  assert.match(xml, /&lt;A&gt; &amp; B/)
  assert.ok(xml.includes('https://example.test/base/blog/a/cover.webp'))
  assert.ok(xml.includes('<dc:creator>NiJo Bros</dc:creator>'))
  assert.ok(xml.includes(new Date(when).toUTCString()))
})
