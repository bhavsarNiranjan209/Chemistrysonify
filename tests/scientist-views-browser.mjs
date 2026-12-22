import assert from 'node:assert/strict'
import { makeScore } from '../src/audio/score.ts'
import { balanceReaction } from '../src/chem/reaction-balancer.ts'
import compounds from '../src/data/compounds.json' with { type: 'json' }
import elements from '../src/data/elements.json' with { type: 'json' }
import { atomic, candidates, displayFormula } from '../src/viz/reference-structures.ts'

export async function verifyScientistViews(page, base, people, playables) {
  const byId = new Map(playables.map((p) => [p.id, p]))
  const panel = page.locator('[data-reference-viewer]')
  const stage = panel.locator('[data-stage]')
  let verified = 0,
    shown = 0,
    unavailable = 0
  for (const person of people) {
    await page.goto(base + 'scientists/' + person.slug + '/')
    const links = await page.locator('[data-status]').evaluateAll((rows) =>
      rows.map((row) => ({
        id: row.id,
        play: row.querySelector('[data-scientist-play]')?.href,
        model: !!row.querySelector('[data-view-3d]'),
      })),
    )
    for (const item of person.items) {
      const section = page.locator('[id="item-' + person.slug + '-' + item.id + '"]')
      await section.locator('summary').click()
      const inline = section.locator('[data-reference-viewer]')
      await inline.waitFor()
      assert.equal(await inline.locator('[data-appearance]').count(), 0)
      let hasModel = false
      for (const view of ['2d', '3d']) {
        await inline.locator('[data-dimension]').selectOption(view)
        const surface = inline.locator('[data-stage]')
        await surface.scrollIntoViewIfNeeded()
        const orbital = await inline.locator('[data-orbital-tools]').isVisible()
        if (view === '2d') hasModel = orbital || (await surface.locator('svg').count()) > 0
        if (hasModel) {
          await surface
            .locator(
              orbital
                ? 'canvas[aria-label="Orbital view"]'
                : view === '2d'
                  ? 'svg [data-atom]'
                  : 'canvas[role=img][data-drawn-instances]',
            )
            .first()
            .waitFor()
        } else {
          assert.equal(item.status === 'ready', false, item.title)
          assert.match(await surface.innerText(), /not available|unavailable/i)
        }
      }
      if (hasModel) shown++
      else unavailable++
      await section.locator('summary').click()
      if (item.status === 'ready') {
        await section.locator('[data-view-3d]').click()
        await inline.waitFor()
        await page.waitForFunction(
          (element) => element.value === '3d',
          await inline.locator('[data-dimension]').elementHandle(),
        )
        if (hasModel)
          await inline
            .locator(
              '[data-stage] canvas[role=img][data-drawn-instances], [data-stage] canvas[aria-label="Orbital view"]',
            )
            .first()
            .waitFor()
        assert.equal(
          new URL(page.url()).pathname,
          new URL('scientists/' + person.slug + '/', base).pathname,
        )
        await section.locator('summary').click()
      }
    }
    for (const item of person.items) {
      const row = links.find((r) => r.id === 'item-' + person.slug + '-' + item.id)
      assert.ok(row, person.slug + '/' + item.id)
      if (item.status !== 'ready') {
        assert.ok(!row.play)
        continue
      }
      const playable = byId.get(item.playableRef)
      const playURL = new URL(row.play)
      assert.equal(playURL.pathname, new URL('create/', base).pathname)
      assert.equal(playURL.searchParams.get('sci'), person.slug)
      assert.equal(playURL.searchParams.get('item'), item.id)
      assert.ok(row.model)
      const modelURL = new URL(playURL)
      modelURL.searchParams.set('view', '3d')
      await page.goto(modelURL.href)
      await page.locator('main[aria-busy="false"]').waitFor()
      assert.equal(await page.locator('#mode').inputValue(), playable.mode)
      assert.ok((await page.locator('#scientist-context').innerText()).includes(item.title))

      let record
      if (playable.mode === 'trend') {
        const { series: trend, property } = playable
        const symbols = makeScore({}, { mode: 'trend', trend, property }, elements).map(
          (note) => note.symbol,
        )
        assert.deepEqual(await page.locator('[data-choice] option').allTextContents(), symbols)
        const symbol = symbols.at(-1)
        await page.locator('[data-choice]').selectOption(symbol)
        record = atomic(symbol)
      } else if (playable.mode === 'element') {
        record = atomic(playable.formula)
      } else if (playable.mode === 'chord') {
        record = candidates(playable.formula, item.title)[0]
      }
      if (record) {
        await stage.locator('canvas[role="img"]').waitFor()
        const name = record.name + ' · ' + displayFormula(record.formula)
        assert.equal(
          await panel.locator('[data-name]').innerText(),
          name,
          person.slug + '/' + item.id,
        )
        assert.equal(await page.locator('[data-pick] input').count(), record.atoms.length)
      } else {
        assert.equal(playable.mode, 'reaction', item.title)
        const { species } = balanceReaction(playable.formula, elements, compounds)
        const figures = stage.locator('.structure-scheme figure')
        await panel.locator('[data-together][aria-pressed="true"]').waitFor()
        await figures.first().waitFor()
        assert.equal(await figures.count(), species.flat().length, playable.formula)
        for (const figure of await figures.all()) {
          await figure.locator('canvas[role="img"]').waitFor()
        }
        assert.ok(await page.locator('[data-play-reaction]').isVisible())
      }
      await page.locator('#visualizer input[value="2d"]').check()
      if (['trend', 'element'].includes(playable.mode)) {
        await stage.locator('canvas[aria-label="Orbital view"]').waitFor()
        assert.ok(await panel.locator('[data-orbital-tools]').isVisible())
        verified++
        continue
      }
      await stage.locator('svg[role="group"]').first().waitFor()
      assert.ok(await page.locator('#structure').isHidden())
      if (record)
        assert.equal(
          await stage.locator('svg').getAttribute('aria-label'),
          record.name + ' structure',
        )
      else
        assert.equal(
          await stage.locator('figure:has(svg)').count(),
          await stage.locator('figure').count(),
        )
      verified++
    }
  }
  await page.goto(base + 'scientists/')
  const chip = page.locator('.element-chips li[data-atom="O"] a').first()
  await chip.click()
  await stage.locator('canvas[aria-label="Orbital view"]').waitFor()
  assert.equal(new URL(page.url()).hash, '#o')
  console.log(
    shown +
      ' scientist profile items rendered in both dimensions, ' +
      unavailable +
      ' displayed their recorded unavailable state.',
  )
  return verified
}
