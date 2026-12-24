import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { elementChips } from '../src/lib/scientist-chips.ts'
import elements from '../src/data/elements.json' with { type: 'json' }
import scientists from '../src/data/scientists.json' with { type: 'json' }
import { fields, eras, typeNames } from '../src/chem/scientist-types.ts'

async function verifyDialog(page, path, person, isPhone) {
  const dialog = page.locator('#scientist-dialog')
  const card = page.locator('#scientist-list [data-person][data-number="' + person.number + '"]')
  const triggers = [
    card.locator('article'),
    card.locator('.card-bottom a'),
    card.locator('.scientist-hear'),
  ]
  const initialURL = page.url()
  const scrollStyles = () =>
    page.evaluate(() => [
      getComputedStyle(document.documentElement).overflow,
      getComputedStyle(document.body).overflow,
    ])
  const unlocked = await scrollStyles()
  for (const [index, trigger] of triggers.entries()) {
    if (index === 2) {
      await trigger.focus()
      await page.keyboard.press('Enter')
    } else await trigger.click()
    const profile = dialog.locator('[data-scientist-profile]')
    await profile.waitFor()
    assert.ok(await dialog.evaluate((el) => el.open && el.matches(':modal')))
    assert.equal(new URL(page.url()).hash, '#' + person.slug)
    assert.equal(new URL(page.url()).pathname, new URL(path).pathname)
    assert.equal(new URL(page.url()).search, new URL(initialURL).search)
    assert.ok((await profile.innerText()).includes(person.name))
    assert.ok((await profile.innerText()).includes(person.tagline))
    assert.ok((await profile.innerText()).includes(person.biography))
    assert.ok((await scrollStyles()).some((style) => style === 'hidden' || style === 'clip'))
    await dialog.evaluate((el) =>
      Promise.all(el.getAnimations().map((animation) => animation.finished)),
    )
    const bounds = await dialog.boundingBox()
    const viewport = page.viewportSize()
    assert.ok(
      bounds.x >= -1 &&
        bounds.y >= -1 &&
        bounds.x + bounds.width <= viewport.width + 1 &&
        bounds.y + bounds.height <= viewport.height + 1,
      'Dialog must fit viewport ' + JSON.stringify({ bounds, viewport }),
    )
    if (isPhone) assert.ok(bounds.width >= viewport.width - 2)
    const close = dialog.locator('[data-close-scientist]')
    await close.focus()
    await page.keyboard.press('Shift+Tab')
    assert.ok(await dialog.evaluate((el) => el.contains(document.activeElement)))
    await page.keyboard.press('Tab')
    assert.ok(await dialog.evaluate((el) => el.contains(document.activeElement)))
    if (index === 0) await page.keyboard.press('Escape')
    else if (index === 1 || isPhone) await close.click()
    else await page.mouse.click(2, 2)
    await dialog.waitFor({ state: 'hidden' })
    await page.waitForURL(initialURL)
    await page.waitForFunction((expected) => {
      const actual = [
        getComputedStyle(document.documentElement).overflow,
        getComputedStyle(document.body).overflow,
      ]
      return actual.every((value, index) => value === expected[index])
    }, unlocked)
    assert.deepEqual(await scrollStyles(), unlocked)
    const focusTarget = index === 0 ? card.locator('.card-bottom a') : trigger
    assert.ok(await focusTarget.evaluate((el) => el === document.activeElement))
  }
  await page.goto(initialURL + '#' + person.slug)
  await dialog.locator('[data-scientist-profile]').waitFor()
  await page.reload()
  await dialog.locator('[data-scientist-profile]').waitFor()
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  await page.waitForURL(initialURL)
}

