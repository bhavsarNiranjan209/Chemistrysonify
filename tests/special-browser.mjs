import assert from 'node:assert/strict'

export async function verifySpecial(browser, base) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
    hasTouch: true,
  })
  const page = await context.newPage()
  page.setDefaultTimeout(7500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  try {
    await page.goto(base + 'library/', { waitUntil: 'networkidle' })
    await page.locator('main[aria-busy=false]').waitFor()
    const cards = page.locator('.special-card:visible')
    const search = page.locator('#search')
    const only = page.locator('#special-only')
    const model = page.locator('#special-model')
    assert.equal(await cards.count(), 8)
    assert.equal(await page.locator('[data-category-id]').count(), 8)
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
    await page.screenshot({
      path: '.qa/special-chemistry/library-dark.png',
      animations: 'disabled',
    })
    assert.equal(await page.locator('#theme').count(), 0)
    await page.locator('[data-next]').click()
    assert.ok(await page.locator('#special-cards').evaluate((e) => e.scrollLeft > 0))
    await page.locator('[data-prev]').click()
    await page.locator('#special-all').click()
    assert.equal(await cards.count(), 156)
    assert.ok(await only.isChecked())
    assert.ok(await page.locator('#elements').isHidden())
    await page.locator('[data-category-id="2"]').click()
    assert.equal(await cards.count(), 24)
    await search.fill('photosynthesis')
    assert.equal(await cards.count(), 1)
    await cards.locator('[data-action=play]').click()
    await page.getByText('Playing Photosynthesis', { exact: true }).waitFor()
    await cards.locator('[data-playing]').click()
    await cards.locator('[data-action="2d"]').click()
    await model.locator('.structure-scheme svg').first().waitFor()
    assert.equal(await model.locator('figure figure').count(), 4)
    await page.keyboard.press('Escape')
    assert.ok(
      await cards.locator('[data-action="2d"]').evaluate((e) => document.activeElement === e),
    )
    await page.locator('[data-category-id="2"]').click()
    await search.fill('C₈H₁₀N₄O₂')
    assert.equal(await cards.count(), 1)
    await cards.locator('[data-action="3d"]').click()
    await model.locator('[data-stage] canvas, [data-stage] svg').first().waitFor()
    assert.match(await model.locator('[data-name]').innerText(), /Caffeine/)
    assert.match(
      await model.locator('[data-reference-link]').getAttribute('href'),
      /compound\/2519$/,
    )
    await model.locator('.close').click()
    await search.fill('Styrene')
    await cards.locator('[data-action="2d"]').click()
    await page.evaluate(() => {
      navigator.share = async ({ url }) => {
        window.sharedUrl = url
      }
    })
    await model.locator('[data-export=share]').click()
    const studio = await context.newPage()
    const shared = new URL(await page.evaluate(() => window.sharedUrl))
    await studio.goto(base + 'create/' + shared.search)
    await studio.locator('[data-stage] svg[aria-label="Styrene structure"]').waitFor()
    await studio.selectOption('#instrument', 'bell')
    assert.equal(new URL(studio.url()).searchParams.get('structure'), 'special-7501')
    await studio.fill('#q', 'H2O')
    await studio.locator('[data-stage] svg[aria-label="Water structure"]').waitFor()
    assert.equal(new URL(studio.url()).searchParams.has('structure'), false)
    await studio.click('#undo')
    await studio.locator('[data-stage] svg[aria-label="Styrene structure"]').waitFor()
    await studio.close()
    await model.locator('.close').click()
    await search.fill('unknown chemistry')
    assert.ok(await page.locator('#special-empty').isVisible())
    await page.locator('#special-all').click()
    await only.uncheck()
    assert.equal(await page.locator('.tile').count(), 118)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.reload({ waitUntil: 'networkidle' })
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({
      path: '.qa/special-chemistry/library-mobile.png',
      animations: 'disabled',
    })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const session = await context.newCDPSession(page)
    const track = page.locator('#special-cards')
    const y = Math.round((await track.boundingBox()).y + 32)
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 320, y }],
    })
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 190, y }],
    })
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 45, y }],
    })
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForFunction(() => document.querySelector('#special-cards').scrollLeft > 120)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}
