import assert from 'node:assert/strict'
import { makeScore } from '../src/audio/score.ts'
import { orbitalData } from '../src/chem/orbitals.ts'

export async function verifyElementViews(page, base, elements) {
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
  async function expectElement(element, view) {
    await panel.waitFor()
    const canvas = stage.locator('canvas[aria-label="Orbital view"]')
    await canvas.scrollIntoViewIfNeeded()
    await canvas.waitFor()
    if (await dimension.count()) assert.equal(await dimension.inputValue(), view)
    else assert.ok(await page.locator('#visualizer input[value="' + view + '"]').isChecked())
    assert.equal(
      await panel.locator('[data-name]').innerText(),
      element.name + ' · ' + element.symbol,
    )
    assert.equal(await panel.locator('[data-form],[data-ball-stick],[data-orbital]').count(), 0)
    assert.deepEqual(
      await panel.locator('[data-shells] button').allTextContents(),
      orbitalData(element.symbol).element.shells.map((n, i) => 'n' + (i + 1) + ' · ' + n + 'e⁻'),
    )
    await page.waitForFunction(
      (c) =>
        c.getContext('2d').getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1)
          .data[3] > 0,
      await canvas.elementHandle(),
    )
  }

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(base + 'library/')
  const tile = (symbol) => page.locator('.tile[data-sym="' + symbol + '"]')
  for (const element of elements) {
    await tile(element.symbol).click()
    await panel.waitFor()
    await expectElement(element, '2d')
    await dimension.selectOption('3d')
    await expectElement(element, '3d')
    if (element.symbol === 'Fe') {
      const canvas = await stage.locator('canvas[role="img"]').elementHandle()
      await drawer.locator('.pick').click()
      await drawer.locator('.fav').click()
      assert.equal(await canvas.evaluate((c) => c.isConnected), true)
    }
    await dimension.selectOption('2d')
    await expectElement(element, '2d')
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
  assert.equal(await stage.locator('[data-atom]').count(), 0)
  await page.reload()
  await panel.waitFor()
  assert.match(await panel.locator('[data-qualification]').innerText(), /Predicted/)
  await dimension.selectOption('3d')
  await expectElement(og, '3d')
  assert.ok(await drawer.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  await page.keyboard.press('Escape')
  await page.locator('#list').click()
  await page.getByRole('button', { name: og.name, exact: true }).click()
  await expectElement(og, '3d')
  await drawer.getByRole('link', { name: 'View in 3D' }).click()
  await page.locator('main[aria-busy="false"]').waitFor()
  await expectElement(og, '3d')
  await page.locator('#mode').selectOption('shells')
  await expectElement(og, '3d')
  assert.equal(await page.locator('#chem-error').innerText(), '')
  assert.match(await page.locator('#input-tip').innerText(), /Og · Predicted configuration/)
  assert.equal(await page.locator('#status').textContent(), '7 notes ready.')
  assert.ok(await page.locator('#play').isEnabled())
  await page.locator('#visualizer input[value="2d"]').check()
  await expectElement(og, '2d')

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
