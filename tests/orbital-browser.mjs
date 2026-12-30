import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, join, sep } from 'node:path'
import { chromium } from 'playwright-core'
import { headersAt, readRules } from './host-headers.mjs'
import { orbitalData } from '../src/chem/orbitals.ts'
import { languages } from '../src/i18n/locales.js'

const dir = resolve('.qa/orbital')
await mkdir(dir, { recursive: true })
const root = resolve(process.env.QA_DIST || 'dist')
const rules = readRules(await readFile(join(root, '_headers'), 'utf8'))
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
after(() => browser.close())
const base = 'http://localhost/'
const shot = (target, name) => target.screenshot({ path: join(dir, name + '.png') })
const settle = async (page) =>
  page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))),
    )
  })
async function open(t, path, { mobile = false, theme = 'dark', motion = false } = {}) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: motion ? 'no-preference' : 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  await page.route(base + '**', async (route) => {
    const { pathname } = new URL(route.request().url())
    const file = resolve(root, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''))
    assert.ok(file.startsWith(root + sep))
    await route.fulfill({ path: file, headers: headersAt(pathname, rules) })
  })
  await page.addInitScript((theme) => {
    localStorage.setItem('cs-theme', theme)
    // Observe the native graph without substituting its voices.
    const oscillator = AudioContext.prototype.createOscillator
    window.voiceCount = 0
    AudioContext.prototype.createOscillator = function () {
      window.voiceCount++
      return oscillator.call(this)
    }
    const analyser = AudioContext.prototype.createAnalyser
    AudioContext.prototype.createAnalyser = function () {
      const node = analyser.call(this)
      window.level = () => {
        const samples = new Float32Array(node.fftSize)
        node.getFloatTimeDomainData(samples)
        return Math.max(...samples.map(Math.abs))
      }
      return node
    }
  }, theme)
  await page.goto(base + path)
  return page
}
const fit = async (page) =>
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    'Horizontal overflow',
  )

for (const mobile of [false, true])
  for (const theme of ['dark', 'light']) {
    const suffix = (mobile ? 'mobile' : 'desktop') + '-' + theme
    test('shell populations and 2D/3D views · ' + suffix, async (t) => {
      const page = await open(t, 'create/?q=H', { mobile, theme })
      await page.waitForSelector('main[aria-busy=false] [data-orbital-tools]')
      assert.equal(await page.locator('[data-ball-stick],[data-orbital],[data-form]').count(), 0)
      const sheet = page.locator('.structure-sheet')
      const canvas = sheet.locator('[data-render] canvas')
      for (const dimension of ['2d', '3d']) {
        await page.check('#visualizer input[value="' + dimension + '"]')
        for (const symbol of ['H', 'He', 'C', 'O', 'Fe', 'Au', 'U', 'Og']) {
          await page.fill('#q', symbol)
          await canvas.scrollIntoViewIfNeeded()
          await settle(page)
          const { element, subshells } = orbitalData(symbol)
          assert.equal(await sheet.locator('[data-sub] option').count(), subshells.length)
          assert.deepEqual(
            await sheet.locator('[data-shells] button').allTextContents(),
            element.shells.map((v, i) => 'n' + (i + 1) + ' · ' + v + 'e⁻'),
          )
          assert.ok(
            await canvas.evaluate(
              (c) =>
                c.width > 0 &&
                c
                  .getContext('2d')
                  .getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data[3] >
                  0,
            ),
          )
          await shot(sheet, symbol + '-' + dimension + '-' + suffix)
          await fit(page)
          if (!mobile && theme === 'dark' && ['H', 'O', 'Fe', 'U'].includes(symbol)) {
            await page.click('[data-shape]')
            await settle(page)
            await shot(sheet, symbol + '-shape-' + dimension)
            await page.click('[data-shape]')
          }
        }
      }
      assert.match(await page.textContent('[data-qualification]'), /Predicted/)
      assert.equal(await page.isDisabled('[data-orbit-pause]'), true)
      await page.fill('#q', 'H2O')
      await page.waitForSelector('[data-stage] canvas[role=img]')
      assert.ok(await page.isHidden('[data-orbital-tools]'))
      await page.waitForSelector('canvas[aria-label="Water ball-and-stick model"]')
      await shot(sheet, 'H2O-3d-' + suffix)
    })

    test('navigation, footer, Curcumin and highlights · ' + suffix, async (t) => {
      const page = await open(t, 'discover/', { mobile, theme })
      const canvas = page.locator('[data-curcumin] canvas[role=img]')
      await canvas.waitFor()
      await settle(page)
      assert.equal(await page.locator('[data-curcumin] button').count(), 0)
      assert.equal(
        await page
          .locator('#nav a[href*="privacy"], #nav a[href*="terms"], #nav a[href*="contact"]')
          .count(),
        0,
      )
      for (const path of ['privacy', 'terms', 'contact', 'support'])
        assert.equal(await page.locator('footer a[href$="' + path + '/"]').count(), 1)
      await shot(page, 'curcumin-' + suffix)
      if (mobile) await page.click('#menu')
      await shot(page, 'navigation-' + suffix)
      if (mobile) await page.keyboard.press('Escape')
      assert.equal(await page.locator('#nav a[href$="support/"]').count(), 1)
      const active = page.locator('#nav [aria-current]')
      assert.equal(
        await active.evaluate((el) => getComputedStyle(el).backgroundColor),
        'rgba(0, 0, 0, 0)',
      )
      assert.equal(
        await active.locator('.nav-line').evaluate((el) => getComputedStyle(el).height),
        '2px',
      )
      assert.equal(
        await page.locator('[data-curcumin]').evaluate((n) => getComputedStyle(n).borderTopWidth),
        '0px',
      )
      const picture = () => canvas.screenshot()
      const start = await picture()
      const box = await canvas.boundingBox()
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + 60, y - 43, { steps: 8 })
      await page.mouse.up()
      await settle(page)
      const turn = await picture()
      assert.ok(!start.equals(turn), '3D rotation')
      await page.mouse.wheel(0, -200)
      await settle(page)
      assert.ok(!turn.equals(await picture()), 'Zoom')
      await shot(page.locator('[data-curcumin]'), 'rotate-' + suffix)
      await page.fill('#search', 'Curcumin')
      await page.waitForSelector('[data-curcumin-slot] canvas[role=img]')
      assert.equal(await page.locator('.special-card:visible [data-action]').count(), 0)
      await fit(page)
      await shot(page.locator('footer'), 'footer-' + suffix)
      await page.goto(base)
      await page.locator('.people').scrollIntoViewIfNeeded()
      assert.notEqual(
        await page
          .locator('.people article')
          .first()
          .evaluate((el) => getComputedStyle(el).boxShadow),
        'none',
      )
      await shot(page.locator('.people'), 'featured-' + suffix)
    })
  }

