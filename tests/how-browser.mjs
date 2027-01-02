import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { chromium } from 'playwright-core'
import { languages } from '../src/i18n/locales.js'
import { readRules, headersAt } from './host-headers.mjs'

const dist = resolve(process.env.QA_DIST || 'dist')
const rules = readRules(await readFile(join(dist, '_headers'), 'utf8'))
const evidence = resolve('.qa/how-it-works')
await mkdir(evidence, { recursive: true })
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
after(() => browser.close())

async function lesson(t, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  await page.route('http://localhost/**', async (route) => {
    const { pathname } = new URL(route.request().url())
    const file = resolve(dist, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''))
    assert.ok(file.startsWith(dist + sep))
    await route.fulfill({ path: file, headers: headersAt(pathname, rules) })
  })
  await page.addInitScript(() => {
    // Observe the native audio graph at its output. Don't replace its signal.
    const create = AudioContext.prototype.createAnalyser
    AudioContext.prototype.createAnalyser = function () {
      const analyser = create.call(this)
      window.lessonLevel = () => {
        const data = new Float32Array(analyser.fftSize)
        analyser.getFloatTimeDomainData(data)
        return Math.max(...data.map(Math.abs))
      }
      return analyser
    }
  })
  await page.goto('http://localhost/how-it-works/')
  await page.waitForSelector('main[aria-busy=false] #trace button:enabled')
  return page
}

async function capture(page, name) {
  await page.evaluate(async () => {
    window.scrollTo(0, 0)
    await document.fonts.ready
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  })
  await page.screenshot({
    path: join(evidence, name + '.png'),
    fullPage: true,
    animations: 'disabled',
  })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name)
}

const order = [
  'Home',
  'How It Works',
  'Create',
  'Periodic Table',
  'Discover',
  'Scientists',
  'Blog',
  'About',
  'Support',
]

for (const width of [1440, 390, 320]) {
  test('Water lesson, dark layout and navigation at ' + width + 'px', async (t) => {
    const page = await lesson(t, width < 400)
    await page.setViewportSize({ width, height: width < 400 ? 844 : 960 })
    assert.equal(await page.textContent('h1'), 'How chemistry becomes sound')
    assert.equal(await page.getAttribute('html', 'data-theme'), 'dark')
    assert.equal(
      await page
        .locator(
          '#theme, #demo, #examples, #model-tools, #visualizer, [data-export], .media-dialog, .watermark-note, #sound-settings, #score-map, #studio-link',
        )
        .count(),
      0,
    )
    assert.equal(await page.locator('.lesson-model figcaption').innerText(), 'Water · H₂O')
    await page.waitForSelector('[data-stage] canvas[role=img]')
    // Creating the canvases precedes the first frame. Wait for the renderer's labels
    // before capturing the page, even when WebGL initialisation is slow.
    await page.waitForFunction(() => {
      const overlay = document.querySelector('[data-stage] .structure-overlay')
      return (
        overlay &&
        overlay
          .getContext('2d')
          .getImageData(0, 0, overlay.width, overlay.height)
          .data.some((value) => value !== 0)
      )
    })
    assert.ok(
      await page
        .locator('#breakdown dd')
        .first()
        .evaluate((el) => el.offsetHeight < 2 * parseFloat(getComputedStyle(el).lineHeight) + 16),
    )
    assert.equal(await page.locator('#breakdown dd').last().innerText(), '2 × H–O')
    assert.equal(await page.locator('#trace button').count(), 2)
    assert.equal(
      await page
        .locator('#mapping-heading .mapping-label')
        .innerText()
        .then((text) => text.toLowerCase()),
      'artistic mapping',
    )
    assert.equal(await page.locator('.chapter h3').count(), 4)
    assert.deepEqual(
      await page
        .locator('.beats')
        .evaluateAll((plots) =>
          plots.map((plot) =>
            [...plot.querySelectorAll('text')].map((el) => el.textContent.trim()).join(''),
          ),
        ),
      ['HO', 'HHO', 'OO'],
    )
    assert.deepEqual(
      await page.locator('#nav a').evaluateAll((links) => links.map((el) => el.textContent.trim())),
      order,
    )
    assert.equal(await page.locator('footer .links a').count(), 16)
    if (width < 400) {
      await page.click('#menu')
      await page.locator('#nav.open').waitFor()
      await page.keyboard.press('Escape')
      assert.ok(await page.locator('#menu').evaluate((el) => el === document.activeElement))
      await page.locator('#menu').blur()
    } else {
      assert.ok(
        await page.evaluate(() => {
          const bounds = (selector) => document.querySelector(selector).getBoundingClientRect()
          const nav = bounds('#nav')
          const space = bounds('#nav a:nth-child(2)').left - bounds('#nav a').right
          return (
            nav.left - bounds('header .brand').right > 2 * space &&
            bounds('.navtools').left - nav.right > 2 * space
          )
        }),
      )
    }
    await capture(page, width === 1440 ? 'desktop' : 'mobile-' + width)
    const model = page.locator('[data-stage]')
    const overlay = model.locator('.structure-overlay')
    const labels = await overlay.evaluate((canvas) => canvas.toDataURL())
    const before = await model.screenshot()
    await model.press('ArrowRight')
    await page.waitForFunction(
      (initial) =>
        document.querySelector('[data-stage] .structure-overlay').toDataURL() !== initial,
      labels,
    )
    await model.evaluate((el) => el.blur())
    assert.notDeepEqual(await model.screenshot(), before)
    await model.press('0')
  })
}

