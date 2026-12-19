import assert from 'node:assert/strict'
import { test, after } from 'node:test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, join, sep } from 'node:path'
import { chromium } from 'playwright-core'
import { Input, BufferSource, ALL_FORMATS } from 'mediabunny'
import { readRules, headersAt } from './host-headers.mjs'

const root = resolve(process.env.QA_DIST || 'dist')
const rules = readRules(await readFile(join(root, '_headers'), 'utf8'))
const dir = resolve('.qa/export-watermark')
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
after(() => browser.close())

async function open(t, path, { light = false, webm = false, mobile = false } = {}) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: 'no-preference',
  })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  page.setDefaultTimeout(30000)
  await page.route('http://localhost/**', async (route) => {
    const url = new URL(route.request().url())
    const file = resolve(
      root,
      '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''),
    )
    assert.ok(file.startsWith(root + sep))
    await route.fulfill({ path: file, headers: headersAt(url.pathname, rules) })
  })
  await page.addInitScript(
    ({ light, webm }) => {
      localStorage.setItem('cs-theme', light ? 'light' : 'dark')
      if (webm && window.VideoEncoder) {
        const support = VideoEncoder.isConfigSupported.bind(VideoEncoder)
        VideoEncoder.isConfigSupported = (config) =>
          config.codec.startsWith('avc')
            ? Promise.resolve({ supported: false, config })
            : support(config)
      }
    },
    { light, webm },
  )
  await page.goto('http://localhost/' + path)
  return page
}

async function proof(page, name, orientation, width, height, separate = false) {
  const box = page.locator('.media-dialog[open]')
  const save = box.locator('[data-save]')
  async function ready() {
    await box.locator('[data-save]:enabled').waitFor({ timeout: 120000 })
    assert.notEqual(await save.textContent(), 'Retry', await box.innerText())
  }
  async function file() {
    const event = page.waitForEvent('download')
    await save.click()
    const result = await event
    const ext = result.suggestedFilename().split('.').pop()
    const path = join(dir, name + '.' + ext)
    await result.saveAs(path)
    const bytes = await readFile(path)
    console.log(name, ext, bytes.length, 'bytes')
    return bytes
  }
  await ready()
  if (orientation !== 'landscape') await box.locator('[data-orientation]').selectOption(orientation)
  await ready()
  const png = await file()
  assert.deepEqual(
    [png.readUInt32BE(16), png.readUInt32BE(20)],
    [width, height].map((n) => (n * 1440) / Math.min(width, height)),
  )
  await box.locator('[data-format]').selectOption('video')
  if (separate) await box.locator('[data-layout]').selectOption('separate')
  if (Math.min(width, height) === 1080) await box.locator('[data-quality]').selectOption('1080')
  await ready()
  assert.match(await box.locator('[data-detail]').innerText(), /Estimated/)
  await box.screenshot({ path: join(dir, name + '-modal.png') })
  await save.click()
  await ready()
  const bytes = await file()
  const media = new Input({ formats: ALL_FORMATS, source: new BufferSource(bytes) })
  const video = await media.getPrimaryVideoTrack(),
    audio = await media.getPrimaryAudioTrack()
  assert.ok(video && audio)
  const v = await video.computeDuration(),
    a = await audio.computeDuration()
  console.log(
    name,
    await video.getCodec(),
    await audio.getCodec(),
    width,
    height,
    'video',
    v,
    'audio',
    a,
  )
  media.dispose()
  const player = box.locator('video')
  await page.waitForFunction(() => document.querySelector('.media-dialog video')?.readyState >= 2)
  const frame = async (fraction) => {
    const result = await player.evaluate(async (video, fraction) => {
      const c = document.createElement('canvas')
      c.width = video.videoWidth
      c.height = video.videoHeight
      const ctx = c.getContext('2d')
      const sought = new Promise((done) => video.addEventListener('seeked', done, { once: true }))
      video.currentTime = video.duration * fraction
      await sought
      ctx.drawImage(video, 0, 0)
      const u = Math.min(c.width, c.height)
      const data = ctx.getImageData(
        c.width / 2 - u * 0.13,
        c.height - u * 0.075,
        u * 0.26,
        u * 0.05,
      ).data
      let lo = 255,
        hi = 0
      for (let k = 0; k < data.length; k += 4) {
        lo = Math.min(lo, data[k])
        hi = Math.max(hi, data[k])
      }
      return { size: [c.width, c.height], contrast: hi - lo, png: c.toDataURL().split(',')[1] }
    }, fraction)
    await writeFile(
      join(dir, name + '-frame-' + Math.round(fraction * 100) + '.png'),
      Buffer.from(result.png, 'base64'),
    )
    assert.deepEqual(result.size, [width, height])
    assert.ok(result.contrast > 50, 'watermark area empty')
    return result.png
  }
  const first = await frame(0.1)
  const middle = await frame(0.55)
  const last = await frame(0.88)
  assert.notEqual(first === middle || middle === last, true)
  assert.ok(Math.abs(a - v) < 0.085, 'audio/video duration mismatch')
  const peak = await page.evaluate(async (data) => {
    const ctx = new OfflineAudioContext(1, 1, 48000)
    const track = await ctx.decodeAudioData(
      Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer,
    )
    return track.getChannelData(0).reduce((m, x) => Math.max(m, Math.abs(x)), 0)
  }, bytes.toString('base64'))
  console.log(name, 'decoded audio peak', peak)
  assert.ok(peak > 0.001)
}

