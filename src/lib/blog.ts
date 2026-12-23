import { z } from 'astro/zod'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const author = 'NiJo Bros'
export const sourceDir = join(process.cwd(), 'src/content/blog')
const label = z.string().trim().min(1).max(60)
const text = z.string().trim().min(1)
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const publication = z.object({
  draft: z.boolean().default(true),
  publishAt: z.iso.datetime({ offset: true }).refine((d) => Number.isFinite(Date.parse(d))),
})
export const postSchema = publication.extend({
  title: text.max(105),
  hook: text.max(200),
  excerpt: text.max(240),
  category: label,
  tags: z.array(label).min(1).max(10),
  cover: z.object({ file: z.string().regex(/^[a-z0-9-]+\.(webp|png|jpe?g)$/), alt: text.max(200) }),
  formula: text.optional(),
  identity: text.optional(),
  sections: z.array(z.object({ heading: text, paragraphs: z.array(text).min(1) })).min(1),
})
export type Story = { id: string; data: z.infer<typeof postSchema> }

// Filter once when Astro builds the content store. Every view reads the same snapshot.
export function published(source: unknown, now: number) {
  const { draft, publishAt } = publication.parse(source)
  return !draft && Date.parse(publishAt) <= now
}
export function loadPosts(dir = sourceDir, now = Date.now()) {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .flatMap((file) => {
      const raw: unknown = JSON.parse(readFileSync(join(dir, file), 'utf8'))
      if (!published(raw, now)) return []
      const id = slug.parse(file.slice(0, -5))
      const data = postSchema.parse(raw)
      if (!existsSync(join(dir, 'covers', data.cover.file)))
        throw new Error('Missing cover for ' + id)
      return [{ ...data, id }]
    })
}
export function newest(a: Story, b: Story) {
  return Date.parse(b.data.publishAt) - Date.parse(a.data.publishAt) || a.id.localeCompare(b.id)
}
export function related(post: Story, posts: Story[]) {
  const score = (item: Story) =>
    Number(item.data.category === post.data.category) * 2 +
    item.data.tags.filter((t) => post.data.tags.includes(t)).length
  return posts
    .filter((item) => item.id !== post.id && score(item) > 0)
    .sort((a, b) => score(b) - score(a) || newest(a, b))
    .slice(0, 3)
}
export function minutes(post: Story) {
  const body = [
    post.data.hook,
    ...post.data.sections.flatMap((s) => [s.heading, ...s.paragraphs]),
  ].join(' ')
  let count = 0
  for (const segment of new Intl.Segmenter('en', { granularity: 'word' }).segment(body))
    if (segment.isWordLike) count++
  return Math.max(1, Math.ceil(count / 200))
}

const escapeXML = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
export function rss(posts: Story[], index: URL) {
  const url = escapeXML(index.href)
  const items = [...posts].sort(newest).map(({ id, data }) => {
    const link = escapeXML(new URL(id + '/', index).href)
    const terms = [data.category, ...data.tags]
      .map((t) => '<category>' + escapeXML(t) + '</category>')
      .join('')
    return (
      '<item><title>' +
      escapeXML(data.title) +
      '</title><link>' +
      link +
      '</link><guid>' +
      link +
      '</guid><pubDate>' +
      new Date(data.publishAt).toUTCString() +
      '</pubDate><dc:creator>' +
      author +
      '</dc:creator><description>' +
      escapeXML(data.excerpt) +
      '</description><media:thumbnail url="' +
      link +
      'cover.webp"/>' +
      terms +
      '</item>'
    )
  })
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/"><channel><title>ChemistrySonify Blog</title><link>' +
    url +
    '</link><atom:link href="' +
    url +
    'rss.xml" rel="self" type="application/rss+xml"/><description>Stories about chemistry and sound by NiJo Bros.</description>' +
    items.join('') +
    '</channel></rss>'
  )
}
