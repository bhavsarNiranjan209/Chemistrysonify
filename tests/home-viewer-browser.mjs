import assert from 'node:assert/strict'

async function samePose(page, before, after) {
  if (before.equals(after)) return true
  return page.evaluate(
    async (frames) => {
      const pixels = async (frame) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + frame
        await image.decode()
        const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')
        ctx.drawImage(image, 0, 0)
        return ctx.getImageData(0, 0, image.width, image.height)
      }
      const [a, b] = await Promise.all(frames.map(pixels))
      // Chrome can dither the stage background by one channel level between identical poses.
      return (
        a.width === b.width &&
        a.height === b.height &&
        a.data.every((value, i) => Math.abs(value - b.data[i]) <= 1)
      )
    },
    [before.toString('base64'), after.toString('base64')],
  )
}

export async function verifyHomeModel(page, context, base, theme) {
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
  assert.equal(await page.getByRole('heading', { name: 'Try a formula' }).count(), 0)
  assert.equal(await page.locator('#mini, #mini-scope').count(), 0)
  const host = page.locator('#hero-model[data-live]')
  await host.waitFor()
  assert.match(await host.getAttribute('aria-label'), /arrow keys/)
  assert.equal(await host.getAttribute('data-name'), 'Caffeine')
  assert.equal(
    await page.getAttribute('.geometry-badge', 'href'),
    'https://pubchem.ncbi.nlm.nih.gov/compound/2519',
  )
  assert.equal(
    await page.getByRole('link', { name: 'Start creating' }).getAttribute('href'),
    new URL('create/', base).pathname,
  )
  assert.equal(
    await page.getByRole('link', { name: 'Browse the library' }).getAttribute('href'),
    new URL('library/', base).pathname,
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  async function capturePose(view, model) {
    await view.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    )
    // Exclude the keyboard focus outline, which changes when switching input devices.
    const box = await model.locator('canvas').first().boundingBox()
    return view.screenshot({
      clip: { x: box.x + 8, y: box.y + 8, width: box.width - 16, height: box.height - 16 },
    })
  }
  const photo = async () => {
    await page.mouse.move(0, 0)
    return capturePose(page, host)
  }
  await host.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('0')
  assert.ok((await host.locator('[role=status]').innerText()) === '')
  const front = await photo()
  await page.keyboard.press('ArrowUp')
  assert.ok(!(await samePose(page, front, await photo())), 'photo should change after rotation')
  await host.dblclick()
  assert.ok(await samePose(page, front, await photo()), 'photo should return to the reset view')
  const box = await host.boundingBox()
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 65, y, { steps: 6 })
  await page.mouse.up()
  assert.ok(!(await samePose(page, front, await photo())), 'photo should change after rotation')
  const scroll = await page.evaluate(() => scrollY)
  await page.mouse.wheel(0, 220)
  await page.waitForFunction((old) => scrollY > old + 40, scroll)
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await page.emulateMedia({ reducedMotion: 'no-preference' })

  const mobile = await context.browser().newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    colorScheme: theme,
  })
  try {
    const phone = await mobile.newPage()
    const scripts = []
    phone.on('request', (req) => {
      if (req.resourceType() === 'script') scripts.push(req.url())
    })
    await phone.addInitScript(() => {
      window.heroFrames = 0
      const draw = WebGL2RenderingContext.prototype.drawElementsInstanced
      WebGL2RenderingContext.prototype.drawElementsInstanced = function (...args) {
        window.heroFrames++
        return draw.apply(this, args)
      }
      const Audio = window.AudioContext
      window.audioStarts = 0
      window.AudioContext = class extends Audio {
        constructor(...args) {
          super(...args)
          window.audioStarts++
        }
      }
    })
    // Hold the shared renderer to exercise the real poster before the live frame arrives.
    let resume
    const gate = new Promise((resolve) => {
      resume = resolve
    })
    await phone.route('**/reference-scene.*.js', async (route) => {
      await gate
      await route.continue()
    })
    await phone.goto(base, { waitUntil: 'domcontentloaded' })
    const model = phone.locator('#hero-model')
    await model.scrollIntoViewIfNeeded()
    await model.locator('img').waitFor()
    const size = await model.boundingBox()
    resume()
    await phone.locator('#hero-model[data-live]').waitFor()
    assert.equal((await model.boundingBox()).height, size.height)
    assert.equal(await model.locator('[role=status]').innerText(), 'Drag to rotate')
    const counter = () => phone.evaluate(() => window.heroFrames)
    await phone.waitForFunction((old) => window.heroFrames > old + 6, await counter())
    const yBefore = await phone.evaluate(() => scrollY)
    await phone.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
    const stable = async () => {
      await phone.waitForTimeout(200)
      const old = await counter()
      await phone.waitForTimeout(160)
      assert.equal(await counter(), old)
    }
    await stable()
    await phone.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), yBefore)
    await phone.waitForFunction((old) => window.heroFrames > old + 3, await counter())
    await phone.emulateMedia({ reducedMotion: 'reduce' })
    await stable()
    const client = await mobile.newCDPSession(phone)
    const bounds = await model.boundingBox()
    const cx = bounds.x + bounds.width / 2,
      cy = bounds.y + bounds.height / 2
    const send = (type, dx = 0, dy = 0) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: cx + dx, y: cy + dy }],
      })
    const swipe = async (dx, dy) => {
      await send('touchStart')
      for (const t of [0.25, 0.5, 0.75, 1]) await send('touchMove', dx * t, dy * t)
      await send('touchEnd')
    }
    await phone.emulateMedia({ reducedMotion: 'no-preference' })
    await swipe(60, 0)
    const released = await counter()
    // Releasing a touch resumes automatic rotation.
    await phone.waitForFunction((old) => window.heroFrames > old + 6, released)
    await phone.emulateMedia({ reducedMotion: 'reduce' })
    await stable()
    await send('touchStart')
    await send('touchEnd')
    await model.focus()
    await phone.keyboard.press('0')
    const render = () => capturePose(phone, model)
    const reset = await render()
    await swipe(70, 0)
    assert.ok(
      !(await samePose(phone, reset, await render())),
      'render should change after rotation',
    )
    for (let i = 0; i < 2; i++) {
      await send('touchStart')
      await send('touchEnd')
    }
    assert.ok(
      await samePose(phone, reset, await render()),
      'render should return to the reset view',
    )
    await phone.emulateMedia({ reducedMotion: 'no-preference' })
    await phone.waitForFunction((old) => window.heroFrames > old + 6, await counter())
    const beforeSwipe = await phone.evaluate(() => scrollY)
    await swipe(0, -90)
    await phone.waitForFunction((y) => scrollY > y + 20, beforeSwipe)
    assert.equal(await phone.evaluate(() => window.audioStarts), 0)
    assert.ok(!scripts.some((url) => /\/(?:engine|score)\./.test(url)))
    await model
      .locator('canvas')
      .first()
      .evaluate((el) => el.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
    await model.locator('img').waitFor()
    await model.getByText(/3D view interrupted/).waitFor()
    await phone.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : get.call(this, type, ...args)
      }
    })
    await phone.reload()
    await model.scrollIntoViewIfNeeded()
    await model.getByText(/WebGL unavailable/).waitFor()
    assert.ok(await model.locator('img').isVisible())
    console.log(
      'Home caffeine viewer passed mouse, keyboard, touch, native scrolling, poster, motion, WebGL fallback and audio isolation checks.',
    )
  } finally {
    await mobile.close()
  }
}