test('Studio · Fritz Haber · Together · 3D', async (t) => {
  const page = await open(t, 'create/?sci=fritz-haber&item=haber-process&duration=2&view=3d')
  await page.locator('[data-stage] canvas[role=img]').first().waitFor()
  await page.locator('#media-export').click()
  await proof(page, 'haber', 'landscape', 1280, 720)
})
test('Special · D-Glucose · 2D · WebM fallback', async (t) => {
  const page = await open(t, 'library/', { light: true, webm: true })
  await page.locator('main[aria-busy=false]').waitFor()
  await page.locator('#search').fill('D-Glucose')
  await page.locator('.special-card:visible [data-action="2d"]').first().click()
  await page.locator('#special-model [data-media-export]').click()
  await proof(page, 'glucose', 'portrait', 1080, 1920)
  assert.equal(
    await page.locator('.media-dialog video').evaluate((v) => v.currentSrc.startsWith('blob:')),
    true,
  )
  assert.match(await page.locator('.media-dialog [data-detail]').innerText(), /WEBM/)
})
test('Elements · Zr · 3D', async (t) => {
  const page = await open(t, 'elements/zr/')
  await page.locator('[data-element-structure] summary').click()
  await page.locator('[data-stage] svg').waitFor()
  await page.locator('[data-dimension]').selectOption('3d')
  await page.locator('[data-stage] canvas[role=img]').waitFor()
  await page.locator('[data-media-export]').click()
  await proof(page, 'zr', 'square', 720, 720)
})
test('Scientists · Haber · Separate · 2D', async (t) => {
  const page = await open(t, 'scientists/fritz-haber/', { light: true })
  const item = page.locator('#item-fritz-haber-haber-process')
  await item.locator('summary').click()
  await item.locator('[data-media-export]').click()
  await proof(page, 'haber-separate', 'landscape', 1280, 720, true)
})
test('Library · mobile file share and cancel', async (t) => {
  const page = await open(t, 'library/#zr', { mobile: true })
  await page.evaluate(() => {
    navigator.canShare = ({ files }) => files[0] instanceof File
    navigator.share = async ({ files }) => {
      window.shared = files[0].type
    }
  })
  const trigger = page.locator('#drawer [data-media-export]')
  await trigger.click()
  const box = page.locator('.media-dialog')
  await box.locator('[data-save]:enabled').click()
  assert.equal(await page.evaluate(() => window.shared), 'image/png')
  await box.screenshot({ path: join(dir, 'mobile.png') })
  await box.locator('[data-format]').selectOption('video')
  await box.locator('[data-save]:enabled').click()
  await box.locator('[data-cancel]').click()
  await box.waitFor({ state: 'detached' })
  assert.equal(await trigger.evaluate((b) => document.activeElement === b), true)
})
