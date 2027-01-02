import { readRules, headersAt } from './host-headers.mjs'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { chromium } from 'playwright-core'
const root = resolve(process.env.QA_DIST || 'dist'),
  prefix = (process.env.BASE_PATH || '/').replace(/\/?$/, '/')
const hostRules = readRules(await readFile(resolve(root, '_headers'), 'utf8'))
const types = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
}
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (!path.startsWith(prefix)) throw Error()
    const target = resolve(
      root,
      '.' + '/' + path.slice(prefix.length) + (path.endsWith('/') ? 'index.html' : ''),
    )
    if (!target.startsWith(root + sep)) throw Error()
    const data = await readFile(target)
    res
      .writeHead(200, {
        'Content-Type': types[extname(target)] || 'text/plain',
        ...headersAt(path, hostRules),
      })
      .end(data)
  } catch {
    res
      .writeHead(404, { 'Content-Type': 'text/html' })
      .end(await readFile(resolve(root, '404.html')))
  }
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const base = 'http://127.0.0.1:' + server.address().port + prefix

import { languages } from '../src/i18n/locales.js'
const evidence = resolve('.qa/languages')
const mergedMessages = [
  'Orbital view',
  'Electrons per shell',
  'Highlight a category to explore the table',
  'Loading ChemistrySonify',
  'No verified structure',
  'Site distance',
  'The frame marks the unit cell. Sticks show near-neighbour distances within it. Bond orders are unknown.',
]
await mkdir(evidence, { recursive: true })
const errors = [],
  requests = [],
  checks = []
