import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { chromium } from 'playwright-core'
import { readRules, headersAt } from './host-headers.mjs'

const root = resolve('dist')
const output = resolve('.qa/legal')
await mkdir(output, { recursive: true })
const rules = readRules(await readFile(resolve(root, '_headers'), 'utf8'))
const pages = ['contact', 'privacy', 'terms', 'support']
const errors = []
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })

async function checkMotion(page, host) {
  const frames = () => page.evaluate(() => window.heroFrames)
  const moving = async () => page.waitForFunction((n) => window.heroFrames > n + 10, await frames())
  async function still(reason) {
    await page.waitForTimeout(300)
    const first = await frames()
    await page.waitForTimeout(320)
    assert.equal(await frames(), first, reason)
  }
  await still('hover')
  const { x, y, width, height } = await host.boundingBox()
  const start = await frames()
  await page.mouse.down()
  await page.mouse.move(x + width / 2 + 48, y + height / 2, { steps: 6 })
  await page.waitForFunction((n) => window.heroFrames > n, start)
  await still('holding after a drag')
  await page.mouse.up()
  await still('hover after release')
  await page.mouse.move(2, 2)
  await moving()
  const button = page.locator('[data-spin]')
  await button.click()
  await still('manual pause')
  await button.click()
  await moving()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await still('reduced motion')
  assert.ok(await button.isHidden())
  console.log('Contact model passed hover, drag, release, resume, manual pause and reduced motion.')
}

