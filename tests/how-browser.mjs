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
  await page.waitForSelector('main[aria-busy=false] #demo [data-play]:enabled')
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

for (const size of ['desktop', 'mobile']) {
  test(size + ' lesson, both themes and both model dimensions', async (t) => {
    const page = await lesson(t, size === 'mobile')
    assert.equal(await page.textContent('h1'), 'Turn chemistry into sound.')
    await page.waitForSelector('[data-stage] canvas[role=img]')
    assert.equal(await page.getAttribute('html', 'data-theme'), 'dark')
    await capture(page, size + '-dark')
    await page.click('#theme')
    await page.waitForSelector('html[data-theme=light] [data-stage] canvas[role=img]')
    await capture(page, size + '-light')
    await page.check('input[name=view][value="2d"]')
    await page.click('[data-example="O2"]')
    await page.waitForSelector('[data-stage] svg [data-atom]')
    assert.equal(await page.locator('[data-stage] [data-atom]').count(), 2)
    assert.equal(await page.locator('#breakdown dd').last().innerText(), 'O=O')
    await capture(page, size + '-oxygen')
    await page.click('#model-tools')
    await page.selectOption('[data-pick]', '0')
    await page.waitForSelector('[data-facts] b')
    assert.match(await page.textContent('[data-facts]'), /Score note .*Hz/)
    assert.equal(await page.locator('#score-map i').isHidden(), true)
    await page.check('input[name=view][value="3d"]')
    await page.waitForSelector('[data-stage] canvas[role=img]')
    assert.equal(await page.isDisabled('[data-toggle=vibrate]'), true)
  })
}

test('formula recovery, real sound, live controls, note trace and Studio handoff', async (t) => {
  const page = await lesson(t)
  await page.fill('#ex-formula', 'h2o')
  assert.equal(await page.isDisabled('#demo [data-play]'), true)
  assert.equal(await page.locator('#trace button').count(), 0)
  await page.click('#formula-error button')
  assert.equal(await page.inputValue('#ex-formula'), 'H2O')
  assert.equal(await page.locator('#breakdown dd').last().innerText(), '2 × H–O')
  assert.equal(await page.locator('#trace button').count(), 2)
  await page.press('#ex-formula', 'Enter')
  const level = await page.waitForFunction(() => {
    const peak = window.lessonLevel?.()
    return peak > 0.001 && peak
  })
  console.log('Live water chord peak', await level.jsonValue())
  assert.equal(await page.locator('#trace [data-playing]').count(), 2)
  assert.equal(await page.locator('#score-map i').isHidden(), true)
  await page.press('#volume', 'Home')
  await page.waitForFunction(() => window.lessonLevel() < 0.00001)
  await page.press('#volume', 'End')
  await page.click('#demo [data-stop]')
  assert.equal(await page.locator('[data-stop]').count(), 0)
  const pitch = page.locator('#trace .frequency').first()
  const before = await pitch.textContent()
  await page.check('[name=range][value=high]')
  assert.notEqual(await pitch.textContent(), before)
  await page.check('[name=mode][value=walk]')
  assert.equal(await page.locator('#score-map span').count(), 3)
  await page.selectOption('#instrument', 'pluck')
  await page.press('#speed', 'End')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.click('.listen-actions [data-play]')
  await page.waitForSelector('#score-map i:not([hidden])')
  await page.waitForFunction(() => window.lessonLevel() > 0.001)
  await page.waitForFunction(
    () => document.querySelector('#score-status').textContent === 'Playback complete.',
  )
  await page.locator('#trace button').first().click()
  await page.waitForFunction(() =>
    document.querySelector('#ex-status').textContent.includes(' produces '),
  )
  const url = new URL(await page.locator('#studio-link').evaluate((a) => a.href))
  for (const [name, value] of Object.entries({
    q: 'H2O',
    mode: 'walk',
    range: 'high',
    volume: '100',
    speed: '2',
    instrument: 'pluck',
  })) {
    assert.equal(url.searchParams.get(name), value)
  }
  await page.click('#studio-link')
  await page.waitForSelector('main[aria-busy=false] #instrument')
  assert.equal(await page.inputValue('#instrument'), 'pluck')
  assert.equal(await page.inputValue('#speed'), '2')
  assert.equal(await page.inputValue('#mode'), 'walk')
})