export async function verifyDirectory(page, base) {
  await mkdir('.qa/scientists-directory', { recursive: true })
  const path = base + 'scientists/'
  const count = async (n) =>
    page
      .getByRole('status')
      .filter({ hasText: new RegExp('^' + n + ' of 100 scientists$') })
      .waitFor()
  for (const theme of ['light', 'dark']) {
    await page.goto(path)
    await page.evaluate((theme) => localStorage.setItem('cs-theme', theme), theme)
    for (const motion of ['no-preference', 'reduce'])
      for (const [width, columns] of [
        [1440, 3],
        [800, 2],
        [390, 1],
      ]) {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ reducedMotion: motion })
        await page.goto(path)
        assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
        assert.equal(await page.locator('h1').innerText(), 'Famous Scientists')
        const isPhone = width === 390
        const cards = page.locator('#scientist-list')
        const displayed = await cards.locator('[data-person]').evaluateAll((xs) =>
          xs.map((x) => ({
            number: Number(x.dataset.number),
            name: x.querySelector('h2').textContent.trim(),
            tagline: x.querySelector('.scientist-tagline').textContent.trim(),
            count: x.querySelector('.card-bottom p').textContent.trim(),
            triggers: [...x.querySelectorAll('[data-open-scientist]')].map(
              (a) => a.dataset.openScientist,
            ),
          })),
        )
        assert.equal(displayed.length, scientists.length)
        for (const row of displayed) {
          const person = scientists.find((p) => p.number === row.number)
          assert.equal(row.name, person.name)
          assert.equal(row.tagline, person.tagline)
          assert.equal(
            row.count,
            person.items.length + (person.items.length === 1 ? ' item' : ' items'),
          )
          assert.deepEqual(row.triggers, Array(3).fill(person.slug))
        }
        assert.equal(
          await cards
            .locator('.element-chips, .card-top, .field-tag, .tile-number, [data-scientist-play]')
            .count(),
          0,
        )
        const expectedElements = new Set(
          scientists.flatMap((person) => elementChips(person.items, elements)),
        )
        assert.deepEqual(
          new Set(
            await page
              .locator('.element-chips li[data-atom]')
              .evaluateAll((xs) => xs.map((x) => x.dataset.atom)),
          ),
          expectedElements,
        )
        const dimensions = await cards.evaluate((el) => ({
          columns: getComputedStyle(el).gridTemplateColumns.split(' ').length,
          rows: [...el.children].map((card) => {
            const box = card.getBoundingClientRect()
            return { top: Math.round(box.top), height: Math.round(box.height) }
          }),
          overflow: document.documentElement.scrollWidth > innerWidth,
        }))
        assert.equal(dimensions.columns, columns)
        for (const top of new Set(dimensions.rows.map((card) => card.top))) {
          const heights = dimensions.rows
            .filter((card) => card.top === top)
            .map((card) => card.height)
          assert.ok(Math.max(...heights) - Math.min(...heights) <= 1, 'Cards in a row should align')
        }
        assert.equal(dimensions.overflow, false)
        const ratios = await cards.evaluate((list) => {
          const luminance = (value) =>
            value
              .match(/[\d.]+/g)
              .slice(0, 3)
              .map((v) => Number(v) / 255)
              .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
              .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
          return [...list.querySelectorAll('.scientist-avatar')].map((el) => {
            const a = luminance(getComputedStyle(el).color),
              b = luminance(getComputedStyle(el).backgroundColor)
            return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
          })
        })
        assert.equal(ratios.length, scientists.length)
        assert.ok(Math.min(...ratios) >= 4.5)
        await verifyDialog(page, path, scientists[0], isPhone)
        await page.screenshot({
          path: '.qa/scientists-directory/cards-' + theme + '-' + width + '.png',
          animations: 'disabled',
        })
        const query = page.getByRole('searchbox')
        await query.fill('Marie Curie')
        await count(1)
        await page.getByRole('button', { name: 'Clear search', exact: true }).click()
        await count(100)
        for (const field of fields) {
          await page.locator('button[data-field="' + field + '"]').click()
          await count(scientists.filter((p) => p.fields.includes(field)).length)
          await page.locator('button[data-all]').click()
        }
        if (isPhone) {
          await page.getByRole('button', { name: 'Filters', exact: true }).press('Enter')
          assert.equal(await page.locator('#filters-toggle').getAttribute('aria-expanded'), 'true')
        }
        for (const [group, values] of [
          ['era', eras],
          ['type', Object.keys(typeNames)],
        ]) {
          await page
            .locator('summary')
            .filter({ hasText: group === 'era' ? 'Era' : 'Type' })
            .click()
          for (const v of values) {
            const box = page.locator('input[name="' + group + '"][value="' + v + '"]')
            await box.check()
            await count(
              scientists.filter((p) =>
                group === 'era' ? p.era === v : p.items.some((i) => i.type === v),
              ).length,
            )
            await box.uncheck()
          }
          await page.keyboard.press('Escape')
        }
        for (const order of ['ready', 'name', 'time']) {
          await page.locator('#directory-sort').selectOption(order)
          const expected = [...scientists].sort(
            (a, b) =>
              (order === 'ready'
                ? b.items.filter((i) => i.status === 'ready').length -
                  a.items.filter((i) => i.status === 'ready').length
                : 0) ||
              (order === 'name' ? 0 : a.birthYear - b.birthYear) ||
              a.name.localeCompare(b.name),
          )
          assert.deepEqual(
            await cards.locator('[data-person]').evaluateAll((xs) => xs.map((x) => x.dataset.name)),
            expected.map((p) => p.name),
          )
        }
        await page.locator('button[data-field="Materials"]').click()
        await page.locator('button[data-view="table"]').click()
        const table = page.getByRole(isPhone ? 'list' : 'grid', {
          name: 'Scientists in manuscript order',
        })
        await table.waitFor()
        const matches = scientists.filter((p) => p.fields.includes('Materials')).length
        assert.equal(await table.locator('[data-dim]').count(), 100 - matches)
        assert.deepEqual(
          await table
            .locator('[data-number]')
            .evaluateAll((xs) => xs.map((x) => Number(x.dataset.number))),
          scientists.map((p) => p.number),
        )
        const links = table.getByRole('link')
        await links.first().focus()
        await page.keyboard.press('ArrowDown')
        const index = isPhone ? 1 : 10
        assert.ok(await links.nth(index).evaluate((a) => a === document.activeElement))
        await links.nth(index).locator('.tile-preview').waitFor()
        await page.screenshot({
          path: '.qa/scientists-directory/table-' + theme + '-' + width + '.png',
          animations: 'disabled',
        })
        await page.keyboard.press('Escape')
        assert.ok(await links.nth(index).locator('.tile-preview').isHidden())
        const restored = page.url()
        await page.reload()
        await table.waitFor()
        await count(matches)
        assert.equal(page.url(), restored)
        await links.first().focus()
        await page.keyboard.press('Enter')
        await page.locator('#scientist-dialog [data-scientist-profile]').waitFor()
        assert.equal(new URL(page.url()).hash, '#' + scientists[0].slug)
        assert.equal(new URL(page.url()).pathname, new URL(path).pathname)
        assert.equal(new URL(page.url()).search, new URL(restored).search)
        await page.keyboard.press('Escape')
        await page.locator('#scientist-dialog').waitFor({ state: 'hidden' })
        assert.ok(await links.first().evaluate((a) => a === document.activeElement))
        assert.equal(page.url(), restored)
        await table.waitFor()
        await page.getByRole('button', { name: 'Remove Materials filter' }).click()
        await count(100)
        await query.fill('no scientist with this name')
        await page.locator('#empty-state').getByRole('button', { name: 'Clear all' }).click()
        await count(100)
        if (isPhone) await page.locator('#filters-toggle').click()
        await page.locator('button[data-view="cards"]').click()
        const hrefs = await cards
          .locator('a[data-open-scientist]')
          .evaluateAll((xs) => xs.map((x) => ({ slug: x.dataset.openScientist, href: x.href })))
        assert.equal(hrefs.length, scientists.length * 2)
        for (const { slug, href } of hrefs)
          assert.equal(new URL(href).pathname, new URL(path + slug + '/').pathname)
      }
  }
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(path)
  const dialog = page.locator('#scientist-dialog')
  for (const person of scientists) {
    const trigger = page
      .locator('#scientist-list a[data-open-scientist="' + person.slug + '"]')
      .first()
    await trigger.click()
    const profile = dialog.locator('[data-scientist-profile]')
    await profile.waitFor()
    assert.ok((await profile.innerText()).includes(person.name))
    assert.ok((await profile.innerText()).includes(person.biography))
    assert.equal(await profile.locator('[data-status]').count(), person.items.length)
    assert.equal(
      await profile.locator('[data-scientist-play]').count(),
      person.items.filter((i) => i.status === 'ready').length,
    )
    for (const item of person.items) {
      const card = profile.locator('[id="item-' + person.slug + '-' + item.id + '"]')
      assert.ok((await card.innerText()).includes(item.description))
      if (item.status === 'ready') {
        const play = card.getByRole('link', { name: 'Play in Studio · ' + item.title, exact: true })
        const url = new URL(await play.getAttribute('href'), base)
        assert.equal(url.searchParams.get('sci'), person.slug)
        assert.equal(url.searchParams.get('item'), item.id)
      }
    }
    await dialog.locator('[data-close-scientist]').click()
    await dialog.waitFor({ state: 'hidden' })
    await page.waitForURL(path)
  }
  const readOnly = scientists.find((p) => p.items.some((i) => i.status !== 'ready'))
  await page.goto(path + readOnly.slug + '/')
  assert.ok((await page.locator('[data-status]:not([data-status="ready"])').count()) > 0)
  assert.equal(
    await page.locator('[data-status]:not([data-status="ready"]) [data-scientist-play]').count(),
    0,
  )
  await page.evaluate(() => localStorage.setItem('cs-theme', 'light'))
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  console.log(
    'Scientists directory passed with both legacy theme preferences at 1440, 800 and 390 pixels, including reduced motion, filters, sorts, URL restoration, card alignment, avatar contrast, dialogs for every scientist, grid navigation and item Studio links.',
  )
}