test('Library drawer, element disclosure and scientist item', async (t) => {
  const page = await open(t, 'library/#fe')
  for (const [path, scope, label] of [
    ['', '#drawer', 'library'],
    ['elements/au/', '[data-element-structure]', 'element'],
    ['scientists/jons-jacob-berzelius/', '#item-jons-jacob-berzelius-silicon', 'scientist'],
  ]) {
    const host = page.locator(scope)
    if (path) {
      await page.goto(base + path)
      await host.locator('summary').click()
    }
    await host.locator('[data-orbital-tools]').waitFor()
    await host.locator('[data-dimension]').selectOption('3d')
    await host.locator('[data-render] canvas').scrollIntoViewIfNeeded()
    await settle(page)
    await shot(host.locator('.structure-sheet'), 'context-' + label)
    assert.equal(await host.locator('[data-ball-stick],[data-orbital]').count(), 0)
    await host.locator('[data-stage] canvas[role=img]').first().waitFor()
  }
})

test('pointer inspection, sound, rotation, pause and video export', async (t) => {
  const page = await open(t, 'create/?q=O&duration=2&view=3d', { motion: true })
  await page.waitForSelector('[data-orbital-tools]')
  const canvas = page.locator('[data-render] canvas')
  await page.selectOption('[data-orbit-speed]', '2')
  await page.click('[data-orbit-pause]')
  await canvas.scrollIntoViewIfNeeded()
  await settle(page)
  const pixels = () => canvas.evaluate((c) => c.toDataURL())
  const still = await pixels()
  await settle(page)
  assert.ok(still === (await pixels()))
  await page.press('[data-stage]', 'ArrowDown')
  await settle(page)
  assert.ok(still !== (await pixels()))
  await page.click('[data-shells] button[value="1"]')
  await page.waitForFunction(() => window.voiceCount > 0)
  await page.selectOption('[data-sub]', '2p')
  assert.match(await page.textContent('[data-orbit-facts]'), /ℓ = 1/)
  await page.check('#visualizer [value="2d"]')
  await page.click('[data-orbit-reset]')
  await canvas.scrollIntoViewIfNeeded()
  await settle(page)
  const { width, height } = await canvas.boundingBox()
  const r = (Math.min(width, height) * 190) / 432
  const angle = -1.12 + 0.63
  await canvas.click({
    position: { x: width / 2 + r * Math.cos(angle), y: height / 2 + r * Math.sin(angle) },
  })
  assert.match(await page.textContent('[data-orbit-facts]'), /e⁻ 1 \/ 2/)
  await shot(page.locator('.structure-sheet'), 'electron')
  await page.check('#visualizer [value="3d"]')
  await page.click('[data-orbit-pause]')
  await canvas.scrollIntoViewIfNeeded()
  await settle(page)
  const running = await pixels()
  await settle(page)
  assert.ok(running !== (await pixels()))
  await page.click('[data-export=image]')
  const dialog = page.locator('.media-dialog[open]')
  const save = dialog.locator('[data-save]:enabled')
  await save.waitFor()
  assert.equal(await save.textContent(), 'Save PNG')
  const file = async () => {
    const event = page.waitForEvent('download')
    await save.click()
    const result = await event
    const path = join(dir, 'orbital-export.' + result.suggestedFilename().split('.').at(-1))
    await result.saveAs(path)
    return readFile(path)
  }
  const png = await file()
  assert.equal(png.readUInt32BE(16), 2560)
  assert.equal(png.readUInt32BE(20), 1440)
  await dialog.locator('[data-dismiss]').click()
  await page.click('[data-export=video]')
  await save.waitFor()
  await save.click()
  await save.waitFor({ timeout: 120000 })
  assert.match(await save.textContent(), /Save (MP4|WebM)/)
  const video = await file()
  await page.waitForFunction(() => document.querySelector('.media-dialog video').readyState >= 2)
  await shot(dialog, 'orbital-video')
  console.log('Watermarked orbital PNG and video bytes', png.length, video.length)
})

