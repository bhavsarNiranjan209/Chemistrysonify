import assert from 'node:assert/strict'

export async function verifyViewer(page, context, base, viewerRequests, errors) {
  const fallback = await context.newPage()
  await fallback.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : original.call(this, type, ...args)
    }
  })
  fallback.on('pageerror', (e) => errors.push(e.message))
  await fallback.goto(base + 'create/?viz=legacy&el=Fe&form=atom&view=3d')
  await fallback
    .getByText(/WebGL is unavailable/)
    .first()
    .waitFor()
  await fallback.getByText(/Electrons per shell 2, 8, 14, 2/).waitFor()
  const fe = fallback.locator('[data-stage] svg[aria-label="Iron structure"]')
  const light = await fe.screenshot()
  await fallback.locator('#theme').click()
  assert.notDeepEqual(await fe.screenshot(), light)
  await fallback.locator('#theme').click()
  await fallback.close()

  await page.addInitScript(() => {
    const original = WebGL2RenderingContext.prototype,
      create = original.createBuffer,
      del = original.deleteBuffer
    const buffers = new Set()
    window.viewerBufferCount = () => buffers.size
    original.createBuffer = function () {
      const b = create.call(this)
      if (b) buffers.add(b)
      return b
    }
    original.deleteBuffer = function (b) {
      buffers.delete(b)
      return del.call(this, b)
    }
  })
  // The page previously visited Home, whose visible exhibit uses this same module.
  viewerRequests.length = 0
  await page.goto(base + 'create/?viz=legacy&q=CH4', { waitUntil: 'networkidle' })
  assert.equal(viewerRequests.length, 0)
  await page.locator('#visualizer input[value="3d"]').check()
  const viewer = page.locator('[data-reference-viewer]'),
    host = viewer.locator('[data-stage]')
  const drawing = host.locator('canvas[aria-label="Methane ballstick model"]')
  await drawing.waitFor()
  await drawing.scrollIntoViewIfNeeded()
  await page.waitForFunction(() => window.viewerBufferCount() > 0)
  const frames = () =>
    page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
  const photo = async () => {
    await frames()
    return host.screenshot()
  }
  const before = await photo()
  async function center() {
    await host.scrollIntoViewIfNeeded()
    const box = await host.boundingBox()
    return [box.x + box.width / 2, box.y + box.height / 2]
  }
  let [x, y] = await center()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 40, y + 17, { steps: 6 })
  await page.mouse.up()
  assert.notDeepEqual(await photo(), before)
  await page.locator('[data-reset-view]').click()
  await host.focus()
  await page.keyboard.press('ArrowRight')
  assert.notDeepEqual(await photo(), before)
  await page.keyboard.press('0')
  await page.keyboard.press('+')
  assert.notDeepEqual(await photo(), before)
  await page.keyboard.press('0')
  ;[x, y] = await center()
  await page.mouse.move(x, y)
  await page.mouse.wheel(0, -160)
  assert.notDeepEqual(await photo(), before)
  await page.keyboard.press('0')
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(x + 50, y + 10, { steps: 4 })
  await page.mouse.up({ button: 'right' })
  assert.notDeepEqual(await photo(), before)
  await page.mouse.dblclick(x, y)
  await host.focus()
  await page.keyboard.press('0')
  await page.locator('[data-toggle="labels"]').click()
  assert.equal(await page.locator('[data-toggle="labels"]').getAttribute('aria-pressed'), 'false')
  await page.locator('[data-pick] input[value="1"]').check()
  assert.ok((await page.locator('[data-facts]').innerText()).includes('Atomic weight'))
  await page.locator('#q').fill('C6H12O6')
  const choice = page.locator('[data-choice]')
  await choice.selectOption({ label: 'Fructose' })
  await host.locator('canvas[aria-label^="Fructose "]').waitFor()
  await page.locator('#q').fill('CH4')
  await page.locator('[data-appearance] input[value="spacefill"]').check()
  assert.equal(new URL(page.url()).searchParams.get('style'), 'spacefill')
  await page.reload()
  await page.locator('canvas[aria-label="Methane spacefill model"]').waitFor()
  assert.equal(await page.locator('[data-appearance] :checked').inputValue(), 'spacefill')
  await page.locator('[data-appearance] input[value="sticks"]').check()
  await page.locator('#q').fill('NaCl')
  await host.locator('canvas[aria-label^="Sodium chloride "]').waitFor()
  await page.locator('#q').fill('water')
  await host.locator('canvas[aria-label="Water sticks model"]').waitFor()
  await host.scrollIntoViewIfNeeded()
  await frames()
  const allocated = await page.evaluate(() => window.viewerBufferCount())
  for (let i = 0; i < 6; i++) {
    for (const [formula, name] of [
      ['CH4', 'Methane'],
      ['H2O', 'Water'],
    ]) {
      await page.locator('#q').fill(formula)
      await page.locator('canvas[aria-label="' + name + ' sticks model"]').waitFor()
      await frames()
    }
  }
  const after = await page.evaluate(() => window.viewerBufferCount())
  assert.ok(after <= allocated + 2, 'GPU buffer growth: ' + allocated + ' to ' + after)
  await page.locator('#q').fill('2H2 + O2 -> 2H2O')
  const stepper = host.locator('[data-species-nav]')
  const together = host.locator('[data-together]'),
    separate = host.locator('[data-separate]')
  await host.locator('.structure-scheme canvas[role=img]').first().waitFor()
  assert.equal(await host.locator('.structure-scheme figure').count(), 3)
  assert.equal(await viewer.locator('[data-reaction-stepper]').count(), 0)
  await separate.click()
  const dots = stepper.locator('[data-stepper-dot]')
  const checkStep = async (index, name, count, formula, atoms) => {
    await host.locator('canvas[aria-label^="' + name + ' "]').waitFor()
    assert.ok(await stepper.isVisible())
    assert.equal(await stepper.locator('[data-species-formula]').innerText(), formula)
    assert.equal(await stepper.locator('[data-species-coefficient]').innerText(), String(count))
    assert.equal(await dots.nth(index).getAttribute('aria-current'), 'step')
    assert.equal(await page.locator('[data-pick] input').count(), atoms)
  }
  await checkStep(0, 'Hydrogen', 2, 'H₂', 2)
  assert.equal(await dots.count(), 3)
  assert.ok(await stepper.locator('[data-stepper-prev]').isDisabled())
  await stepper.locator('[data-stepper-next]').click()
  await checkStep(1, 'Oxygen', 1, 'O₂', 2)
  await dots.last().click()
  await checkStep(2, 'Water', 2, 'H₂O', 3)
  assert.ok(await stepper.locator('[data-stepper-next]').isDisabled())
  await host.press('ArrowLeft')
  await checkStep(1, 'Oxygen', 1, 'O₂', 2)
  await stepper.locator('[data-stepper-prev]').click()
  await checkStep(0, 'Hydrogen', 2, 'H₂', 2)
  await page.locator('[data-play-reaction]').click()
  await host
    .locator('canvas[aria-label^="Reactants"],canvas[aria-label^="Products"]')
    .first()
    .waitFor()
  assert.ok(await stepper.isHidden())
  await page.locator('[data-play-reaction]').click()
  await checkStep(0, 'Hydrogen', 2, 'H₂', 2)
  await page.locator('#visualizer input[value="2d"]').check()
  await host.locator('svg [data-atom]').first().waitFor()
  assert.ok(await stepper.isVisible())
  await host.press('ArrowRight')
  assert.equal(await stepper.locator('[data-species-formula]').innerText(), 'O₂')
  await together.click()
  assert.ok(await stepper.isHidden())
  assert.equal(await host.locator('.structure-scheme figure:has(svg)').count(), 3)
  const requests = viewerRequests.length
  await page.locator('#visualizer input[value="2d"]').check()
  await page.locator('#visualizer input[value="3d"]').check()
  assert.equal(viewerRequests.length, requests)
  await host
    .locator('canvas[role=img]:visible')
    .first()
    .evaluate((el) => el.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await viewer.getByText(/WebGL is unavailable/).waitFor()
  await host.locator('svg').first().waitFor()
  await page.goto(base + 'library/#fe')
  await page.getByRole('link', { name: 'View in 3D' }).click()
  await page
    .locator('[data-reference-viewer] [data-source-note]')
    .filter({ hasText: 'bcc unit cell' })
    .waitFor()
  assert.equal(new URL(page.url()).searchParams.get('el'), 'Fe')
  await page.locator('[data-form]').selectOption('atom')
  await viewer
    .locator('[data-source-note]')
    .filter({ hasText: 'Electrons per shell 2, 8, 14, 2' })
    .waitFor()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForFunction(() => document.querySelector('[data-toggle="rotate"]').disabled)
  assert.equal(await page.locator('[data-appearance] input').isDisabled(), true)
  await page.locator('[data-reset-view]').click()
  await host.scrollIntoViewIfNeeded()
  const baseline = await photo()
  const touch = await context.newCDPSession(page)
  let [cx, cy] = await center()
  const send = (type, pts) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: pts.map(([dx, dy], i) => ({ id: i + 1, x: cx + dx, y: cy + dy })),
    })
  for (const [start, end] of [
    [[[0, 0]], [[47, 14]]],
    [
      [
        [-35, 0],
        [35, 0],
      ],
      [
        [-65, 0],
        [65, 0],
      ],
    ],
    [
      [
        [-35, 0],
        [35, 0],
      ],
      [
        [-10, 20],
        [60, 20],
      ],
    ],
  ]) {
    await page.locator('[data-reset-view]').click()
    ;[cx, cy] = await center()
    await send('touchStart', start)
    for (const t of [0.25, 0.5, 0.75, 1])
      await send(
        'touchMove',
        start.map(([x, y], i) => [x + (end[i][0] - x) * t, y + (end[i][1] - y) * t]),
      )
    await send('touchEnd', [])
    assert.notDeepEqual(await photo(), baseline)
  }
  // Use empty stage space so the gesture tests camera reset without also selecting an atom.
  await host.scrollIntoViewIfNeeded()
  const stageBounds = await host.boundingBox()
  cx = stageBounds.x + stageBounds.width * 0.08
  cy = stageBounds.y + stageBounds.height * 0.2
  for (let i = 0; i < 2; i++) {
    await send('touchStart', [[0, 0]])
    await send('touchEnd', [])
  }
  assert.deepEqual(await photo(), baseline)
  await page.locator('[data-toggle="labels"]').click()
  const labelled = await photo()
  await page.locator('#theme').click()
  assert.notDeepEqual(await photo(), labelled)
  await page.locator('#theme').click()
  await page.locator('#mode').selectOption('shells')
  await page.locator('#play').click()
  await page.waitForFunction(() => !document.querySelector('#stop').disabled)
  await page.locator('#stop').click()
  assert.ok(await page.locator('[data-toggle="vibrate"]').isDisabled())
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 375, height: 800 })
  await page.goto(base + 'create/?viz=legacy&q=2H2%20%2B%20O2%20-%3E%202H2O&view=3d')
  await page.locator('[data-play-reaction]').waitFor()
  await separate.click()
  await checkStep(0, 'Hydrogen', 2, 'H₂', 2)
  ;[cx, cy] = await center()
  await send('touchStart', [[60, 0]])
  await send('touchMove', [[-60, 0]])
  await send('touchEnd', [])
  await touch.detach()
  await checkStep(1, 'Oxygen', 1, 'O₂', 2)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto(base + 'create/?viz=legacy&q=CH4')
  await page.locator('main[aria-busy="false"]').waitFor()
  console.log(
    'Viewer checked controls, GPU buffer stability (' +
      allocated +
      ' to ' +
      after +
      '), geometry, reaction sides, sharing and WebGL fallback.',
  )
}