test('Both element buttons produce live sound and highlight the active note', async (t) => {
  const page = await lesson(t)
  for (const name of ['Hydrogen', 'Oxygen']) {
    const row = page.getByRole('button', { name: new RegExp(name) })
    await row.press('Enter')
    await page.waitForFunction(() => window.lessonLevel?.() > 0.001)
    assert.ok(await row.evaluate((el) => el.hasAttribute('data-playing')))
    assert.match(await page.textContent('#ex-status'), new RegExp(name + ' produces '))
    await page.waitForSelector('#trace [data-playing]', { state: 'detached' })
  }
})

test('All 20 languages keep the water lesson readable on narrow phones', async (t) => {
  const page = await lesson(t, true)
  const questions = await page.locator('.chapter h3').allTextContents()
  for (const code of [...Object.keys(languages).slice(1), 'en-US']) {
    const messages =
      code === 'en-US'
        ? {}
        : JSON.parse(await readFile(join(dist, 'locales', code + '.json'), 'utf8'))
    await page.press('header [data-language]', 'Enter')
    await page.click('#languages button[value="' + code + '"]')
    await page.waitForSelector('#languages', { state: 'hidden' })
    assert.equal(await page.getAttribute('html', 'lang'), code)
    assert.deepEqual(
      await page.locator('.chapter h3').allTextContents(),
      questions.map((q) => messages[q] ?? q),
    )
    for (const [selector, key] of [
      ['.lesson-model figcaption span', 'Water'],
      ['#parse-heading', 'What does water (H₂O) sound like?'],
      ['#breakdown div:last-child dt', 'Bonds'],
      ['#interpretation', 'What you’re hearing'],
    ]) {
      assert.equal(
        (await page.textContent(selector)).trim(),
        messages[key] ?? key,
        code + ' ' + selector,
      )
    }
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 })
      assert.ok(
        await page.evaluate(async () => {
          await document.fonts.ready
          const brand = document.querySelector('header .brand').getBoundingClientRect()
          const tools = document.querySelector('header .navtools').getBoundingClientRect()
          return (
            document.documentElement.scrollWidth <= innerWidth &&
            (brand.right <= tools.left || brand.left >= tools.right)
          )
        }),
        code + ' ' + width,
      )
    }
    if (code === 'ar') await capture(page, 'arabic')
  }
})
