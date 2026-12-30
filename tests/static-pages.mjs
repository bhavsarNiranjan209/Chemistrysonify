import { readRules, headersAt } from './host-headers.mjs'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readdir, mkdir, readFile, writeFile } from 'node:fs/promises'
import { extname, join, relative, resolve, sep } from 'node:path'
import { preview } from 'astro'
import { chromium } from 'playwright-core'
import { languages } from '../src/i18n/locales.js'
import { siteConfig } from '../site.config.js'

const dist = resolve(process.env.QA_DIST || 'dist')
const prefix = '/' + (process.env.BASE_PATH || '/').split('/').filter(Boolean).join('/')
const basePath = prefix === '/' ? '/' : prefix + '/'
const production = process.env.SITE_URL || siteConfig.siteUrl
const evidence = resolve(
  '.qa/static-pages',
  basePath.split('/').filter(Boolean).join('-') || 'root',
)
const references = resolve('.qa/phase2-reference')
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
  '.woff2': 'font/woff2',
}

async function documents(dir) {
  const paths = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) paths.push(...(await documents(path)))
    else if (entry.name.endsWith('.html')) paths.push(relative(dist, path).split(sep).join('/'))
  }
  return paths.sort()
}

function staticServer(rules) {
  return createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      if (!path.startsWith(basePath)) throw Error('Unmatched path')
      const tail = path.slice(basePath.length)
      const file = resolve(dist, tail + (path.endsWith('/') ? 'index.html' : ''))
      if (!file.startsWith(dist + sep)) throw Error('Unmatched path')
      const contents = await readFile(file)
      res.writeHead(200, {
        'Content-Type': mime[extname(file)] || 'application/octet-stream',
        ...headersAt(path, rules),
      })
      res.end(contents)
    } catch {
      res.writeHead(404, { 'Content-Type': mime['.html'], ...headersAt('/404.html', rules) })
      res.end(await readFile(join(dist, '404.html')))
    }
  })
}

const paths = (await documents(dist)).map((file) => file.replace(/(^|\/)index\.html$/, '$1'))
for (const path of [
  '',
  'create/',
  'library/',
  'how-it-works/',
  'about/',
  'blog/',
  'faq/',
  'contact/',
  'privacy/',
  'terms/',
  'support/',
  '404.html',
  'discover/',
  'scientists/',
  'elements/',
]) {
  assert.ok(paths.includes(path), 'Missing route ' + basePath + path)
}
assert.equal(
  paths.filter((path) => /^scientists\/[^/]+\/$/.test(path)).length,
  100,
  'Scientist routes',
)
assert.equal(paths.filter((path) => /^elements\/[^/]+\/$/.test(path)).length, 118, 'Element routes')
assert.ok(!paths.some((path) => /(^|\/)3d\/$/.test(path)))
const redirects = await readFile(join(dist, '_redirects'), 'utf8')
for (const code of Object.keys(languages)) {
  const root = basePath + (code === 'en-US' ? '' : code + '/')
  assert.ok(redirects.includes(root + '3d/ ' + root + 'create/ 301'))
}
const sitemapLocations = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
const indexUrl = new URL(basePath + 'sitemap-index.xml', production)
const robots = await readFile(join(dist, 'robots.txt'), 'utf8')
assert.ok(robots.includes('Sitemap: ' + indexUrl.href))
const sitemapIndex = await readFile(join(dist, 'sitemap-index.xml'), 'utf8')
assert.equal(await readFile(join(dist, 'sitemap.xml'), 'utf8'), sitemapIndex)
const sitemaps = sitemapLocations(sitemapIndex)
assert.ok(sitemaps.length)
const listed = []
for (const url of sitemaps) {
  const part = new URL(url)
  assert.equal(part.origin, indexUrl.origin)
  assert.ok(part.pathname.startsWith(basePath))
  listed.push(
    ...sitemapLocations(await readFile(join(dist, part.pathname.slice(basePath.length)), 'utf8')),
  )
}
assert.deepEqual(
  listed.sort(),
  paths
    .filter((p) => p !== '404.html')
    .map((p) => new URL(basePath + p, production).href)
    .sort(),
)
// Exercise Astro itself. The static test server below always serves our custom fallback.
const app = await preview({
  server: { host: '127.0.0.1', port: 0 },
  outDir: dist,
  logLevel: 'error',
})
try {
  const expected = await readFile(join(dist, '404.html'), 'utf8')
  for (const path of [
    '404',
    '404/',
    'unknown-page',
    'unknown-page/',
    'elements/no-such-element/',
    'missing.html',
  ]) {
    const response = await fetch('http://127.0.0.1:' + app.port + basePath + path, {
      headers: { Accept: 'text/html' },
    })
    if (!path.startsWith('404')) assert.equal(response.status, 404, path)
    assert.ok((await response.text()) === expected, 'Expected custom 404 for ' + path)
  }
} finally {
  await app.stop()
}

