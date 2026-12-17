import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { chromium } from 'playwright-core'
import { headersAt, readRules } from './host-headers.mjs'
import { verifyElementViews } from './element-views-browser.mjs'
import { verifyScientistViews } from './scientist-views-browser.mjs'
const root = resolve(process.env.QA_DIST || 'dist'),
  prefix = (process.env.BASE_PATH || '/').replace(/\/?$/, '/')
const rules = readRules(await readFile(resolve(root, '_headers'), 'utf8'))
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (!path.startsWith(prefix)) throw Error()
    const file = resolve(root, path.slice(prefix.length) + (path.endsWith('/') ? 'index.html' : ''))
    if (!file.startsWith(root + sep)) throw Error()
    const data = await readFile(file)
    res
      .writeHead(200, {
        'content-type':
          {
            '.html': 'text/html',
            '.js': 'application/javascript',
            '.css': 'text/css',
            '.json': 'application/json',
            '.svg': 'image/svg+xml',
            '.webp': 'image/webp',
          }[extname(file)] || 'application/octet-stream',
        ...headersAt(path, rules),
      })
      .end(data)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = 'http://127.0.0.1:' + server.address().port + prefix
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
})
try {
  const context = await browser.newContext({ reducedMotion: 'reduce' })
  const page = await context.newPage()
  const failures = []
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') failures.push(m.text())
  })
  page.setDefaultTimeout(8000)
  await page.goto(base + 'create/')
  const panel = page.locator('[data-reference-viewer]'),
    stage = panel.locator('[data-stage]'),
    q = page.locator('#q'),
    chooseView = (view) => page.locator('#visualizer input[value="' + view + '"]').check()
  const data = async (file) =>
    JSON.parse(await readFile(new URL('../src/data/' + file + '.json', import.meta.url)))
  const [records, els, playables, elementModels] = await Promise.all(
    ['viewer-structures', 'elements', 'playables', 'viewer-elements'].map(data),
  )
  const dir = resolve('.qa/structure-viewers')
  await mkdir(dir, { recursive: true })
  const examples = ['Water', 'Carbon dioxide', 'Methane', 'Ammonia', 'Ethanol']
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => localStorage.setItem('cs-theme', t), theme)
    await page.reload()
    await page.locator('main[aria-busy="false"]').waitFor()
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      for (const view of ['2d', '3d']) {
        await chooseView(view)
        for (const name of examples) {
          await q.fill(name)
          await stage
            .locator(view === '2d' ? 'svg[data-unused],svg[role=group]' : 'canvas[role=img]')
            .first()
            .waitFor()
          await stage.scrollIntoViewIfNeeded()
          await page.evaluate(
            () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
          )
          assert.ok((await panel.locator('[data-name]').innerText()).startsWith(name))
          const bounds = await panel.boundingBox()
          assert.ok(bounds.width <= width, 'viewer overflows ' + width)
          await panel.screenshot({
            path:
              dir +
              '/' +
              theme +
              '-' +
              width +
              '-' +
              view +
              '-' +
              name.replaceAll(' ', '-') +
              '.png',
            animations: 'disabled',
          })
        }
      }
    }
  }
  await chooseView('2d')
  await q.fill('water')
  const oxygen = stage.locator('[data-atom="0"]')
  await oxygen.focus()
  await page.keyboard.press('Enter')
  assert.match(await page.locator('[data-facts]').innerText(), /Oxygen/)
  await chooseView('3d')
  assert.equal(await page.locator('[data-pick] :checked').inputValue(), '0')
  for (const style of ['spacefill', 'sticks', 'ballstick']) {
    await page.locator('[data-appearance] input[value="' + style + '"]').check()
    await stage.locator('canvas[role=img]').waitFor()
  }
  await page.locator('#presets button[title="Glucose"]').click()
  await page.reload()
  await stage.locator('canvas[aria-label^="Glucose "]').waitFor()
  assert.equal(
    await page.locator('[data-pick] input').count(),
    records.find((r) => r.name === 'Glucose').atoms.length,
  )
  for (const view of ['2d', '3d']) {
    await chooseView(view)
    for (const record of records) {
      await q.fill(record.formula)
      const choices = page.locator('[data-choice]')
      if (await choices.isVisible()) await choices.selectOption(record.id)
      assert.equal(
        (await panel.locator('[data-name]').innerText()).split(' · ')[0],
        record.name,
        view + ' ' + record.name,
      )
      const scene = stage.locator(view === '2d' ? 'svg[role=group]' : 'canvas[role=img]')
      await scene.first().waitFor()
      assert.equal(await page.locator('[data-pick] input').count(), record.atoms.length)
    }
    for (const e of els) {
      await q.fill(e.symbol)
      assert.equal(await page.locator('[data-form]').inputValue(), 'standard')
      await page.locator('[data-form]').selectOption('atom')
      await stage
        .locator(view === '2d' ? 'svg[role=group]' : 'canvas[role=img]')
        .first()
        .waitFor()
      assert.equal(await page.locator('[data-pick] input').count(), e.number + 1)
      await page.locator('[data-form]').selectOption('standard')
      const form = elementModels[e.symbol].form
      const particles = !form
        ? e.number + 1
        : form.molecule
          ? records.find((r) => r.formula === form.molecule).atoms.length
          : form.monatomic
            ? 1
            : form.sites.length
      assert.equal(await page.locator('[data-pick] input').count(), particles, e.name + ' form')
      if (!form)
        assert.match(
          await panel.locator('[data-source-note]').innerText(),
          /Showing the neutral atom/,
        )
      if (view === '2d') assert.equal(await stage.locator('[data-atom]').count(), particles)
      else await stage.locator('canvas[role="img"]').waitFor()
    }
    for (const r of playables.filter((p) => p.mode === 'reaction')) {
      await q.fill(r.formula)
      if (view === '2d') await stage.locator('.structure-scheme figure').first().waitFor()
      else {
        await page.locator('[data-play-reaction]').click()
        await stage.locator('canvas[role=img]').waitFor()
      }
    }
  }
  await page.evaluate(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      draw.call(this, image, ...args)
      if (this.canvas.width === 1100 && window.exportLayers)
        window.exportLayers.push({ id: image.id, width: image.width, height: image.height })
    }
  })
  for (const formula of ['H2O', '2H2 + O2 -> 2H2O']) {
    await q.fill(formula)
    for (const view of ['2d', '3d']) {
      await chooseView(view)
      await stage
        .locator(view === '2d' ? 'svg' : 'canvas[role="img"]')
        .first()
        .waitFor()
      await page.evaluate(() => {
        window.exportLayers = []
      })
      const download = page.waitForEvent('download')
      await page.locator('#png').click()
      assert.equal(await (await download).failure(), null)
      const layers = await page.evaluate(() => window.exportLayers)
      assert.deepEqual(
        layers.map((l) => l.id),
        ['', 'spectrum', 'roll'],
      )
      assert.ok(
        layers[0].width > 150 && layers[0].height > 100,
        'Reference structure missing from PNG',
      )
    }
  }
  await q.fill('Xx')
  assert.ok((await stage.innerText()).trim())
  await page.goto(base + 'elements/fe/')
  await page.locator('[data-element-structure] summary').click()
  await stage.locator('svg').waitFor()
  await panel.locator('[data-dimension]').selectOption('3d')
  await stage.locator('canvas').first().waitFor()
  await verifyElementViews(page, base, els, elementModels, records)
  const scientistCount = await verifyScientistViews(page, base, await data('scientists'), playables)
  const fallback = await context.newPage()
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' && !window.webglAvailable ? null : get.call(this, type, ...args)
    }
  })
  await fallback.goto(base + 'create/?q=H2O&view=3d')
  await fallback.locator('[data-stage] svg').waitFor()
  assert.match(await fallback.locator('[data-source-note]').innerText(), /WebGL is unavailable/)
  await fallback.goto(base + 'library/#fe')
  await fallback.locator('[data-dimension]').selectOption('3d')
  await fallback.locator('[data-source-note]').filter({ hasText: 'WebGL is unavailable' }).waitFor()
  await fallback.locator('[data-stage] svg').waitFor()
  await fallback.evaluate(() => {
    window.webglAvailable = true
  })
  await fallback.locator('[data-dimension]').selectOption('2d')
  await fallback.locator('[data-dimension]').selectOption('3d')
  await fallback.locator('[data-stage] canvas[role="img"]').waitFor()
  await fallback.goto(base + '3d/')
  const projection = fallback.locator('#model-stage [data-render] svg')
  await projection.waitFor()
  assert.equal(await projection.getAttribute('aria-label'), 'Water structure')
  const coordinates = () =>
    projection
      .locator('[data-atom] circle')
      .evaluateAll((atoms) =>
        atoms.map((atom) => [atom.getAttribute('cx'), atom.getAttribute('cy')]),
      )
  const initial = await coordinates()
  await fallback.locator('#rotation').press('ArrowRight')
  assert.notDeepEqual(await coordinates(), initial)
  await fallback.locator('#reset-view').click()
  assert.deepEqual(await coordinates(), initial)
  await fallback.locator('#model-formula').selectOption('CH4')
  assert.equal(await projection.locator('[data-atom]').count(), 5)
  await fallback.close()
  assert.deepEqual(failures, [])
  console.log(
    'Verified ' +
      records.length +
      ' named structures, ' +
      els.length +
      ' elements in the Library, element pages and Create, ' +
      scientistCount +
      ' scientist items in both dimensions, standard forms, reaction playback, WebGL fallback and 40 screenshot cases.',
  )
} finally {
  await browser.close()
  await new Promise((done) => server.close(done))
}
