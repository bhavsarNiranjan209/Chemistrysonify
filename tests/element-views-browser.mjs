import assert from 'node:assert/strict'
import { makeScore } from '../src/audio/score.ts'
import { displayFormula } from '../src/viz/reference-structures.ts'

export async function verifyElementViews(page, base, elements, models, records) {
  // Observe actual WebGL draws so an empty canvas cannot pass the dimension check.
  await page.addInitScript(() => {
    const prototype = WebGL2RenderingContext.prototype
    const clear = prototype.clear
    prototype.clear = function (mask) {
      this.canvas.dataset.drawnInstances = ''
      clear.call(this, mask)
    }
    const draw = prototype.drawElementsInstanced
    prototype.drawElementsInstanced = function (mode, count, type, offset, instances) {
      draw.call(this, mode, count, type, offset, instances)
      this.canvas.dataset.drawnInstances += ' ' + instances
    }
  })
  const panel = page.locator('[data-reference-viewer]')
  const stage = panel.locator('[data-stage]')
  const dimension = panel.locator('[data-dimension]')
  const drawer = page.locator('#drawer')
  async function expectElement(element, view, form = 'standard') {
    const model = form === 'standard' ? models[element.symbol].form : null
    const molecule = model?.molecule && records.find((r) => r.formula === model.molecule)
    const particles =
      molecule?.atoms.length ?? model?.sites?.length ?? (model?.monatomic ? 1 : element.number + 1)
    await panel.waitFor()
    assert.equal(await page.locator('[data-form]').inputValue(), form, element.name)
    assert.equal(
      await panel.locator('[data-name]').innerText(),
      (molecule?.name ?? element.name) +
        ' · ' +
        displayFormula(molecule?.formula ?? element.symbol),
    )
    if (view === '3d') {
      await stage.scrollIntoViewIfNeeded()
      await stage.locator('canvas[role="img"][data-drawn-instances~="' + particles + '"]').waitFor()
      return
    }
    const svg = stage.locator('svg[role="group"]')
    await svg.waitFor()
    if (form === 'standard') {
      if (crystals[element.symbol]) {
        assert.equal(await stage.locator('[data-atom]').count(), crystals[element.symbol])
      }
      if (atomColors[element.symbol]) {
        assert.equal(await svg.locator('radialGradient, linearGradient').count(), 0)
        const fills = await svg
          .locator('[data-atom] circle')
          .evaluateAll((atoms) => atoms.map((atom) => atom.getAttribute('fill')))
        assert.deepEqual(fills, Array(particles).fill(atomColors[element.symbol]), element.name)
      }
    }
    assert.equal(
      await svg.locator('[data-atom] circle:not([fill="transparent"])').count(),
      particles,
    )
    assert.ok(
      await svg.evaluate((svg) => {
        const { width, height } = svg.viewBox.baseVal
        return [...svg.querySelectorAll(':scope > circle[fill="none"]')].every((ring) => {
          const { x, y, width: w, height: h } = ring.getBBox()
          return x >= 0 && y >= 0 && x + w <= width && y + h <= height
        })
      }),
      'Cropped shell for ' + element.symbol,
    )
  }

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(base + 'library/')
  const tile = (symbol) => page.locator('.tile[data-sym="' + symbol + '"]')
  const crystals = { Fe: 9, Cu: 14, Si: 18 }
  const atomColors = {
    Fe: '#c18361',
    Si: '#90bdb9',
    Na: '#c39ade',
    O: '#c5373e',
    Xe: '#b6c2e7',
    H: '#ffffff',
    C: '#41454b',
    N: '#365bc0',
  }
  for (const element of elements) {
    await tile(element.symbol).click()
    await panel.waitFor()
    await expectElement(element, '2d')
    await dimension.selectOption('3d')
    await expectElement(element, '3d')
    if (element.symbol === 'Fe') {
      assert.match(await panel.locator('[data-source-note]').innerText(), /bcc unit cell/)
      const canvas = await stage.locator('canvas[role="img"]').elementHandle()
      await drawer.locator('.pick').click()
      await drawer.locator('.fav').click()
      assert.equal(await canvas.evaluate((c) => c.isConnected), true)
      assert.equal(await panel.locator('[data-form]').inputValue(), 'standard')
    }
    await panel.locator('[data-form]').selectOption('atom')
    await expectElement(element, '3d', 'atom')
    if (element.symbol === 'Fe') {
      await panel.locator('[data-pick]').selectOption('1')
      assert.match(await panel.locator('[data-facts]').innerText(), /Electron · shell 1/)
    }
    await dimension.selectOption('2d')
    await expectElement(element, '2d', 'atom')
    await page.keyboard.press('Escape')
    await drawer.waitFor({ state: 'hidden' })
  }

  for (const element of elements) {
    await page.goto(base + 'elements/' + element.symbol.toLowerCase() + '/')
    await page.locator('[data-element-structure] summary').click()
    await expectElement(element, '2d')
    await dimension.selectOption('3d')
    await expectElement(element, '3d')
  }

  const og = elements.find((e) => e.symbol === 'Og')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(base + 'library/#og')
  await panel.waitFor()
  await expectElement(og, '2d')
  assert.ok(
    await stage.evaluate((host) => {
      const dots = [...host.querySelectorAll('[data-atom] circle')].map((c) => ({
        x: c.cx.baseVal.value,
        y: c.cy.baseVal.value,
        r: c.r.baseVal.value,
      }))
      return dots.every((a, i) =>
        dots.slice(i + 1).every((b) => Math.hypot(b.x - a.x, b.y - a.y) >= a.r + b.r),
      )
    }),
    'Oganesson electrons overlap in the phone drawer',
  )
  await page.reload()
  await panel.waitFor()
  assert.match(await panel.locator('[data-source-note]').innerText(), /Showing the neutral atom/)
  await dimension.selectOption('3d')
  await expectElement(og, '3d')
  assert.ok(await drawer.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: og.name, exact: true }).click()
  await expectElement(og, '3d')
  await panel.locator('[data-form]').selectOption('atom')
  await drawer.getByRole('link', { name: 'View in 3D' }).click()
  await page.locator('main[aria-busy="false"]').waitFor()
  await expectElement(og, '3d', 'atom')
  await page.locator('#mode').selectOption('shells')
  await expectElement(og, '3d', 'atom')
  assert.match(await page.locator('#chem-error').innerText(), /shell data are not available/i)
  assert.ok(await page.locator('#play').isDisabled())
  await page.locator('#visualizer input[value="2d"]').check()
  await expectElement(og, '2d', 'atom')

  await page.goto(base + 'library/')
  await page.locator('#trend-line').selectOption('all')
  await page.locator('#trend-play').click()
  await page.locator('main[aria-busy="false"]').waitFor()
  const choice = page.locator('[data-choice]')
  const property = await page.locator('#property').inputValue()
  const trendSymbols = makeScore({}, { mode: 'trend', trend: 'all', property }, elements).map(
    (note) => note.symbol,
  )
  assert.deepEqual(await choice.locator('option').allTextContents(), trendSymbols)
  await choice.selectOption('Fe')
  const iron = elements.find((e) => e.symbol === 'Fe')
  for (const view of ['2d', '3d', '2d']) {
    await page.locator('#visualizer input[value="' + view + '"]').check()
    await expectElement(iron, view)
    assert.ok(await page.locator('#structure').isHidden())
  }
  await page.reload()
  await expectElement(iron, '2d')

  await page.goto(base + 'library/?viz=legacy#fe')
  await expectElement(iron, '2d')
  assert.equal(await drawer.locator('#drawer-content > svg').count(), 0)
}
