import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse, serialize } from 'parse5'
import { languages } from '../src/i18n/locales.js'
import { attributes, ignored, localizeMessage } from '../src/i18n/messages.js'

const skip = new Set(ignored.split(','))
const metadata = new Set([
  'description',
  'og:title',
  'og:description',
  'twitter:title',
  'twitter:description',
  'og:image:alt',
  'twitter:image:alt',
])

// Compile the English DOM once. Each writer closes over its original source,
// so no translation ever takes an earlier language as its input.
function compile(document) {
  const writers = []
  function slot(node, key, render) {
    const source = node[key]
    writers.push((context) => {
      node[key] = render(context, source)
    })
  }
  const translated = ({ translate }, value) => translate(value)
  function walk(node, blocked = false) {
    if (node.nodeName === '#text') {
      if (!blocked && node.value.trim()) slot(node, 'value', translated)
      return
    }
    const attrs = Object.fromEntries((node.attrs ?? []).map((attr) => [attr.name, attr]))
    const attr = (name) => attrs[name]?.value
    function set(name, render) {
      if (!attrs[name]) {
        attrs[name] = { name, value: '' }
        node.attrs.push(attrs[name])
      }
      slot(attrs[name], 'value', render)
    }
    if (node.tagName === 'html') {
      set('lang', (c) => c.code)
      set('data-locale', (c) => c.code)
      set('dir', (c) => (c.code === 'ar' ? 'rtl' : 'ltr'))
    }
    if (node.tagName === 'link' && attr('rel') === 'canonical') set('href', (c) => c.url)
    if (node.tagName === 'meta') {
      const key = attr('property') ?? attr('name')
      if (key === 'og:url') set('content', (c) => c.url)
      if (key === 'og:locale') set('content', (c) => c.og)
      if (metadata.has(key)) set('content', translated)
    }
    if (node.tagName === 'script' && attr('type') === 'application/ld+json') {
      const original = node.childNodes[0]
      const source = original.value
      writers.push(({ code, translate, route }) => {
        const data = JSON.parse(source, (key, value) => {
          if (typeof value !== 'string') return value
          if (['name', 'description', 'headline', 'text', 'knowsAbout'].includes(key))
            return translate(value)
          if (['@id', 'url', 'item', 'inDefinedTermSet'].includes(key)) return route(value)
          return value
        })
        data.inLanguage = code
        original.value = JSON.stringify(data).replaceAll('<', '\\u003c')
      })
    }
    if (node.tagName === 'a' && attrs.href) set('href', ({ route }, value) => route(value))
    if (attrs['data-profile-url']) set('data-profile-url', ({ route }, value) => route(value))
    if (node.tagName === 'option' && !attrs.value) {
      const value = node.childNodes
        .map((c) => c.value ?? '')
        .join('')
        .trim()
      node.attrs.push({ name: 'value', value })
    }
    if (attrs['data-locale-code']) slot(node.childNodes[0], 'value', (c) => c.code.toUpperCase())
    if (attrs['data-locale-name']) {
      set('lang', (c) => c.code)
      slot(node.childNodes[0], 'value', (c) => languages[c.code])
    }
    if (node.tagName === 'button' && attrs.lang)
      set('aria-pressed', (c) => String(attr('value') === c.code))
    blocked ||=
      skip.has(node.tagName) ||
      attr('translate') === 'no' ||
      attr('class')
        ?.split(' ')
        .some((cls) => skip.has('.' + cls))
    if (!blocked) for (const name of attributes) if (attrs[name]) set(name, translated)
    node.childNodes?.forEach((child) => walk(child, blocked))
    if (node.content) walk(node.content, blocked)
  }
  walk(document)
  return (context) => {
    for (const write of writers) write(context)
    return serialize(document)
  }
}

export async function localizedPages(dir, site, base) {
  const root = fileURLToPath(dir)
  const home = new URL(base.replace(/\/?$/, '/'), site)
  const files = (await readdir(root, { recursive: true })).filter((file) =>
    /(^|[\\/])index\.html$/.test(file),
  )
  const paths = new Set(
    files.map((file) => file.split(sep).join('/').slice(0, -'index.html'.length)),
  )
  const locales = await Promise.all(
    Object.keys(languages)
      .filter((code) => code !== 'en-US')
      .map(async (code) => {
        const dict = JSON.parse(await readFile(join(root, 'locales', code + '.json'), 'utf8'))
        const locale = new Intl.Locale(code).maximize()
        const cache = new Map()
        function translate(value) {
          if (!cache.has(value)) cache.set(value, localizeMessage(value, dict))
          return cache.get(value)
        }
        function route(value) {
          if (!value.startsWith(home.href) && !value.startsWith(home.pathname)) return value
          const url = new URL(value, home)
          if (url.origin !== home.origin || !url.pathname.startsWith(home.pathname)) return value
          const path = url.pathname.slice(home.pathname.length)
          if (!paths.has(path)) return value
          url.pathname = home.pathname + code + '/' + path
          return value.startsWith('/') ? url.pathname + url.search + url.hash : url.href
        }
        return { code, og: locale.language + '_' + locale.region, translate, route }
      }),
  )
  const urls = []
  for (const path of paths) {
    const render = compile(parse(await readFile(join(root, path, 'index.html'), 'utf8')))
    await Promise.all(
      locales.map(async (context) => {
        const url = new URL(context.code + '/' + path, home).href
        const folder = join(root, context.code, path)
        urls.push(url)
        await mkdir(folder, { recursive: true })
        await writeFile(join(folder, 'index.html'), render({ ...context, url }))
      }),
    )
  }
  return urls
}
