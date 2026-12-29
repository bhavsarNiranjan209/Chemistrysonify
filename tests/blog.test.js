import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  loadPosts,
  minutes,
  newest,
  paragraphParts,
  postSchema,
  published,
  related,
  rss,
} from '../src/lib/blog.ts'

test('story links use local paths and leave unsupported markup as text', () => {
  const plain = '[Elsewhere](https://example.com/) and <img>'
  assert.deepEqual(
    paragraphParts('Try [Create](create/?q=Co&mode=walk) or [FAQ](faq/). ' + plain),
    [
      { label: 'Try ' },
      { label: 'Create', path: 'create/?q=Co&mode=walk' },
      { label: ' or ' },
      { label: 'FAQ', path: 'faq/' },
      { label: '. ' + plain },
    ],
  )
})

test('January 2027 stories enter the catalogue and feed one at a time at 09:00 IST', () => {
  const schedule = [
    [15, 'what-does-water-sound-like'],
    [16, 'chemistry-sonification-explained'],
    [19, 'what-does-oxygen-sound-like'],
    [23, 'hearing-the-periodic-table'],
  ]
  const index = new URL('https://example.test/blog/')
  for (const [day, id] of schedule) {
    const instant = Date.UTC(2027, 0, day, 3, 30)
    for (const now of [instant - 1, instant]) {
      const posts = loadPosts(undefined, now).map(({ id, ...data }) => ({ id, data }))
      const feed = rss(posts, index)
      for (const [date, slug] of schedule) {
        const due = date < day || (date === day && now === instant)
        assert.equal(
          posts.some((post) => post.id === slug),
          due,
          slug,
        )
        assert.equal(feed.includes(index.href + slug + '/'), due, slug)
      }
      if (now < instant) continue
      const { data } = posts.find((post) => post.id === id)
      assert.ok(data.faq?.length)
      const parts = data.sections.flatMap((section) => section.paragraphs.flatMap(paragraphParts))
      const pages = new Set(parts.filter((p) => p.path).map((p) => p.path.split('/')[0]))
      assert.deepEqual(
        pages,
        new Set(['create', 'library', 'scientists', 'elements', 'faq', 'how-it-works']),
      )
      const body = data.sections
        .flatMap((section) => section.paragraphs)
        .map((p) =>
          paragraphParts(p)
            .map((part) => part.label)
            .join(''),
        )
        .join(' ')
      assert.ok(body.split(/\s+/).length >= 2500, id)
    }
  }
})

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
  assert.doesNotMatch(xml, /dc:creator|NiJo Bros/)
  assert.ok(xml.includes(new Date(when).toUTCString()))
})