const server = staticServer(readRules(await readFile(join(dist, '_headers'), 'utf8')))
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const origin = 'http://127.0.0.1:' + server.address().port
const base = origin + basePath
// Every URL is audited in tests/seo.mjs. In Chrome keep both preference passes
// for every original page and also run every template in each localized mobile UI.
// ALL_LOCALES=1 additionally exercises all translations of each individual record.
const sourcePaths = paths.filter((path) => !Object.hasOwn(languages, path.split('/')[0]))
const templates = paths.filter((path) => {
  const [code, section, id] = path.split('/')
  if (!Object.hasOwn(languages, code)) return false
  return (
    !id ||
    !['elements', 'scientists'].includes(section) ||
    id === 'pr' ||
    id === 'antoine-lavoisier'
  )
})
const failures = []
const results = []
const comparisons = []
const byteLengths = new Map()
const checkedAt = new Date().toISOString()
let browser

async function assetBytes(url) {
  const parsed = new URL(url)
  assert.equal(parsed.origin, origin, 'Unexpected external script')
  assert.ok(parsed.pathname.startsWith(basePath), 'Script escaped the deployment base')
  if (!byteLengths.has(url)) {
    const filename = resolve(dist, decodeURIComponent(parsed.pathname.slice(basePath.length)))
    assert.ok(filename.startsWith(dist + sep), 'Script outside the build')
    byteLengths.set(url, (await readFile(filename)).length)
  }
  return byteLengths.get(url)
}

// Compute image differences on decoded pixels. Per-channel tolerance suppresses
// small text rasterization variations. A result is evidence for visual review.
async function compareImage(page, name, screenshot) {
  let reference
  try {
    reference = await readFile(join(references, name + '.png'))
  } catch (error) {
    if (error.code === 'ENOENT') return
    throw error
  }
  const result = await page.evaluate(
    async ([a, b]) => {
      async function load(encoded) {
        return createImageBitmap(
          new Blob([Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))], { type: 'image/png' }),
        )
      }
      const before = await load(a)
      const after = await load(b)
      const width = Math.min(before.width, after.width)
      const height = Math.min(before.height, after.height)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(before, 0, 0)
      const old = ctx.getImageData(0, 0, width, height).data
      ctx.drawImage(after, 0, 0)
      const diff = ctx.getImageData(0, 0, width, height)
      let changed = 0
      for (let i = 0; i < old.length; i += 4) {
        const magnitude = Math.max(
          Math.abs(old[i] - diff.data[i]),
          Math.abs(old[i + 1] - diff.data[i + 1]),
          Math.abs(old[i + 2] - diff.data[i + 2]),
        )
        if (magnitude > 20) {
          changed++
          diff.data[i] = 247
          diff.data[i + 1] = 76
          diff.data[i + 2] = 116
        } else {
          const gray = Math.round((diff.data[i] + diff.data[i + 1] + diff.data[i + 2]) / 8)
          diff.data[i] = diff.data[i + 1] = diff.data[i + 2] = gray
        }
      }
      ctx.putImageData(diff, 0, 0)
      return {
        before: [before.width, before.height],
        after: [after.width, after.height],
        changedPercent: +((100 * changed) / (width * height)).toFixed(3),
        overlay: canvas.toDataURL('image/png').split(',')[1],
      }
    },
    [reference.toString('base64'), screenshot.toString('base64')],
  )
  const { overlay, ...measurement } = result
  comparisons.push({ name, ...measurement })
  await writeFile(join(evidence, name + '-diff.png'), Buffer.from(overlay, 'base64'))
}

