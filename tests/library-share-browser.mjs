import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { chromium } from 'playwright-core'
import { plainDigits } from '../src/chem/formula-case.ts'
import { collections } from '../src/data/special.ts'
import { specialInputs } from '../src/viz/special-structures.ts'
import { headersAt, readRules } from './host-headers.mjs'

const root = resolve(process.env.QA_DIST || 'dist')
const rules = readRules(await readFile(resolve(root, '_headers'), 'utf8'))
const base = new URL(process.env.BASE_PATH || '/', 'http://localhost/').href.replace(/\/?$/, '/')
const errors = []
const evidence = []
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
try {
  const context = await browser.newContext({ reducedMotion: 'reduce' })
  await context.route(base + '**', async (route) => {
    const path = new URL(route.request().url()).pathname
    const file = resolve(
      root,
      path.slice(new URL(base).pathname.length) + (path.endsWith('/') ? 'index.html' : ''),
    )
    assert.ok(file.startsWith(root + sep))
    await route.fulfill({ path: file, headers: headersAt(path, rules) })
  })
  await context.addInitScript(() => {
    navigator.share = async ({ url }) => {
      window.sharedUrl = url
    }
  })
  const library = await context.newPage()
  const studio = await context.newPage()
  for (const page of [library, studio]) {
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
  }
  const stage = studio.locator('[data-stage]')
  const names = () => stage.locator('.structure-scheme figcaption span').allTextContents()
  async function capture(page, button) {
    await page.evaluate(() => {
      window.sharedUrl = null
    })
    assert.ok(await button.isVisible())
    await button.press('Enter')
    const url = new URL(await page.evaluate(() => window.sharedUrl))
    assert.equal(url.pathname, new URL('create/', base).pathname)
    return url.searchParams
  }
  async function reopen(params) {
    await studio.goto(base + 'create/?' + params)
    await studio.locator('main[aria-busy=false]').waitFor()
    assert.equal(plainDigits(await studio.inputValue('#q')), params.get('q'))
    assert.ok(await studio.isEnabled('#play'))
    assert.equal(await studio.textContent('#chem-error'), '')
  }
  async function checkModel(record) {
    assert.equal(
      await stage.locator('svg[role=group]').getAttribute('aria-label'),
      record.name + ' structure',
    )
    assert.equal(await studio.getAttribute('[data-reference-link]', 'href'), record.source)
  }
  await library.goto(base + 'discover/')
  await library.locator('main[aria-busy=false]').waitFor()
  await library.click('#special-all')
  const cards = await library
    .locator('article.special-card:visible')
    .evaluateAll((nodes) => nodes.map((n) => [n.dataset.group, n.dataset.index]))
  for (const [group, index] of cards) {
    const item = collections[group].items[index]
    const card = library.locator('article[data-group="' + group + '"][data-index="' + index + '"]')
    const action = card.getByRole('link', { name: '2D/3D', exact: true })
    assert.equal(await action.count(), 1, item.name)
    const url = new URL(await action.getAttribute('href'), base)
    assert.equal(url.pathname, new URL('create/', base).pathname)
    const link = url.searchParams
    if (item.kind === 'element') {
      assert.equal(link.get('el'), item.formula)
      await studio.goto(url.href)
      await studio.locator('main[aria-busy=false]').waitFor()
      assert.equal(await studio.inputValue('#q'), item.formula)
      assert.equal(await studio.inputValue('#mode'), 'element')
      await stage.locator('canvas[aria-label="Orbital view"]').waitFor()
      evidence.push({ name: item.name, kind: item.kind, link: String(link) })
      continue
    }
    assert.equal(link.get('q'), item.formula, item.name)
    const expected = specialInputs(item)
    await reopen(link)
    if (item.kind === 'compound') {
      await checkModel(expected.records[0])
      assert.equal(link.get('structure'), expected.records[0].id)
      evidence.push({ name: item.name, kind: item.kind, link: String(link) })
    } else {
      const { records, coefficients } = expected.reaction
      const ids = records.map((r) => r.id).join(',')
      const titles = records.map((r) => r.name)
      assert.equal(link.get('structure'), ids)
      assert.equal(await studio.inputValue('#mode'), 'reaction')
      assert.equal(await stage.getAttribute('data-layout'), 'together')
      assert.deepEqual(await names(), titles, item.name)
      assert.equal(await stage.locator('.species-model svg').count(), records.length)
      const last = records.length - 1
      await studio.locator('[data-separate]').press('Enter')
      await studio.locator('[data-stepper-dot="' + last + '"]').press('Enter')
      const separate = await capture(studio, studio.locator('#share'))
      await reopen(separate)
      assert.equal(await stage.getAttribute('data-layout'), 'separate')
      await checkModel(records[last])
      for (const [i, record] of records.entries()) {
        await studio.locator('[data-stepper-dot="' + i + '"]').press('Enter')
        await checkModel(record)
        assert.equal(
          await studio.textContent('[data-species-coefficient]'),
          String(coefficients[i]),
        )
      }
      await studio.selectOption('#instrument', 'bell')
      const reshare = await capture(studio, studio.locator('#share'))
      assert.equal(reshare.get('structure'), ids)
      assert.equal(reshare.get('step'), String(last))
      assert.equal(reshare.get('layout'), 'separate')
      await studio.locator('[data-together]').press('Enter')
      assert.deepEqual(await names(), titles)
      await studio.waitForURL((url) => url.searchParams.get('layout') === 'together')
      if (item.name === 'Sucrose hydrolysis') {
        await studio.fill('#q', 'H2O')
        await studio.waitForURL((url) => url.searchParams.get('q') === 'H2O')
        const edited = new URL(studio.url()).searchParams
        for (const key of ['structure', 'layout', 'step']) assert.ok(!edited.has(key))
        await studio.click('#undo')
        assert.deepEqual(await names(), titles)
        await reopen(reshare)
        await checkModel(records[last])
        const old = new URLSearchParams({
          q: item.formula,
          subject: item.formula + ' · ' + item.name,
        })
        await reopen(old)
        assert.deepEqual(await names(), titles)
        separate.set('step', '999')
        separate.set('view', '3d')
        await reopen(separate)
        await stage.locator('canvas[role=img]').waitFor()
        assert.equal(await studio.getAttribute('[data-reference-link]', 'href'), records[0].source)
        await studio.click('[data-together]')
        await stage.locator('.species-model canvas[role=img]').last().waitFor()
        assert.deepEqual(await names(), titles)
        assert.equal(await stage.locator('.species-model canvas[role=img]').count(), records.length)
      }
      evidence.push({
        name: item.name,
        kind: item.kind,
        titles,
        together: String(link),
        separate: String(reshare),
      })
    }
    if (evidence.length % 20 === 0) console.log(evidence.length, 'links checked')
  }
  const count = (kind) =>
    new Set(evidence.filter((row) => row.kind === kind).map((row) => row.name)).size
  assert.equal(count('element'), 29)
  assert.equal(count('reaction'), 24)
  assert.equal(count('compound'), 102)
  assert.deepEqual(errors, [])
  console.log(
    'PASS 29 elements, 24 reactions in Together and Separate, all species and sources, 102 compounds, no browser errors.',
  )
} finally {
  await browser.close()
  await mkdir('.qa', { recursive: true })
  await writeFile('.qa/library-share.json', JSON.stringify({ errors, evidence }, null, 2))
}
