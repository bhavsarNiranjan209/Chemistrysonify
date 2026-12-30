import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, sep } from 'node:path'
import { parse } from 'parse5'
import { siteConfig } from '../site.config.js'
import { languages } from '../src/i18n/locales.js'
import { localizeMessage, normalize } from '../src/i18n/messages.js'

const root = process.env.QA_DIST || 'dist'
const home = new URL((process.env.BASE_PATH || '/').replace(/\/?$/, '/'), siteConfig.siteUrl)
const files = readdirSync(root, { recursive: true }).filter((file) => file.endsWith('.html'))
const paths = new Set(
  files.map((file) =>
    file
      .split(sep)
      .join('/')
      .replace(/index\.html$/, ''),
  ),
)
const absolute = (p) => new URL(p, home).href
const codes = Object.keys(languages)
const sources = [...paths].filter(
  (path) => !codes.includes(path.split('/')[0]) && path !== '404.html',
)
const prefix = (code) => (code === 'en-US' ? '' : code + '/')
assert.equal(files.length, sources.length * codes.length + 1)
const read = (file) => readFileSync(join(root, file), 'utf8')
const content = (node) =>
  node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(content).join('')
const text = (node) => normalize(content(node))
const failures = new Set()
const check = (ok, message) => {
  if (!ok) failures.add(message)
}
const types = new Map()
const sourceStrings = new Map()
const targets = new Map()
const graph = new Map()
const anchors = new Set()
const links = new Set()
let alternatives = 0
function audit(path, source, code, dict, unique) {
  const url = absolute(path)
  const indexable = source !== '404.html'
  const doc = parse(read(indexable ? path + 'index.html' : path))
  const tags = {}
  function walk(node) {
    if (node.tagName) {
      node.props = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]))
      ;(tags[node.tagName] ??= []).push(node)
    }
    node.childNodes?.forEach(walk)
  }
  walk(doc)
  function one(name, test = () => true) {
    const found = (tags[name] ?? []).filter(test)
    assert.equal(found.length, 1, path + ' ' + name + ' ' + test)
    return found[0]
  }
  const meta = (name) =>
    one('meta', (node) => (node.props.property ?? node.props.name) === name).props.content
  const html = one('html').props
  const page = [text(one('title')), meta('description'), text(one('h1'))]
  const expect = (ok, label) => check(ok, path + ' ' + label)
  expect(
    html.lang === code && html['data-theme'] === 'dark' && (html.dir === 'rtl') === (code === 'ar'),
    'language/direction/theme',
  )
  expect(one('main').props.id === 'main', 'landmark')
  for (const [i, value] of page.entries()) {
    expect(
      value && !value.includes('undefined') && !value.includes('�'),
      'invalid title, description or h1',
    )
    expect(!unique[i].has(value), 'duplicate ' + ['title', 'description', 'h1'][i] + ' ' + value)
    unique[i].add(value)
  }
  if (code === 'en-US') sourceStrings.set(source, page)
  else
    for (const i of [0, 1]) {
      const localized = localizeMessage(sourceStrings.get(source)[i], dict)
      expect(page[i] === localized, 'localized metadata ' + i)
    }
  expect(one('link', (n) => n.props.rel === 'canonical').props.href === url, 'canonical')
  expect(meta('robots').startsWith(indexable ? 'index,follow' : 'noindex,follow'), 'robots')
  const alt = tags.link.filter((n) => n.props.hreflang)
  expect(alt.length === (indexable ? codes.length + 1 : 0), 'alternate count')
  if (indexable)
    for (const language of [...codes, 'x-default']) {
      const target = prefix(language === 'x-default' ? 'en-US' : language) + source
      const link = alt.find((n) => n.props.hreflang === language)?.props
      expect(
        link?.rel === 'alternate' && link.href === absolute(target) && paths.has(target),
        'alternate ' + language,
      )
      alternatives++
    }
  expect(
    meta('og:url') === url && meta('og:type') && meta('og:site_name') === 'ChemistrySonify',
    'Open Graph',
  )
  expect(meta('twitter:card') === 'summary_large_image', 'Twitter card')
  for (const property of ['og:', 'twitter:']) {
    expect(
      meta(property + 'title') === page[0] && meta(property + 'description') === page[1],
      'social metadata',
    )
    const asset = meta(property + 'image')
    expect(
      asset.startsWith(home.href) &&
        existsSync(join(root, asset.slice(home.href.length))) &&
        meta(property + 'image:alt')?.trim(),
      'social image',
    )
  }
  for (const image of tags.img ?? [])
    expect('alt' in image.props && image.props.width && image.props.height, 'image alt/size')
  const data = JSON.parse(content(one('script', (n) => n.props.type === 'application/ld+json')))
  expect(
    data['@context'] === 'https://schema.org' &&
      data.url === url &&
      data.name === page[0] &&
      data.description === page[1] &&
      data.inLanguage === code,
    'schema identity',
  )
  expect(
    data.isPartOf['@type'] === 'WebSite' && data.isPartOf.publisher['@type'] === 'Organization',
    'publisher',
  )
  expect(!/aggregateRating|ratingValue/.test(JSON.stringify(data)), 'ratings')
  const crumbs = data.breadcrumb.itemListElement
  expect(data.breadcrumb['@type'] === 'BreadcrumbList' && crumbs.at(-1).item === url, 'breadcrumb')
  expect(
    crumbs.every(
      (item, i) =>
        item.position === i + 1 &&
        item.name &&
        item.item.startsWith(home.href) &&
        paths.has(item.item.slice(home.href.length)),
    ),
    'breadcrumb hierarchy',
  )
  const entity = data.mainEntity
  if (source === 'create/') expect(entity['@type'].includes('SoftwareApplication'), 'application')
  if (/^elements\/.+\/$/.test(source))
    expect(
      entity['@type'] === 'DefinedTerm' &&
        page[2].includes('(' + entity.termCode + ')') &&
        entity.sameAs.startsWith('https://pubchem.ncbi.nlm.nih.gov/element/'),
      'element',
    )
  if (/^scientists\/.+\/$/.test(source))
    expect(
      data['@type'] === 'ProfilePage' &&
        entity['@type'] === 'Person' &&
        entity.name === page[2] &&
        entity.description === page[1],
      'person',
    )
  if (source === 'faq/') {
    expect(data['@type'] === 'FAQPage' && entity.length === tags.details.length, 'FAQ count')
    tags.details.forEach((node, i) => {
      const child = (tag) => text(node.childNodes.find((n) => n.tagName === tag))
      expect(
        entity[i]?.name === child('summary') && entity[i].acceptedAnswer.text === child('p'),
        'FAQ answer ' + i,
      )
    })
  }
  const counts = { 'elements/': 118, 'scientists/': 100, 'molecules/': 103, 'reactions/': 30 }
  if (counts[source]) {
    expect(
      entity['@type'] === 'ItemList' &&
        entity.numberOfItems === counts[source] &&
        entity.itemListElement.length === counts[source],
      'list',
    )
    entity.itemListElement.forEach((item, i) => {
      expect(item.position === i + 1 && item.name && item.url.startsWith(home.href), 'list entry')
      links.add(item.url)
    })
  }
  for (const type of [
    data['@type'],
    data.isPartOf['@type'],
    data.isPartOf.publisher['@type'],
    data.breadcrumb['@type'],
    ...[entity?.['@type']].flat().filter(Boolean),
  ])
    types.set(type, (types.get(type) ?? 0) + 1)
  const ids = new Set(
    Object.values(tags)
      .flat()
      .map((n) => n.props.id)
      .filter(Boolean),
  )
  targets.set(url, ids)
  const outgoing = new Set()
  graph.set(path, outgoing)
  for (const a of tags.a ?? []) {
    const href = a.props.href
    if (!href || !href.startsWith('/')) continue
    const dest = new URL(href, home)
    expect(dest.pathname.startsWith(home.pathname), 'base ' + href)
    if (!dest.pathname.endsWith('/')) continue
    const relative = dest.pathname.slice(home.pathname.length)
    if (relative !== path) outgoing.add(relative)
    expect(relative.startsWith(prefix(code)) && paths.has(relative), 'internal link ' + href)
    if (dest.hash && !relative.endsWith('library/')) anchors.add(absolute(relative) + dest.hash)
  }
  expect(outgoing.size > 0, 'internal navigation')
}
for (const code of codes) {
  const dictionary = code === 'en-US' ? {} : JSON.parse(read('locales/' + code + '.json'))
  const seen = [new Set(), new Set(), new Set()]
  for (const source of sources) audit(prefix(code) + source, source, code, dictionary, seen)
  if (code === 'en-US') audit('404.html', '404.html', code, dictionary, seen)
}
// Walk real links from each language home. A sitemap entry alone can't make a page reachable here.
for (const code of codes) {
  const reachable = new Set([prefix(code)])
  for (const path of reachable) for (const target of graph.get(path) ?? []) reachable.add(target)
  for (const source of sources)
    check(reachable.has(prefix(code) + source), 'orphan ' + prefix(code) + source)
}
const map = readFileSync('docs/KEYWORD_MAP.md', 'utf8')
const keywords = [...map.matchAll(/\x60(\/[^\x60]*)\x60/g)].map((m) => m[1].slice(1))
assert.equal(keywords.length, 379)
for (const dest of [...anchors, ...links, ...keywords.map(absolute)]) {
  const [target, id] = dest.split('#')
  check(targets.has(target) && (!id || targets.get(target).has(id)), 'broken target ' + dest)
}
const locations = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
const index = read('sitemap-index.xml')
assert.equal(index, read('sitemap.xml'))
const listed = locations(index).flatMap((url) => {
  assert.ok(url.startsWith(home.href))
  return locations(read(url.slice(home.href.length)))
})
assert.deepEqual(
  listed.sort(),
  [...paths]
    .filter((p) => p !== '404.html')
    .map(absolute)
    .sort(),
)
assert.equal(
  read('robots.txt').trim(),
  'User-agent: *\nAllow: /\nSitemap: ' + absolute('sitemap-index.xml'),
)
console.log({
  documents: files.length,
  locales: codes.length,
  alternates: alternatives,
  sitemap: listed.length,
  keywords: keywords.length,
  schema: Object.fromEntries(types),
  errors: failures.size,
})
if (failures.size) {
  console.error([...failures].slice(0, 25))
  throw Error('SEO validation failed')
}