let browser
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
  const page = await browser.newPage({
    viewport: { width: 1440, height: 950 },
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('request', (req) => {
    if (req.url().includes('/locales/')) requests.push(req.url().split('/').pop())
  })
  const shot = async (name) =>
    page.screenshot({ path: resolve(evidence, name + '.png'), animations: 'disabled' })
  const wait = (code) =>
    page.waitForSelector('#languages button[value="' + code + '"][aria-pressed=true]', {
      state: 'attached',
    })
  const open = () => page.locator('header [data-language]').press('Enter')
  const choose = async (code) => {
    await page.locator('#languages button[value="' + code + '"]').click()
    await page.waitForSelector('#languages', { state: 'hidden' })
    await wait(code)
    assert.equal(await page.getAttribute('html', 'lang'), code)
    assert.equal(
      await page.evaluate(() => document.documentElement.dir),
      code === 'ar' ? 'rtl' : 'ltr',
    )
    assert.equal(await page.locator('#languages [aria-pressed=true]').count(), 1)
  }
  const visit = async (path, code = 'ar') => {
    await page.goto(base + path)
    await wait(code)
  }
  const checkWidth = async (name) => {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    checks.push({ name, overflow })
  }
  await page.goto(base)
  const trigger = page.locator('header [data-language]')
  assert.equal(await page.locator('[data-language]').count(), 1)
  await trigger.click()
  await page.waitForSelector('#languages:popover-open')
  await page.waitForSelector('#languages [aria-pressed=true]:focus')
  assert.ok(await page.locator('#languages [aria-pressed=true] svg').isVisible())
  assert.equal(await page.locator('#languages button svg:visible').count(), 1)
  await page.keyboard.press('ArrowDown')
  assert.equal(await page.getAttribute('#languages :focus', 'value'), 'en-GB')
  assert.deepEqual(
    await page
      .locator('#languages button[lang]')
      .evaluateAll((buttons) => buttons.map((b) => [b.lang, b.querySelector('bdi').textContent])),
    Object.entries(languages),
  )
  assert.equal(await page.locator('#languages button[lang]').count(), 20)
  assert.deepEqual(requests, [])
  await page.keyboard.press('Escape')
  await page.waitForSelector('#languages', { state: 'hidden' })
  assert.ok(await trigger.evaluate((el) => document.activeElement === el))
  await trigger.click()
  await page.locator('h1').click()
  assert.ok(await page.locator('#languages').isHidden())
  for (const code of [...Object.keys(languages).slice(1), 'en-US']) {
    if (code === 'en-GB') await trigger.press('Space')
    else await open()
    await choose(code)
    const messages =
      code === 'en-US'
        ? {}
        : JSON.parse(await readFile(resolve(root, 'locales', code + '.json'), 'utf8'))
    const english = code === 'en-US' || code === 'en-GB'
    const title = 'Turn chemistry into sound.'
    assert.equal((await page.textContent('h1')).trim(), english ? title : messages[title])
    const rendered = await page.evaluate(
      (keys) => keys.map((key) => document.localize(key)),
      mergedMessages,
    )
    for (const [i, key] of mergedMessages.entries()) {
      if (!english) assert.notEqual(rendered[i], key, code + ' used English for ' + key)
      assert.equal(rendered[i], english ? key : messages[key], code + ' ' + key)
    }
    assert.equal(await page.textContent('[data-locale-name]'), languages[code])
    assert.deepEqual(await page.locator('[data-locale-code]').allTextContents(), [
      code.toUpperCase(),
    ])
    assert.equal(await page.inputValue('#home-formula'), 'C8H10N4O2')
    assert.equal(await page.evaluate(() => localStorage.getItem('cs-language')), code)
    await checkWidth(code)
    if (code === 'es') await shot('es-home')
  }
  assert.deepEqual(
    requests,
    Object.keys(languages)
      .slice(1)
      .map((c) => c + '.json'),
  )
  await trigger.press('Space')
  await choose('ar')
  await page.reload()
  await wait('ar')
  await page.setViewportSize({ width: 390, height: 844 })
  assert.equal(await page.locator('#theme').count(), 0)
  await shot('ar-home-mobile')
  await trigger.press('Space')
  const filled = await page.locator('#languages [aria-pressed=true]').evaluate((b) => {
    const css = getComputedStyle(b)
    return (
      css.backgroundColor !== getComputedStyle(b.parentNode.firstElementChild).backgroundColor &&
      css.color !== css.backgroundColor
    )
  })
  assert.ok(filled)
  await shot('ar-selected-mobile')
  await page.keyboard.press('Escape')
  await page.fill('#home-formula', 'h2o')
  await page.waitForFunction(() => document.querySelector('#home-formula').value === 'H₂O')
  await page.fill('#home-formula', 'Qz')
  await page.click('#formula-player button')
  await page.waitForFunction(
    () => document.querySelector('#home-formula').getAttribute('aria-invalid') === 'true',
  )
  assert.match(await page.textContent('#player-status'), /[\u0600-\u06FF]/)
  for (const path of [
    'privacy/',
    'terms/',
    'contact/',
    'support/',
    'about/',
    'how-it-works/',
    'discover/',
    'elements/o/',
    'scientists/',
    'library/',
    'create/',
  ]) {
    await visit(path)
    await checkWidth(path)
    if (['privacy/', 'terms/', 'contact/', 'support/'].includes(path)) {
      assert.match(await page.textContent('article'), /[\u0600-\u06FF]/)
      assert.match(await page.textContent('h1'), /[\u0600-\u06FF]/)
      await shot('ar-' + path.slice(0, -1))
    }
    if (path === 'scientists/') {
      await page.locator('[data-open-scientist]:visible').first().click()
      await page.waitForSelector('#scientist-dialog [data-scientist-profile]')
      assert.match(await page.textContent('#scientist-dialog .work-name'), /[\u0600-\u06FF]/)
      await page.keyboard.press('Escape')
    }
    if (path === 'library/') {
      await page.waitForSelector('#catalog .tile')
      assert.equal(await page.getAttribute('#periodic', 'aria-pressed'), 'true')
      assert.match(await page.textContent('#colour-key'), /[\u0600-\u06FF]/)
      await page.click('#list')
      await page.waitForSelector('#catalog .list-element')
      await page.fill('#search', 'أكسجين')
      assert.match(await page.textContent('#result'), /^1 [\u0600-\u06FF ]+118 [\u0600-\u06FF]+$/)
      await page.locator('#catalog .list-element').first().click()
      assert.match(await page.textContent('#drawer-title'), /أكسجين/)
      await page.click('#drawer .pick')
      assert.match(await page.textContent('#drawer .pick'), /[\u0600-\u06FF]/)
      await shot('ar-library-drawer')
      await page.keyboard.press('Escape')
    }
  }
  await page.waitForSelector('#play:enabled')
  await page.fill('#q', 'Fe')
  await page.locator('#visualizer input[value="3d"]').check()
  const model = page.locator('[data-stage] canvas[role=img]')
  await model.waitFor()
  assert.match(await model.getAttribute('aria-label'), /^[\u0600-\u06FF ]+$/)
  assert.equal(await page.locator('[data-form], [data-ball-stick]').count(), 0)
  assert.ok(await page.locator('[data-orbital-tools]').isVisible())
  await page.fill('#q', 'H2 + O2 -> H2O')
  await page.selectOption('#mode', 'reaction')
  await page.waitForFunction(() => document.querySelector('#input-tip').textContent.includes('H2'))
  assert.match(await page.textContent('#input-tip'), /[\u0600-\u06FF]/)
  assert.equal(await page.inputValue('#mode'), 'reaction')
  await page.setViewportSize({ width: 1440, height: 960 })
  await shot('ar-studio-reaction')
  await open()
  await choose('es')
  assert.equal(await page.inputValue('#mode'), 'reaction')
  assert.match(await page.inputValue('#q'), /H₂/)
  await page.click('#play')
  await page.waitForSelector('#stop:enabled')
  await page.click('#stop')
  await page.waitForFunction(
    () => document.querySelector('#status').textContent === document.localize('Ready to play.'),
  )
  await shot('es-studio')
  await visit('privacy/', 'es')
  await page.click('[data-english]')
  assert.equal((await page.textContent('h1')).trim(), 'Privacy')
  // Direct visits must be readable without scripts or any language preference.
  const reader = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  })
  for (const code of Object.keys(languages)) {
    const dir = code === 'en-US' ? '' : code + '/'
    await reader.goto(base + dir + 'about/')
    assert.equal((await reader.innerText('main strong')).trim(), 'NiJo Bros')
    assert.equal(await reader.locator('main a[href="mailto:hello@chemistrysonify.com"]').count(), 1)
    assert.equal(
      await reader.getAttribute('main figcaption a', 'href'),
      prefix + dir + 'create/?q=H2O&mode=chord',
    )
    await reader.goto(base + dir + 'privacy/')
    const disclosure = await reader.innerText('#data-not-collect')
    for (const service of ['Google Ads', 'Google AdSense', 'Google Analytics'])
      assert.ok(disclosure.includes(service), code + ' missing ' + service)
    for (const section of ['#contact', '#rights']) {
      assert.equal(
        await reader.getAttribute(section + ' a[href^="mailto:"]', 'href'),
        'mailto:privacy@chemistrysonify.com',
      )
    }
    const path = dir + 'elements/fe/'
    const res = await reader.goto(base + path)
    assert.equal(res.status(), 200)
    assert.equal(await reader.getAttribute('html', 'lang'), code)
    assert.match(await reader.textContent('main .page-head p'), /E4/)
    assert.equal(await reader.getAttribute('#languages [aria-pressed=true]', 'value'), code)
    assert.equal(
      await reader.getAttribute('main a.btn', 'href'),
      prefix + (code === 'en-US' ? '' : code + '/') + 'create/?el=Fe&mode=chord',
    )
  }
  await reader.close()
  // A direct URL overrides the previous saved choice. The picker preserves the anchor.
  await page.goto(base + 'ar/molecules/#caffeine')
  assert.equal(await page.getAttribute('html', 'dir'), 'rtl')
  await open()
  await page.click('#languages button[value="fr"]')
  await page.waitForURL(base + 'fr/molecules/#caffeine')
  await page.locator('#caffeine .btn').click()
  await page.waitForSelector('main[aria-busy="false"] #play:enabled')
  assert.equal(new URL(page.url()).pathname, prefix + 'fr/create/')
  assert.equal(await page.inputValue('#q'), 'C₈H₁₀N₄O₂')
  assert.equal(await page.getAttribute('html', 'lang'), 'fr')
  assert.deepEqual(errors, [])
  assert.deepEqual(
    checks.filter((c) => c.overflow > 1),
    [],
  )
  console.log(
    'PASS: all 20 choices, lazy requests, saved locale, RTL, policy pages, library counts, model labels, live controls, audio and explicit switch to English.',
  )
} finally {
  await writeFile(
    resolve(evidence, 'browser.json'),
    JSON.stringify({ checks, requests, errors }, null, 2),
  )
  console.log({ errors, overflows: checks.filter((c) => c.overflow > 1) })
  await browser?.close()
  server.close()
}
