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
    await page.goto(base + 'discover/', { waitUntil: 'networkidle' })
    await page.locator('main[aria-busy=false]').waitFor()
    const cards = page.locator('.special-card:visible')
    const search = page.locator('#search')
    async function openModel() {
      const link = cards.getByRole('link', { name: '2D/3D', exact: true })
      assert.equal(await link.count(), 1)
      assert.equal(await cards.locator('[data-action]').count(), 1)
      await link.press('Enter')
      await page.waitForURL((url) => url.pathname === new URL('create/', base).pathname)
      await page.locator('main[aria-busy=false]').waitFor()
    }
    const discover = async () => {
      await page.goto(base + 'discover/')
      await page.locator('main[aria-busy=false]').waitFor()
    }
    assert.equal(await cards.count(), 8)
    assert.equal(await page.locator('[data-category-id]').count(), 8)
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
    await page.screenshot({
      path: '.qa/special-chemistry/discover-dark.png',
      animations: 'disabled',
    })
    assert.equal(await page.locator('#theme').count(), 0)
    await page.locator('[data-next]').click()
    assert.ok(await page.locator('#special-cards').evaluate((e) => e.scrollLeft > 0))
    await page.locator('[data-prev]').click()
    await page.locator('#special-all').click()
    assert.equal(await cards.count(), 156)
    assert.equal(await page.locator('#elements, #special-only').count(), 0)
    await page.locator('[data-category-id="2"]').click()
    assert.equal(await cards.count(), 24)
    await search.fill('photosynthesis')
    assert.equal(await cards.count(), 1)
    await cards.locator('[data-action=play]').click()
    await page.getByText('Playing Photosynthesis', { exact: true }).waitFor()
    await cards.locator('[data-playing]').click()
    assert.equal(page.url(), base + 'discover/')
    await openModel()
    await page.locator('.structure-scheme svg').first().waitFor()
    assert.equal(await page.inputValue('#mode'), 'reaction')
    assert.equal(await page.locator('.species-model svg').count(), 4)
    await discover()
    await search.fill('C₈H₁₀N₄O₂')
    assert.equal(await cards.count(), 1)
    await openModel()
    await page.check('#visualizer [value="3d"]')
    await page.locator('[data-stage] canvas, [data-stage] svg').first().waitFor()
    assert.match(await page.locator('[data-name]').innerText(), /Caffeine/)
    assert.match(
      await page.locator('[data-reference-link]').getAttribute('href'),
      /compound\/2519$/,
    )
    await discover()
    await search.fill('Styrene')
    await openModel()
    await page.locator('[data-stage] svg[aria-label="Styrene structure"]').waitFor()
    await page.selectOption('#instrument', 'bell')
    assert.equal(new URL(page.url()).searchParams.get('structure'), 'special-7501')
    await page.fill('#q', 'H2O')
    await page.locator('[data-stage] svg[aria-label="Water structure"]').waitFor()
    assert.equal(new URL(page.url()).searchParams.has('structure'), false)
    await page.click('#undo')
    await page.locator('[data-stage] svg[aria-label="Styrene structure"]').waitFor()
    await discover()
    await page.locator('#special-all').click()
    await search.fill('unknown chemistry')
    assert.ok(await page.locator('#special-empty').isVisible())
    await page.locator('#special-all').click()
    assert.equal(await cards.count(), 156)
    await page.locator('#special-all').click()
    assert.equal(await cards.count(), 8)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.reload({ waitUntil: 'networkidle' })
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({
      path: '.qa/special-chemistry/discover-mobile.png',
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
