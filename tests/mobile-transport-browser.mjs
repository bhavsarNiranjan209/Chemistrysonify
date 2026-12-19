import assert from 'node:assert/strict'

export async function verifyMobileTransport(browser, base) {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      colorScheme: theme,
    })
    try {
      const page = await ctx.newPage(),
        errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      await page.addInitScript((savedTheme) => {
        localStorage.setItem('cs-theme', savedTheme)
        window.playEvents = []
        const Base = window.AudioContext
        window.AudioContext = class extends Base {
          constructor(...args) {
            super(...args)
            window.playEvents.push(['context', navigator.userActivation.isActive])
          }
          resume() {
            window.playEvents.push(['resume', navigator.userActivation.isActive])
            return super.resume()
          }
        }
        const scroll = Element.prototype.scrollIntoView
        Element.prototype.scrollIntoView = function (options) {
          if (this.id === 'studio-visuals') {
            window.playEvents.push(['scroll', options.behavior])
            document.body.addEventListener('scrollend', () => (window.revealComplete = true), {
              once: true,
            })
          }
          return scroll.call(this, options)
        }
      }, theme)
      for (const motion of ['no-preference', 'reduce']) {
        await page.emulateMedia({ reducedMotion: motion })
        await page.goto(base + 'create/?q=H2O&duration=2')
        const mainPlay = page.locator('#play'),
          dock = page.locator('#mobile-transport'),
          toggle = page.locator('#mobile-play')
        const countScroll = () =>
          page.evaluate(() => window.playEvents.filter((e) => e[0] === 'scroll').length)
        await page.locator('main[aria-busy="false"]').waitFor()
        assert.equal(await page.locator('html').getAttribute('data-theme'), theme)
        // Position the main buttons at the foot of the screen with the graphics below the fold.
        await page
          .locator('#transport-controls')
          .evaluate((el) => el.scrollIntoView({ block: 'end', behavior: 'instant' }))
        await dock.waitFor({ state: 'hidden' })
        assert.equal(await countScroll(), 0)
        await mainPlay.tap()
        await dock.waitFor()
        // The stage can be visible a few pixels before the initial reveal finishes.
        if (motion === 'no-preference') await page.waitForFunction(() => window.revealComplete)
        await page.waitForFunction(
          () =>
            document.querySelector('[data-stage]').getBoundingClientRect().bottom <=
            document.querySelector('#mobile-transport').getBoundingClientRect().top,
        )
        const events = await page.evaluate(() => window.playEvents)
        assert.deepEqual(events.slice(0, 3), [
          ['context', true],
          ['resume', true],
          ['scroll', motion === 'reduce' ? 'instant' : 'smooth'],
        ])
        assert.ok(await mainPlay.evaluate((el) => el === document.activeElement))
        assert.equal(
          await page.locator('#play-announcement').innerText(),
          'Playing H2O. Showing the molecule and spectrum.',
        )
        assert.equal(await page.locator('#transport-formula').innerText(), 'H2O')
        assert.ok(
          await page.evaluate(
            () =>
              document.body.getBoundingClientRect().bottom <=
              document.querySelector('#mobile-transport').getBoundingClientRect().top + 1,
          ),
        )
        await toggle.tap()
        await page.waitForFunction(
          () => document.querySelector('#mobile-play').textContent === 'Resume',
        )
        await toggle.tap()
        await page.waitForFunction(
          () => document.querySelector('#mobile-play').textContent === 'Pause',
        )
        await page.locator('#mobile-stop').tap()
        assert.equal(await toggle.innerText(), 'Play')
        // With the molecule already on screen, a fresh Play and natural completion leave scroll alone.
        const pos = await page.evaluate(() => document.body.scrollTop)
        await toggle.tap()
        await page.waitForFunction(() => document.querySelector('#mobile-stop').disabled)
        assert.equal(await countScroll(), 1)
        assert.equal(await page.evaluate(() => document.body.scrollTop), pos)
        await page.locator('#q').fill('NaCl')
        assert.equal(await page.locator('#transport-formula').innerText(), 'NaCl')
        await page.locator('#q').press('Enter')
        await page.waitForFunction(() => !document.querySelector('#stop').disabled)
        assert.equal(await countScroll(), 1)
        await page.locator('#restart').click()
        await page.locator('#stop').click()
        assert.equal(await countScroll(), 1)
        await page.locator('#q').fill('??')
        assert.ok(await toggle.isDisabled())
        await page.setViewportSize({ width: 1200, height: 900 })
        await page.locator('#q').fill('O2')
        await mainPlay.click()
        await page.waitForFunction(() => !document.querySelector('#stop').disabled)
        assert.equal(await countScroll(), 1)
        assert.ok(await dock.isHidden())
        await page.setViewportSize({ width: 390, height: 844 })
      }
      assert.deepEqual(errors, [])
    } finally {
      await ctx.close()
    }
  }
  console.log(
    'Studio passed mobile Play, audio-gesture order, focus, dock, playback completion, visible-visualizer and desktop checks in both themes and motion settings.',
  )
}
