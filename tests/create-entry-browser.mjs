import assert from 'node:assert/strict'

export async function verifyCreateEntry(browser, base) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    await page.goto(base + 'library/#special-cards', { waitUntil: 'commit' })
    await page.waitForURL(base + 'discover/#special-cards')
    await page.locator('main[aria-busy=false]').waitFor()
    assert.equal(await page.locator('.special-card:visible').count(), 156)
    for (const slug of ['elements', 'molecules', 'reactions', 'discover', 'create']) {
      await page.locator('.site-footer .links a[href$="/' + slug + '/"]').click()
      await page.waitForURL(base + slug + '/')
    }
    await page.goto(base + '3d/?q=O2', { waitUntil: 'commit' })
    await page.waitForURL((url) => url.pathname === new URL('create/', base).pathname)
    await page.locator('main[aria-busy=false]').waitFor()
    const field = page.locator('#q')
    assert.equal(await field.inputValue(), 'O₂')
    const toggle = page.locator('[data-toggle=vibrate]')
    assert.ok(await toggle.isVisible())
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
    await toggle.click()
    assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
    for (const [input, display, query] of [
      ['NA', 'Na', 'Na'],
      ['nacl', 'NaCl', 'NaCl'],
      ['co2', 'CO₂', 'CO2'],
      ['Co', 'Co', 'Co'],
      ['2h2 + o2 -> 2h2o', '2H₂ + O₂ -> 2H₂O', '2H2 + O2 -> 2H2O'],
      ['h2o', 'H₂O', 'H2O'],
    ]) {
      await field.fill('')
      await field.pressSequentially(input)
      assert.equal(await field.inputValue(), display)
      assert.equal(new URL(page.url()).searchParams.get('q'), query)
    }
    await field.press('Home')
    await field.press('ArrowRight')
    await field.press('Delete')
    await field.press('2')
    assert.equal(await field.inputValue(), 'H₂O')
    assert.equal(await field.evaluate((input) => input.selectionStart), 2)
  } finally {
    await page.close()
  }
}