function captureName(path, theme) {
  const representative = new Map([
    ['', 'home'],
    ['about/', 'about'],
    ['faq/', 'faq'],
    ['library/', 'library'],
    ['create/', 'studio'],
    ['how-it-works/', 'how'],
    ['404.html', '404'],
    ['discover/', 'discover'],
    ['scientists/', 'scientists'],
    ['elements/', 'elements'],
    [paths.find((p) => /^scientists\/[^/]+\/$/.test(p)), 'scientist-detail'],
    ['elements/fe/', 'element-detail'],
  ])
  return representative.has(path) ? representative.get(path) + '-' + theme : null
}

async function inspectRoute(context, path, theme) {
  const page = await context.newPage()
  const [prefix, ...rest] = path.split('/')
  const translated = Object.hasOwn(languages, prefix)
  const route = translated ? rest.join('/') : path
  const staticContent = /^(scientists|elements|faq|molecules|reactions)\//.test(route)
  if (translated && theme === 'dark') await page.setViewportSize({ width: 390, height: 844 })
  const scripts = new Set()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('request', (req) => {
    if (req.resourceType() === 'script') scripts.add(req.url())
  })
  page.on('requestfailed', (req) =>
    errors.push('Request failed: ' + req.url() + ' ' + req.failure()?.errorText),
  )
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
  })
  try {
    // Localized reading pages have no startup fetches after load. Wait for font layout
    // explicitly instead of an extra half-second idle timer per translation.
    const response = await page.goto(base + path, {
      waitUntil: translated && staticContent ? 'load' : 'networkidle',
    })
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    assert.equal(response.status(), 200)
    const headers = await response.allHeaders()
    for (const header of [
      'content-security-policy',
      'x-content-type-options',
      'referrer-policy',
      'permissions-policy',
    ]) {
      assert.ok(headers[header], 'Missing ' + header)
    }
    assert.match(headers['content-security-policy'], /(?:default|script)-src\s/)
    const state = await page.evaluate(() => ({
      title: document.title,
      canonical: document.querySelector('link[rel="canonical"]')?.href,
      theme: document.documentElement.dataset.theme,
      scheme: getComputedStyle(document.documentElement).colorScheme,
      removed: document.querySelectorAll('#theme,a[href*="mathsonify" i]').length,
      headings: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
        .filter((el) => el.checkVisibility())
        .map((el) => ({
          level: +el.tagName[1],
          text: el.textContent.trim(),
        })),
      allH1: document.querySelectorAll('h1').length,
      overflow: document.documentElement.scrollWidth - innerWidth,
      csp: window.__qaViolations,
      inlineBytes: [...document.scripts]
        .filter(
          (script) =>
            !script.src &&
            ['', 'module', 'text/javascript', 'application/javascript'].includes(script.type),
        )
        .reduce((bytes, script) => bytes + new TextEncoder().encode(script.textContent).length, 0),
    }))
    assert.ok(state.title.trim(), 'Missing document title')
    assert.equal(state.theme, 'dark', 'Dark theme overrides old saved settings')
    assert.equal(state.scheme, 'dark')
    assert.equal(state.removed, 0)
    assert.equal(state.canonical, new URL(basePath + path, production).href, 'Canonical URL')
    assert.equal(state.allH1, 1, 'Single h1')
    assert.equal(state.headings[0]?.level, 1, 'First visible heading must be h1')
    state.headings.forEach(({ level, text }, i) => {
      assert.ok(text, 'Empty heading')
      if (i) assert.ok(level <= state.headings[i - 1].level + 1, 'Skipped heading level: ' + text)
    })
    assert.ok(state.overflow <= 1, 'Horizontal overflow by ' + state.overflow + 'px')
    assert.deepEqual(state.csp, [], 'Content Security Policy violations')
    assert.deepEqual(errors, [], 'Network or console errors')
    if (route === 'faq/') {
      const schema = JSON.parse(await page.locator('#faq-schema').textContent())
      assert.equal(schema['@type'], 'FAQPage')
      const questions = await page.locator('main details').evaluateAll((rows) =>
        rows.map((row) => ({
          '@type': 'Question',
          name: row.querySelector('summary').textContent.trim(),
          acceptedAnswer: { '@type': 'Answer', text: row.querySelector('p').textContent.trim() },
        })),
      )
      assert.ok(questions.length > 0)
      assert.deepEqual(schema.mainEntity, questions)
    }
    const jsBytes = (await Promise.all([...scripts].map(assetBytes))).reduce(
      (a, b) => a + b,
      state.inlineBytes,
    )
    if (staticContent) {
      assert.ok(
        jsBytes <= 3072,
        'Static page loads ' + jsBytes + ' bytes of uncompressed JS (3 KiB maximum)',
      )
      assert.ok(
        ![...scripts].some((url) =>
          /(?:analyser|visualizer|molecular-art|formula-parser|score-|audio[-.]|engine-|three[.-])/i.test(
            new URL(url).pathname,
          ),
        ),
        'Static content loads a science or rendering module',
      )
    }
    results.push({
      path,
      theme,
      title: state.title,
      h1: state.headings[0].text,
      jsBytes,
      staticContent,
    })
    const name = captureName(path, theme)
    if (name) {
      const image = await page.screenshot({
        path: join(evidence, name + '.png'),
        animations: 'disabled',
      })
      await compareImage(page, name, image)
    }
  } catch (error) {
    if (failures.length < 4) console.error(path, error.message)
    failures.push({ path, theme, error: error.message, events: errors })
  } finally {
    await page.close()
  }
}