test('Studio history, shortcut keys, focus exclusions and live transport', async (t) => {
  const page = await open(t, 'create/')
  await page.waitForSelector('main[aria-busy=false] #q')
  const key = async (value) => {
    await page.evaluate(() => document.activeElement.blur())
    await page.keyboard.press(value)
  }
  const value = () => page.inputValue('#q')
  await page.fill('#q', 'Fe')
  await key('Control+z')
  assert.equal(await value(), 'H₂O')
  await key('Control+Shift+z')
  assert.equal(await value(), 'Fe')
  const old = await page.inputValue('#instrument')
  await page.selectOption('#instrument', 'pad')
  await page.click('#undo')
  assert.equal(await page.inputValue('#instrument'), old)
  await page.click('#redo')
  assert.equal(await page.inputValue('#instrument'), 'pad')
  await page.fill('#q', 'H2O')
  await key('Control+z')
  assert.ok(await page.isVisible('[data-orbital-tools]'))
  await key('Control+y')
  assert.ok(await page.isHidden('[data-orbital-tools]'))
  await page.fill('#q', 'N2 + 3H2 ⇌ 2NH3')
  await page.click('[data-separate]')
  const first = await page.textContent('[data-species-formula]')
  await key('ArrowRight')
  const second = await page.textContent('[data-species-formula]')
  assert.notEqual(first, second)
  await key('Control+z')
  assert.equal(await page.textContent('[data-species-formula]'), first)
  await shot(page, 'undo')
  await key('Control+y')
  assert.equal(await page.textContent('[data-species-formula]'), second)
  await shot(page, 'redo')
  await key('ArrowLeft')
  assert.equal(await page.textContent('[data-species-formula]'), first)
  await page.fill('#q', 'H2O')
  await key('ArrowRight')
  assert.equal(await value(), 'CO₂')
  await key('ArrowLeft')
  assert.equal(await value(), 'H₂O')
  await key('m')
  assert.equal(await page.inputValue('#volume'), '0')
  await key('m')
  assert.equal(await page.inputValue('#volume'), '60')
  await page.focus('#q')
  await page.keyboard.press('End')
  await page.keyboard.type('m f?')
  assert.ok((await value()).endsWith('m F?'))
  assert.equal(await page.inputValue('#volume'), '60')
  assert.ok(await page.isHidden('#shortcuts'))
  await page.fill('#q', 'C')
  await key('Space')
  await page.waitForFunction(() => window.level?.() > 0.00001)
  await key('Space')
  await page.waitForSelector('#pause:disabled', { state: 'attached' })
  assert.match(await page.textContent('#play'), /Resume/)
  await key('Space')
  await page.waitForSelector('#pause:enabled', { state: 'attached' })
  await page.click('#stop')
  await key('f')
  await page.waitForFunction(() => !!document.fullscreenElement)
  await shot(page, 'fullscreen')
  await key('f')
  await page.waitForFunction(() => !document.fullscreenElement)
  await key('?')
  await page.waitForSelector('#shortcuts[open]')
  await shot(page, 'shortcuts')
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.click('#shortcut-help')
  await shot(page, 'shortcuts-mobile')
  await fit(page)
})