try {
  for (const width of [1440, 390]) {
    for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({
        viewport: { width, height: width === 390 ? 844 : 950 },
        colorScheme: theme,
        isMobile: width === 390,
        hasTouch: width === 390,
      })
      await context.route('http://localhost/**', async (route) => {
        const { pathname } = new URL(route.request().url())
        const file = resolve(root, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''))
        assert.ok(file.startsWith(root + sep))
        await route.fulfill({ path: file, headers: headersAt(pathname, rules) })
      })
      await context.addInitScript((theme) => {
        localStorage.setItem('cs-theme', theme)
        window.heroFrames = 0
        const draw = WebGL2RenderingContext.prototype.drawElementsInstanced
        WebGL2RenderingContext.prototype.drawElementsInstanced = function (...args) {
          window.heroFrames++
          return draw.apply(this, args)
        }
      }, theme)
      for (const slug of pages) {
        const page = await context.newPage()
        const name = [slug, theme, width].join('-')
        page.on('pageerror', (error) => errors.push([name, error.message]))
        page.on('console', (message) => {
          if (message.type() === 'error') errors.push([name, message.text()])
        })
        try {
          await page.goto('http://localhost/' + slug + '/')
          await page.evaluate(() => document.fonts.ready)
          assert.equal(await page.getAttribute('html', 'data-theme'), 'dark')
          assert.equal(await page.locator('header nav a[href="/support/"]').count(), 1)
          assert.equal(await page.locator('main form').count(), 0)
          const words = await page.locator('main').evaluate(
            (main) =>
              Array.from(
                main.querySelectorAll(
                  'h1,h2,p,summary,legend,button,label,output,.mail-card bdi,.policy-section a,.support-email',
                ),
              )
                .filter((n) => !n.closest('nav,figure,[hidden]') && !n.matches('[aria-hidden]'))
                .map((n) => n.textContent)
                .join(' ')
                .match(/[\p{L}\p{N}]+(?:[’@.-][\p{L}\p{N}]+)*/gu).length,
          )
          console.log(slug, words, 'words')
          if (slug === 'support') assert.ok(Math.abs(words - 2500) <= 30)
          else assert.ok(words >= 2350 && words <= 2700)
          for (const target of pages)
            assert.equal(await page.locator('footer a[href="/' + target + '/"]').count(), 1)
          const host = page.locator('#hero-model[data-live]')
          if (slug === 'support') {
            assert.equal(
              await page
                .locator('canvas,video,#hero-model,.chemistry-background,#element-loader')
                .count(),
              0,
            )
            assert.deepEqual(
              await page
                .locator('a[href^="mailto:"]')
                .evaluateAll((links) => links.map((a) => a.href)),
              ['mailto:support@chemistrysonify.com'],
            )
            assert.equal(await page.locator('.priorities details').count(), 3)
            assert.equal(await page.locator('.answers details').count(), 9)
          } else {
            await host.waitFor()
            assert.equal(
              await host.getAttribute('data-name'),
              { contact: 'Acetic acid', privacy: 'Glucose', terms: 'Benzene' }[slug],
            )
            await page.waitForFunction(() => window.heroFrames > 10)
            await host.hover()
            await page.waitForTimeout(240)
          }
          await page.screenshot({
            path: resolve(output, name + '.png'),
            fullPage: true,
            animations: 'disabled',
          })
          assert.ok(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          )
          if (slug === 'contact') {
            const links = await page
              .locator('main a[href^="mailto:"]')
              .evaluateAll((list) => list.map((a) => a.href))
            assert.deepEqual(
              links.map((link) => link.split('?')[0]),
              ['hello', 'support', 'privacy', 'legal'].map(
                (name) => 'mailto:' + name + '@chemistrysonify.com',
              ),
            )
            assert.equal(await page.locator('details').count(), 13)
            if (width === 1440 && theme === 'dark') await checkMotion(page, host)
            const second = page.locator('details').nth(1)
            await second.locator('summary').press('Enter')
            assert.equal(await second.locator('p:visible').count(), 3)
          } else if (slug === 'support') {
            const picker = page.locator('.picker')
            assert.ok(await picker.locator('[data-preview]').isDisabled())
            assert.ok(await picker.locator('[data-checkout-button]').isHidden())
            const total = picker.locator('output')
            const button = picker.locator('[data-preview]')
            const field = picker.locator('#custom-usd')
            assert.equal(await field.getAttribute('inputmode'), 'decimal')
            assert.equal(await total.innerText(), '$5.00')
            const listen = page.locator('[data-listen]')
            const checkModel = async (formula) => {
              const active = page.locator('[data-molecule][data-active]')
              const caption = page.locator('[data-caption]:visible')
              assert.equal(await listen.isDisabled(), !formula)
              if (!formula) {
                assert.equal(await active.count(), 0)
                assert.equal(await caption.count(), 0)
                return
              }
              assert.equal(await active.getAttribute('data-molecule'), formula)
              assert.equal(await caption.getAttribute('data-caption'), formula)
              const score = JSON.parse(await caption.getAttribute('data-score'))
              const atoms = await active.locator('text').allTextContents()
              assert.deepEqual(score.map((note) => note.symbol).sort(), atoms.sort())
            }
            await checkModel('CO2')
            await listen.click()
            await listen.locator('[data-stop]').waitFor()
            await listen.click()
            await listen.locator('[data-play]').waitFor()
            assert.ok(await page.locator('.audio-error').isHidden())
            for (const [n, formula] of [
              [10, 'NH3'],
              [50, 'C2H6'],
              [5, 'CO2'],
              [25, 'CH4'],
            ]) {
              const radio = picker.locator('input[value="' + n + '"]')
              await radio.check()
              await checkModel(formula)
              assert.equal(await total.innerText(), '$' + n + '.00')
              assert.ok((await button.innerText()).includes('$' + n + '.00'))
            }
            for (const [input, expected, formula] of [
              ['-4', '—'],
              ['0', '—'],
              ['4.567', '—'],
              ['18.35', '$18.35', 'NH3'],
              ['', '—'],
              ['0,5', '$0.50', 'H2'],
              ['99.99', '$99.99', 'C2H6'],
              ['100', '$100.00', 'C6H6'],
              ['٢٥٫١', '$25.10', 'CH4'],
            ]) {
              await field.fill(input)
              await checkModel(formula)
              assert.equal(
                await picker.locator('[data-custom-formula]').textContent(),
                formula ? await page.locator('[data-caption]:visible bdi').textContent() : '',
              )
              assert.ok(await picker.locator('[value=custom]').isChecked())
              assert.equal(await total.innerText(), expected)
              assert.equal(
                await picker.locator('[role=alert]').isVisible(),
                !!input && expected === '—',
              )
              assert.equal(
                await button.locator('bdi').textContent(),
                expected === '—' ? '' : expected,
              )
              assert.ok(await button.isDisabled())
            }
            for (const state of ['thanks', 'failed', 'cancelled']) {
              const trigger = page.locator('[data-result="' + state + '"]')
              await trigger.press('Enter')
              const dialog = page.locator('#preview-' + state)
              assert.ok(await dialog.isVisible())
              assert.match(await dialog.innerText(), /No money has moved/i)
              if (state === 'cancelled') await page.keyboard.press('Escape')
              else await dialog.locator('[data-dismiss]').click()
              assert.ok(await dialog.isHidden())
              assert.ok(await trigger.evaluate((el) => document.activeElement === el))
              assert.ok(await button.isDisabled())
            }
            await picker.screenshot({ path: resolve(output, name + '-preview.png') })
          } else {
            assert.equal(await page.locator('time[datetime]').count(), 1)
            const links = page.locator('.policy-index a')
            assert.equal(await links.count(), slug === 'terms' ? 14 : 13)
            const email = slug === 'terms' ? 'legal' : 'privacy'
            assert.ok(
              await page.locator('main a[href="mailto:' + email + '@chemistrysonify.com"]').count(),
            )
            assert.ok(
              await links.evaluateAll((list) =>
                list.every((a) => document.querySelector(a.hash)?.matches('.policy-section')),
              ),
            )
            await links.nth(2).click()
            assert.equal(new URL(page.url()).hash, await links.nth(2).getAttribute('href'))
          }
          console.log('PASS', name)
        } catch (error) {
          errors.push([name, error.message])
        } finally {
          await page.close()
        }
      }
      await context.close()
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
