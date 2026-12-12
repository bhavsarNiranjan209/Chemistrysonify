import assert from 'node:assert/strict'
import { stripTypeScriptTypes } from 'node:module'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

// This isolated fixture exercises native browser audio without a development server.
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const files = ['score.ts', 'engine.ts', 'export-midi.ts', 'instruments.ts', 'curve.ts']
  await page.route('http://audio.test/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>Audio verification</title>',
      })
    if (path === '/elements.json')
      return route.fulfill({
        contentType: 'application/json',
        body: await readFile(new URL('../src/data/elements.json', import.meta.url)),
      })
    if (files.includes(path.slice(1)))
      return route.fulfill({
        contentType: 'text/javascript',
        body: stripTypeScriptTypes(
          await readFile(new URL('../src/audio' + path, import.meta.url), 'utf8'),
        ),
      })
    return route.fulfill({ status: 404 })
  })
  await page.goto('http://audio.test/')
  const result = await page.evaluate(async () => {
    const { makeScore } = await import('/score.ts')
    const engine = await import('/engine.ts')
    const rows = await (await fetch('/elements.json')).json()
    const score = makeScore({ H: 2, O: 1 }, { duration: 0.5 }, rows)
    const metrics = []
    for (const instrument of [
      'sine',
      'triangle',
      'sawtooth',
      'square',
      'piano',
      'pluck',
      'bell',
      'pad',
      'pluck',
    ]) {
      const wav = await engine.exportWav(score, { instrument, volume: 1 })
      const buffer = await wav.arrayBuffer()
      const header = new DataView(buffer)
      const pcm = new Int16Array(buffer, 44)
      let peak = 0,
        hash = 2166136261
      for (const n of pcm) {
        peak = Math.max(peak, Math.abs(n))
        hash = Math.imul(hash ^ n, 16777619)
      }
      metrics.push({
        instrument,
        hash,
        peak,
        rate: header.getUint32(24, true),
        dataBytes: header.getUint32(40, true),
        bytes: wav.size,
      })
    }
    const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    async function until(check, description) {
      const deadline = performance.now() + 8000
      while (!check()) {
        if (performance.now() > deadline) throw Error('Audio clock timed out: ' + description)
        await delay(10)
      }
    }
    let completed = 0
    await engine.play(score, { instrument: 'sine', volume: 0.8 }, () => completed++)
    await until(() => engine.position() >= 0.08, 'score started')
    await engine.pause()
    const pausedAt = engine.position()
    const analyser = engine.getAnalyser()
    const bins = new Uint8Array(analyser.frequencyBinCount)
    analyser.getByteFrequencyData(bins)
    await delay(90)
    const pauseMovement = engine.position() - pausedAt
    await engine.resume()
    await until(() => completed === 1, 'resumed score completed')
    let loopCompletions = 0
    await engine.play(score, { loop: true }, () => loopCompletions++)
    await until(() => engine.position() > 0.28, 'first loop pass')
    await until(() => engine.position() < 0.2, 'loop restarted')
    await until(() => engine.position() > 0.04, 'second loop pass')
    const loopPosition = engine.position()
    engine.stop()
    await delay(70)
    return {
      metrics,
      pausedAt,
      pauseMovement,
      binsPeak: Math.max(...bins),
      completed,
      loopCompletions,
      loopPosition,
      stoppedAt: engine.position(),
    }
  })
  for (const wav of result.metrics) {
    assert.equal(wav.rate, 44100)
    assert.equal(wav.dataBytes + 44, wav.bytes)
    assert(wav.peak > 500 && wav.peak < 32767, JSON.stringify(wav))
  }
  assert.equal(new Set(result.metrics.map((wav) => wav.hash)).size, 8)
  assert.equal(result.metrics[5].hash, result.metrics.at(-1).hash)
  assert(result.pausedAt > 0 && result.pausedAt < 0.5)
  assert.equal(result.pauseMovement, 0)
  assert(result.binsPeak > 0)
  assert.equal(result.completed, 1)
  assert.equal(result.loopCompletions, 0)
  assert(result.loopPosition > 0 && result.loopPosition < 0.5)
  assert.equal(result.stoppedAt, 0)
  assert.deepEqual(errors, [])
  console.log(
    'Eight distinct non-silent PCM waveforms, deterministic pluck, bounded peaks, live analyser, pause/resume, loop and stop verified.',
  )
} finally {
  await browser.close()
}