test('Haber layout, species navigation, both score phases and export', async (t) => {
  const page = await lesson(t)
  await page.check('[name=view][value="2d"]')
  await page.locator('[data-example]').last().click()
  await page.waitForSelector('[data-layout=together] .species-model svg')
  assert.equal(await page.locator('.species-model svg').count(), 3)
  assert.equal(await page.locator('#breakdown dd').last().innerText(), 'N≡N + 3 × H–H ⇌ 6 × H–N')
  await capture(page, 'haber-together')
  await page.click('[data-separate]')
  await page.waitForSelector('[data-layout=separate] [data-stepper-next]')
  await page.click('[data-stepper-next]')
  assert.equal(await page.textContent('[data-species-coefficient]'), '3')
  await page.press('[data-stage]', 'End')
  assert.equal(await page.textContent('[data-species-coefficient]'), '2')
  await capture(page, 'haber-separate')
  await page.click('[data-together]')
  await page.click('#demo [data-play]')
  await page.waitForSelector('[data-phase="0"]')
  await page.waitForFunction(() => window.lessonLevel?.() > 0.001)
  await page.waitForSelector('[data-phase="1"]')
  await page.waitForFunction(() => window.lessonLevel() > 0.001)
  await page.click('[data-export=image]')
  const dialog = page.locator('.media-dialog[open]')
  const save = dialog.locator('[data-save]:enabled')
  await save.waitFor()
  assert.equal(await save.textContent(), 'Save PNG')
  await dialog.screenshot({ path: join(evidence, 'export-dialog.png') })
  const download = page.waitForEvent('download')
  await save.click()
  const path = join(evidence, 'haber-export.png')
  await (await download).saveAs(path)
  const png = await readFile(path)
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2560, 1440])
  console.log('Haber PNG', png.length, 'bytes')
  await dialog.locator('[data-dismiss]').click()
  await page.click('[data-export=video]')
  await save.waitFor()
  assert.equal(await save.textContent(), 'Create video')
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
})

test('all 20 languages preserve the active lesson', async (t) => {
  const page = await lesson(t)
  await page.check('[name=view][value="2d"]')
  await page.click('[data-example="O2"]')
  await page.selectOption('#instrument', 'pad')
  await page.evaluate(() => window.scrollTo(0, 0))
  for (const code of [...Object.keys(languages).slice(1), 'en-US']) {
    const messages =
      code === 'en-US'
        ? {}
        : JSON.parse(await readFile(join(dist, 'locales', code + '.json'), 'utf8'))
    await page.click('header [data-language]')
    await page.click('#languages button[value="' + code + '"]')
    await page.waitForSelector('#languages', { state: 'hidden' })
    assert.equal(await page.getAttribute('html', 'lang'), code)
    for (const [selector, key] of [
      ['#demo label', 'Type a formula'],
      ['#parse-heading', 'Atoms and bonds'],
      ['#breakdown div:last-child dt', 'Bonds'],
      ['#mapping-heading', 'Shape the sound'],
      ['#rhythm legend', 'Rhythm'],
      ['#listen-heading', 'Hear the result'],
      ['.watermark-note', 'Images and videos include a ChemistrySonify watermark.'],
    ]) {
      assert.ok(
        (await page.textContent(selector)).includes(messages[key] ?? key),
        code + ' ' + selector,
      )
    }
    assert.equal(await page.inputValue('#ex-formula'), 'O2')
    assert.equal(await page.inputValue('#instrument'), 'pad')
    assert.ok(await page.isChecked('[name=view][value="2d"]'))
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      code,
    )
    if (code === 'ar') await capture(page, 'arabic')
  }
})