try {
  await mkdir(evidence, { recursive: true })
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    headless: true,
  })
  for (const theme of ['light', 'dark']) {
    // Verify dark mode with opposing system and legacy storage preferences.
    const context = await browser.newContext({
      colorScheme: theme === 'light' ? 'dark' : 'light',
      reducedMotion: 'reduce',
      viewport: { width: 1440, height: 960 },
      storageState: {
        cookies: [],
        origins: [{ origin, localStorage: [{ name: 'cs-theme', value: theme }] }],
      },
    })
    await context.addInitScript(() => {
      window.__qaViolations = []
      document.addEventListener('securitypolicyviolation', (e) =>
        window.__qaViolations.push(e.effectiveDirective + ': ' + e.blockedURI),
      )
    })
    const queue =
      process.env.ALL_LOCALES === '1'
        ? [...paths]
        : [...sourcePaths, ...(theme === 'dark' ? templates : [])]
    const count = queue.length
    async function worker() {
      while (queue.length) {
        const path = queue.shift()
        if (queue.length % 100 === 0)
          console.log(theme, queue.length, 'left', failures.length, 'failures')
        await inspectRoute(context, path, theme)
      }
    }
    await Promise.all(Array.from({ length: 3 }, worker))
    if (theme === 'dark') {
      const mobile = await context.newPage()
      await mobile.setViewportSize({ width: 390, height: 844 })
      await mobile.goto(base, { waitUntil: 'networkidle' })
      const mobileShot = await mobile.screenshot({
        path: join(evidence, 'home-mobile.png'),
        fullPage: true,
        animations: 'disabled',
      })
      await compareImage(mobile, 'home-mobile', mobileShot)
      await mobile.setViewportSize({ width: 320, height: 640 })
      await mobile.goto(base + 'elements/pr/', { waitUntil: 'networkidle' })
      assert.ok(
        await mobile.evaluate(() => document.documentElement.scrollWidth <= 320),
        'Praseodymium must fit a 320px viewport',
      )
      await mobile.screenshot({
        path: join(evidence, 'praseodymium-mobile.png'),
        animations: 'disabled',
      })
      await mobile.close()
    }
    await context.close()
    console.log(`${theme}: checked ${count} HTML routes`)
  }
  const maxStaticBytes = Math.max(
    0,
    ...results.filter((r) => r.staticContent).map((r) => r.jsBytes),
  )
  const report = {
    checkedAt,
    basePath,
    browser: browser.version(),
    documents: paths.length,
    visits: results.length + failures.length,
    maxStaticBytes,
    comparisons,
    failures,
    results: results.sort((a, b) => a.path.localeCompare(b.path) || a.theme.localeCompare(b.theme)),
  }
  await writeFile(join(evidence, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  if (failures.length) {
    console.error(failures.slice(0, 8))
    throw Error(`${failures.length} failed visits. See ${join(evidence, 'report.json')}`)
  }
  console.log(
    `PASS: ${report.visits} Chrome visits with emitted CSP, dark UI with both legacy theme preferences, one h1, heading order, canonical URLs and clean console. Maximum static directory/detail JS: ${maxStaticBytes} bytes. Evidence: ${evidence}`,
  )
} finally {
  await browser?.close()
  await new Promise((done) => server.close(done))
}