for (const theme of ['dark', 'light']) {
  test('navigation loader H through Og · ' + theme, async (t) => {
    const page = await open(t, 'about/', { theme })
    assert.ok(await page.locator('#element-loader').isHidden())
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.addInitScript(() => {
      window.timing = {}
      document.addEventListener('animationstart', (e) => {
        if (e.target.matches('#element-loader .ticker')) window.timing.started = performance.now()
        if (e.target.id === 'element-loader') window.timing.fade = performance.now()
      })
      document.addEventListener('animationend', (e) => {
        if (e.target.id === 'element-loader') window.timing.hidden = performance.now()
      })
    })
    await page.click('#nav a[href$="how-it-works/"]')
    await page.waitForURL('**/how-it-works/')
    await page.waitForFunction(() => window.timing?.hidden > 0)
    const timing = await page.evaluate(() => {
      const loader = document.querySelector('#element-loader')
      const ticker = loader.querySelector('.ticker')
      const sequence = [...ticker.querySelectorAll('b')].map((b) => b.textContent)
      const { delay, duration } = loader.getAnimations()[0].effect.getTiming()
      return {
        first: sequence[0],
        last: sequence.at(-1),
        count: sequence.length,
        delay,
        duration,
        visible: window.timing.hidden - window.timing.started,
        ...window.timing,
      }
    })
    await writeFile(join(dir, 'loader-' + theme + '.json'), JSON.stringify(timing, null, 2))
    console.log(theme, 'loader', timing)
    assert.equal(timing.first, 'H')
    assert.equal(timing.last, 'Og')
    assert.equal(timing.count, 118)
    assert.ok(timing.delay >= 900 && timing.delay <= 1050)
    // Scrub the already measured CSS animations to make the proof reproducible.
    for (const [name, time] of [
      ['H', 0],
      ['Og', 920],
    ]) {
      await page.evaluate((time) => {
        for (const animation of document
          .querySelector('#element-loader')
          .getAnimations({ subtree: true })) {
          if (animation instanceof CSSAnimation) {
            animation.pause()
            animation.currentTime = time
          }
        }
      }, time)
      await shot(page, 'loader-' + theme + '-' + name)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.ok(await page.locator('#element-loader').isHidden())
  })
}

test('orbital terms, scientific qualifiers and keyboard help across all locales', async (t) => {
  const page = await open(t, 'create/?q=Og&model=orbital')
  await page.waitForSelector('[data-orbital-tools]')
  for (const code of [...Object.keys(languages).slice(1), 'en-US']) {
    const m =
      code === 'en-US'
        ? {}
        : JSON.parse(await readFile(join(root, 'locales', code + '.json'), 'utf8'))
    await page.press('header [data-language]', 'Enter')
    await page.click('#languages button[value="' + code + '"]')
    await page.waitForSelector('#languages', { state: 'hidden' })
    assert.equal(await page.getAttribute('html', 'lang'), code)
    for (const [selector, text] of [
      ['[data-qualification]', 'Predicted configuration'],
      ['[data-shape]', 'Orbital shape'],
      ['#shortcut-title', 'Keyboard shortcuts'],
      ['#mute', 'Mute'],
    ])
      assert.equal(
        (await page.textContent(selector)).trim(),
        m[text] ?? text,
        code + ' ' + selector,
      )
    assert.equal(
      await page.getAttribute('[data-render] canvas', 'aria-label'),
      m['Orbital view'] ?? 'Orbital view',
    )
    assert.equal(await page.getAttribute('#undo', 'aria-label'), m.Undo ?? 'Undo')
    assert.equal(await page.getAttribute('#redo', 'aria-label'), m.Redo ?? 'Redo')
    await fit(page)
  }
})
