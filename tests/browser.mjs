import { verifyCreateEntry } from './create-entry-browser.mjs'
import { verifyMobileTransport } from './mobile-transport-browser.mjs'
import { verifyDirectory } from './scientists-browser.mjs'
import { verifySpecial } from './special-browser.mjs'
import { verifyHomeModel } from './home-viewer-browser.mjs'
import { verifyViewer } from './viewer-browser.mjs'
import { readRules, headersAt } from './host-headers.mjs'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { chromium } from 'playwright-core'
import { siteConfig, isPlaceholder } from '../site.config.js'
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
let browser
try {
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    headless: true,
  })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    permissions: ['clipboard-read', 'clipboard-write'],
    colorScheme: 'light',
    acceptDownloads: true,
  })
  await verifyCreateEntry(browser, base)
  await verifySpecial(browser, base)
  const page = await context.newPage(),
    errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(base)
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
  assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), '#080a0c')
  assert.equal(await page.locator('#theme').count(), 0)
  await page.evaluate(() => localStorage.setItem('cs-theme', 'light'))
  await page.reload()
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
  assert.equal(await page.locator('meta[name="theme-color"]').getAttribute('content'), '#080a0c')
  await page.evaluate(() => localStorage.removeItem('cs-theme'))
  const viewerRequests = []
  page.on('request', (request) => {
    if (/\/reference-scene\.[^/]+\.js$/.test(new URL(request.url()).pathname))
      viewerRequests.push(request.url())
  })
  const directoryContext = await browser.newContext({ colorScheme: 'light' })
  try {
    const directoryPage = await directoryContext.newPage()
    directoryPage.on('pageerror', (e) => errors.push(e.message))
    directoryPage.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await verifyDirectory(directoryPage, base)
  } finally {
    await directoryContext.close()
  }
  const reader = await browser.newContext({ javaScriptEnabled: false })
  const staticPage = await reader.newPage()
  await staticPage.goto(base + 'scientists/')
  assert.ok(await staticPage.locator('#directory-filters').isHidden())
  assert.equal(await staticPage.locator('[data-person]:visible').count(), 100)
  await reader.close()
  await verifyViewer(page, context, base, viewerRequests, errors)
  assert.equal(
    await page.locator('#composition, #mass, #mapping, #mapping-description, #recent').count(),
    0,
  )
  assert.equal(
    await page
      .getByRole('heading', { name: /^(Composition|Note mapping|Recent sessions)$/ })
      .count(),
    0,
  )
  assert.equal(
    await page
      .locator(
        '#spectrum, #particles, #law-levels, #mode [value="spectrum"], #mode [value="energy-diagram"]',
      )
      .count(),
    0,
  )
  await page.locator('#mode').selectOption('curve')
  await page.locator('#law').selectOption('ideal-gas')
  assert.equal(await page.locator('#law-plot circle').count(), 25)
  assert.equal(await page.locator('#law-x').innerText(), 'Volume (L)')
  assert.equal(await page.locator('#law-y').innerText(), 'Pressure (kPa)')
  assert.deepEqual(await page.locator('#law-samples span').allTextContents(), ['5', '27.5', '50'])
  await page.locator('#law').selectOption('dalton')
  assert.equal(await page.locator('#law-plot polyline').getAttribute('points'), '')
  assert.deepEqual(await page.locator('#law-samples span').allTextContents(), [
    'CO',
    'CO2',
    'N2O',
    'NO',
    'NO2',
  ])
  assert.match(await page.locator('#roll').getAttribute('aria-label'), /^Piano roll for 5 notes /)
  assert.ok(await page.locator('#play').isEnabled())
  await page.goto(base + 'scientists/')
  await page.getByRole('searchbox').fill('Lavoisier')
  await page
    .getByRole('status')
    .filter({ hasText: /^1 of 100 scientists$/ })
    .waitFor()
  await page
    .getByRole('link', { name: "Hear Antoine Lavoisier's work as music", exact: false })
    .click()
  const scientistDialog = page.locator('#scientist-dialog')
  await scientistDialog.waitFor()
  assert.equal(new URL(page.url()).hash, '#antoine-lavoisier')
  assert.equal(new URL(page.url()).pathname, new URL('scientists/', base).pathname)
  await scientistDialog
    .getByRole('link', { name: 'Play in Studio · Combustion', exact: true })
    .click()
  const panel = page.locator('#scientist-context')
  await panel.getByRole('heading', { name: /Antoine Lavoisier/ }).waitFor()
  assert.ok((await panel.innerText()).includes('Physical / Founder'))
  assert.equal(await page.locator('#mode').inputValue(), 'reaction')
  await page.waitForFunction(() => !document.querySelector('#stop').disabled)
  await page.locator('#stop').click()
  await panel.getByRole('link', { name: 'View scientist' }).click()
  await page.getByRole('link', { name: 'Play in Studio · Oxygen', exact: true }).click()
  await panel.getByText(/T7 Molecule · Oxygen/).waitFor()
  assert.equal(await page.locator('#q').inputValue(), 'O₂')
  await page.waitForFunction(() => !document.querySelector('#stop').disabled)
  await page.locator('#stop').click()
  await page.evaluate(() => {
    window.capturedCaptions = []
    const draw = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      window.capturedCaptions.push(text)
      return draw.call(this, text, ...args)
    }
  })
  async function saveExport(id) {
    await page.click(
      id === 'png' ? '#exports [data-export="image"]' : '#exports [data-export="sound"]',
    )
    const dialog = page.locator('.media-dialog[open]')
    const download = page.waitForEvent('download')
    await dialog.locator(id === 'png' ? '[data-save]:enabled' : '[data-' + id + ']').click()
    const result = await download
    await dialog.locator('[data-dismiss]').click()
    await dialog.waitFor({ state: 'detached' })
    return result
  }
  for (const id of ['wav', 'midi', 'png']) {
    const file = await saveExport(id)
    assert.ok(file.suggestedFilename().toLowerCase().includes('antoine-lavoisier-oxygen'))
    if (id === 'midi')
      assert.ok(
        (await readFile(await file.path())).includes(Buffer.from('Antoine Lavoisier · Oxygen')),
      )
  }
  assert.ok(
    await page.evaluate(
      () =>
        window.capturedCaptions.includes('Antoine Lavoisier') &&
        window.capturedCaptions.includes('Oxygen'),
    ),
  )
  await page.evaluate(() => {
    navigator.share = async (data) => {
      window.capturedShare = data
    }
    document.querySelector('#share').hidden = false
  })
  await page.locator('#share').click()
  const share = await page.evaluate(() => window.capturedShare)
  assert.ok(share.text.includes('Antoine Lavoisier'))
  assert.equal(new URL(share.url).pathname, new URL('create/', base).pathname)
  await page.goto(base + 'create/' + new URL(share.url).search)
  await panel.getByText(/T7 Molecule · Oxygen/).waitFor()
  await page.locator('main[aria-busy="false"]').waitFor()
  await page.locator('#instrument').selectOption('bell')
  assert.equal(new URL(page.url()).searchParams.get('sci'), 'antoine-lavoisier')
  await page.locator('#q').fill('N2')
  await page.waitForURL((url) => url.searchParams.get('q') === 'N2' && !url.searchParams.has('sci'))
  await page.goto(base)
  const featured = page.locator('[data-scientist-play]').first()
  const expected = new URL(await featured.getAttribute('href'), base)
  await featured.click()
  await panel.getByRole('link', { name: 'View scientist' }).waitFor()
  assert.equal(new URL(page.url()).searchParams.get('sci'), expected.searchParams.get('sci'))
  await page.waitForFunction(() => !document.querySelector('#stop').disabled)
  await page.goto(base + 'scientists/john-dalton/')
  await page.getByRole('link', { name: /Play in Studio · Atomic weights/ }).click()
  await panel.getByText(/T8 Trend/).waitFor()
  await page.locator('main[aria-busy="false"]').waitFor()
  assert.equal(await page.locator('#property').inputValue(), 'weight')
  assert.ok((await page.locator('#input-tip').innerText()).includes('Not available'))
  const noteCount = /\b(\d+) notes\b/.exec(await page.locator('#roll').getAttribute('aria-label'))
  assert.ok(Number(noteCount?.[1]) > 80)
  assert.deepEqual(errors, [])
  await page.goto(base)
  await verifyMobileTransport(browser, base)
  for (const theme of ['dark', 'light']) {
    await page.evaluate((theme) => localStorage.setItem('cs-theme', theme), theme)
    await page.goto(base)
    await verifyHomeModel(page, context, base, theme)
  }
  await mkdir('.qa', { recursive: true })
  assert.equal(await page.locator('h1').count(), 1)
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
  await page.screenshot({ path: '.qa/home-dark.png' })
  await page.locator('#nav a[href$="/library/"]').click()
  await page.waitForURL(base + 'library/', { waitUntil: 'load' })
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
  await page.locator('#catalog .tile').first().waitFor()
  assert.equal(await page.locator('#catalog .tile').count(), 118)
  for (const selector of ['h1', '#nav a[aria-current]', 'footer .links a[href$="/library/"]'])
    assert.equal(await page.locator(selector).innerText(), 'Periodic Table')
  assert.equal(await page.title(), 'Periodic Table · ChemistrySonify')
  await page.locator('[data-sym=H]').focus()
  await page.keyboard.press('ArrowDown')
  assert.equal(await page.evaluate(() => document.activeElement.dataset.sym), 'Li')
  await page.locator('#search').fill('26')
  await page.locator('.tile').click()
  await page.getByRole('button', { name: 'Hear it', exact: true }).click()
  await page.getByText('Playing Iron', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Add to basket' }).click()
  await page.getByRole('button', { name: 'Favourite', exact: true }).click()
  assert.match(
    await page
      .getByRole('link', { name: 'Play in Create', exact: true })
      .last()
      .getAttribute('href'),
    /el=Fe/,
  )
  await page.keyboard.press('Escape')
  await page.locator('#drawer').waitFor({ state: 'hidden' })
  await page.locator('#search').fill('')
  await page.locator('#period').selectOption('3')
  assert.equal(await page.locator('.tile').count(), 8)
  await page.locator('#period').selectOption('')
  await page.locator('#fav-filter').click()
  assert.equal(await page.locator('.tile').count(), 1)
  await page.reload()
  await page.locator('[data-sym=O]').click()
  await page.getByRole('button', { name: 'Add to basket' }).click()
  await page.keyboard.press('Escape')
  await page.locator('#drawer').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('#basket button').count(), 2)
  await page.locator('#basket-mode').selectOption('walk')
  await page.locator('#basket-play').click()
  await page.locator('main[aria-busy="false"]').waitFor()
  assert.equal(await page.locator('#q').inputValue(), 'FeO')
  assert.equal(await page.locator('#mode').inputValue(), 'walk')
  assert.equal(await page.locator('#picks button').first().getAttribute('aria-label'), 'Remove Fe')
  await page.locator('#duration').fill('2')
  await page.locator('#instrument').selectOption('pluck')
  await page.locator('#play').click()
  await page.locator('#pause:not([disabled])').waitFor()
  await page.locator('#pause').click()
  assert.equal(await page.locator('#play').textContent(), 'Resume')
  await page.locator('#play').click()
  await page.locator('#stop').click()
  await page.locator('#q').fill('H2 + O2 -> H2O')
  await page.locator('#balance').click()
  assert.equal(await page.locator('#q').inputValue(), '2H₂ + O₂ → 2H₂O')
  await page.locator('#q').fill('CuSO4·5H₂O')
  await page.locator('#mode').selectOption('shells')
  await page.locator('#scale').selectOption('minor')
  await page.locator('#root').selectOption('3')
  const roll = page.locator('#roll')
  const plot = () => roll.evaluate((canvas) => canvas.toDataURL())
  const notes = await plot()
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }),
  )
  await page.locator('#share').click()
  await page.getByText('Link copied.', { exact: true }).waitFor()
  const url = await page.evaluate(() => navigator.clipboard.readText())
  assert.match(url, /scale=minor/)
  assert.equal(
    new URL(url).origin,
    isPlaceholder ? new URL(base).origin : new URL(siteConfig.siteUrl).origin,
  )
  await page.goto(base + 'create/' + new URL(url).search)
  await page.locator('main[aria-busy="false"]').waitFor()
  await page.waitForFunction(
    (expected) => document.querySelector('#roll').toDataURL() === expected,
    notes,
  )
  for (const id of ['wav', 'midi', 'png']) {
    const d = await saveExport(id)
    const data = await readFile(await d.path())
    if (id === 'wav') {
      assert.equal(data.toString('ascii', 0, 4), 'RIFF')
      assert.ok(data.subarray(44).some((v) => v > 4))
    }
    if (id === 'midi') {
      assert.equal(data.toString('ascii', 0, 4), 'MThd')
      assert.ok(data.includes(0x90))
    }
    if (id === 'png') assert.deepEqual([...data.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  }
  await page.goto(base + 'create/?trend=period3')
  await page.locator('main[aria-busy="false"]').waitFor()
  assert.equal(await page.locator('#mode').inputValue(), 'trend')
  const trendSymbols = await page.locator('[data-choice] option').allTextContents()
  assert.ok(trendSymbols.includes('Na') && trendSymbols.includes('Cl'))
  await page.locator('#q').fill('<bad>')
  await page.locator('#chem-error').waitFor()
  assert.equal(await page.locator('#play').isDisabled(), true)
  await page.locator('#q').fill('H2O')
  await page.locator('#add').click()
  await page.locator('#pick-grid button[aria-label$=Iron]').click()
  await page.locator('#picker .close').click()
  await page.locator('#picks button[aria-label="Remove Fe"]').click()
  await page.locator('#nav a[href$="how-it-works/"]').click()
  await page.locator('#trace button').first().click()
  await page.getByText(/Hydrogen produces/).waitFor()
  await page.locator('#nav a[href$="about/"]').click()
  await page.locator('#credits a').first().waitFor()
  assert.equal(await page.locator('#credits .sources a').count(), 4)
  for (const file of [
    'periodica-license',
    'ase-license',
    'lgpl-2.1',
    'archivo-ofl',
    'inter-ofl',
    'ibmplexmono-ofl',
  ]) {
    assert.equal(await page.locator('#credits a[href$="/credits/' + file + '.txt"]').count(), 1)
  }
  assert.equal(
    await page.getByRole('link', { name: 'Send feedback' }).count(),
    Number(Boolean(siteConfig.showFeedbackLink && siteConfig.feedbackUrl)),
  )
  await page.goto(base + '404.html')
  assert.match(await page.locator('h1').innerText(), /drifted/)
  // Open each route at a phone width, verify utility navigation, default Library view and viewport containment.
  const mobile = await context.newPage()
  mobile.on('pageerror', (e) => errors.push(e.message))
  mobile.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await mobile.setViewportSize({ width: 390, height: 844 })
  await mobile.emulateMedia({ reducedMotion: 'reduce' })
  for (const path of ['', 'library/', 'create/', 'how-it-works/', 'about/', '404.html']) {
    await mobile.goto(base + path)
    await mobile.waitForLoadState('networkidle')
    assert.equal(await mobile.locator('h1').count(), 1)
    const canonical = new URL(prefix + path, siteConfig.siteUrl).href
    assert.equal(await mobile.locator('link[rel=canonical]').getAttribute('href'), canonical)
    assert.equal(await mobile.locator('meta[property="og:url"]').getAttribute('content'), canonical)
    assert.equal(
      JSON.parse(await mobile.locator('script[type="application/ld+json"]').textContent()).url,
      canonical,
    )
    assert.ok(
      await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'overflow at ' + path,
    )
    if (path === 'library/') {
      assert.equal(await mobile.locator('#periodic').getAttribute('aria-pressed'), 'true')
      assert.equal(await mobile.locator('#catalog .tile').count(), 118)
      await mobile.locator('#list').click()
      assert.equal(await mobile.locator('#list').getAttribute('aria-pressed'), 'true')
      await mobile.locator('#search').fill('Iron')
      await mobile.getByRole('button', { name: 'Iron', exact: true }).click()
      await mobile.locator('#drawer[open]').waitFor()
      await mobile.keyboard.press('Escape')
    }
    if (!path) {
      await mobile.screenshot({ path: '.qa/home-mobile.png', fullPage: true })
      await mobile.locator('#menu').click()
      await mobile.locator('#nav a[aria-current=page]').waitFor()
    }
  }
  assert.deepEqual(errors, [])
  console.log(
    'PASS: 6 desktop and mobile routes, theme, library search/filter/keyboard/favourite/basket, element handoff, transport, balance, share restoration, WAV/MIDI/PNG downloads, trend, picker, explainer, credits, no console errors.',
  )
} finally {
  await browser?.close()
  await new Promise((done) => server.close(done))
}
