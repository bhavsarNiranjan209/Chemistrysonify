import assert from 'node:assert/strict'
import { test, after } from 'node:test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, join, sep } from 'node:path'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { Input, BufferSource, ALL_FORMATS } from 'mediabunny'
import { readRules, headersAt } from './host-headers.mjs'
import { languages } from '../src/i18n/locales.js'

const root = resolve(process.env.QA_DIST || 'dist')
const rules = readRules(await readFile(join(root, '_headers'), 'utf8'))
const dir = resolve('.qa/export-watermark')
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
after(() => browser.close())

async function open(
  t,
  path,
  { light = false, webm = false, mobile = false, locale = 'en-US' } = {},
) {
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
    ({ light, webm, locale }) => {
      localStorage.setItem('cs-language', locale)
      localStorage.setItem('cs-theme', light ? 'light' : 'dark')
      if (webm && window.VideoEncoder) {
        const support = VideoEncoder.isConfigSupported.bind(VideoEncoder)
        VideoEncoder.isConfigSupported = (config) =>
          config.codec.startsWith('avc')
            ? Promise.resolve({ supported: false, config })
            : support(config)
      }
    },
    { light, webm, locale },
  )
  await page.goto('http://localhost/' + path)
  if (locale !== 'en-US')
    await page.waitForSelector('#languages [value="' + locale + '"][aria-pressed=true]', {
      state: 'attached',
    })
  return page
}

async function translator(code) {
  const messages =
    code === 'en-US'
      ? {}
      : JSON.parse(await readFile(join(root, 'locales', code + '.json'), 'utf8'))
  return (key) => {
    if (code === 'en-US' || code === 'en-GB') return messages[key] ?? key
    assert.ok(messages[key]?.trim(), code + ' missing ' + key)
    return messages[key]
  }
}

async function proof(page, name, orientation, width, height, separate = false) {
  const translate = await translator(await page.getAttribute('html', 'lang'))
  const box = page.locator('.media-dialog[open]')
  const save = box.locator('[data-save]')
  async function ready() {
    await box.locator('[data-save]:enabled').waitFor({ timeout: 120000 })
    assert.notEqual(await save.textContent(), translate('Retry'), await box.innerText())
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
  assert.equal(await save.textContent(), translate('Save PNG'))
  if (orientation !== 'landscape') await box.locator('[data-orientation]').selectOption(orientation)
  await ready()
  const png = await file()
  assert.deepEqual(
    [png.readUInt32BE(16), png.readUInt32BE(20)],
    [width, height].map((n) => (n * 1440) / Math.min(width, height)),
  )
  await box.locator('[data-dismiss]').click()
  await page.locator('[data-export=video]:visible').click()
  await box.locator('[data-orientation]').selectOption(orientation)
  if (name === 'haber') await box.locator('[data-revolve]').check()
  if (name === 'glucose') await box.locator('[data-format]').selectOption('webm')
  if (separate) await box.locator('[data-layout]').selectOption('separate')
  if (Math.min(width, height) === 1080) await box.locator('[data-quality]').selectOption('1080')
  await ready()
  const detail = await box.locator('[data-detail]').innerText()
  assert.ok(detail.includes(translate('Estimated {size}').replace('{size}', '').trim()), detail)
  assert.equal(await save.textContent(), translate('Create video'))
  await box.screenshot({ path: join(dir, name + '-modal.png') })
  await save.click()
  await ready()
  assert.equal(
    await save.textContent(),
    translate(detail.includes('WEBM') ? 'Save WebM' : 'Save MP4'),
  )
  assert.equal(
    await box.locator('[role=status]').textContent(),
    translate('Video ready. Preview with sound or save the file.'),
  )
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
      // A completed seek can still expose the previous frame to drawImage.
      // Wait for the requested video frame to reach the compositor.
      const target = video.duration * fraction
      const presented = new Promise((resolve, reject) => {
        const timeout = setTimeout(
          () => reject(Error('Video frame unavailable at ' + target)),
          10000,
        )
        function check(_, metadata) {
          if (Math.abs(metadata.mediaTime - target) < 0.1) {
            clearTimeout(timeout)
            resolve()
          } else video.requestVideoFrameCallback(check)
        }
        video.requestVideoFrameCallback(check)
      })
      video.currentTime = target
      await Promise.all([sought, presented])
      ctx.drawImage(video, 0, 0)
      const u = Math.min(c.width, c.height)
      const data = ctx.getImageData(
        c.width / 2 - u * 0.13,
        c.height - u * 0.075,
        u * 0.26,
        u * 0.05,
      ).data
      let footer = 0
      for (let k = 0; k < data.length; k += 4) footer = Math.max(footer, data[k])
      return { size: [c.width, c.height], footer, png: c.toDataURL().split(',')[1] }
    }, fraction)
    await writeFile(
      join(dir, name + '-frame-' + Math.round(fraction * 100) + '.png'),
      Buffer.from(result.png, 'base64'),
    )
    assert.deepEqual(result.size, [width, height])
    assert.ok(result.footer < 16, 'old watermark badge still visible')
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

for (const view of ['2d', '3d']) {
  test('Oxygen · centered diagonal watermark behind the nucleus · ' + view, async (t) => {
    const page = await open(t, 'create/?q=O&duration=2&view=' + view)
    await page.locator('[data-orbital-tools]').waitFor()
    await page.selectOption('[data-sub]', '2s')
    await page.locator('[data-export=image]').click()
    const name = 'oxygen-' + view
    if (view === '2d') await proof(page, name, 'landscape', 1280, 720)
    else await proof(page, name, 'square', 1080, 1080)

    // Sample both ends in the reference's 900px coordinates. Allow color
    // variation where the moving inner orbit passes over the letters.
    for (const suffix of ['.png', '-frame-55.png']) {
      const { data, info } = await sharp(join(dir, name + suffix))
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })
      const scale = Math.min(info.width, info.height) / 900
      const ink = [0, 0]
      let nucleusGreen = 0
      for (let i = 0; i < data.length; i += 3) {
        const x = (((i / 3) % info.width) - info.width / 2) / scale
        const y = (Math.floor(i / 3 / info.width) - info.height / 2) / scale
        // Gray lettering would brighten the red annulus outside the O symbol.
        const radius = x * x + (y - 9) ** 2
        if (radius > 31 ** 2 && radius < 37 ** 2) nucleusGreen = Math.max(nucleusGreen, data[i + 1])
        const r = data[i]
        if (r < 90 || r > 185 || Math.abs(r - data[i + 1]) + Math.abs(r - data[i + 2]) > 22)
          continue
        const along = 0.809 * x - 0.588 * y
        const across = 0.588 * x + 0.809 * y
        if (Math.abs(across) < 20 && Math.abs(along) > 150 && Math.abs(along) < 197)
          ink[Number(along > 0)]++
      }
      assert.ok(nucleusGreen < 100, name + suffix + ' text on top of the nucleus')
      assert.ok(
        ink.every((count) => count > 20),
        name + suffix + ' missing diagonal text',
      )
    }
  })

  test('Watermark remains behind atoms and visible in open gaps · ' + view, async (t) => {
    for (const formula of ['H2O', 'O2', 'CO2']) {
      const page = await open(t, 'create/?q=' + formula + '&view=' + view)
      await page
        .locator(view === '2d' ? '[data-stage] svg' : '[data-stage] canvas[role=img]')
        .first()
        .waitFor()
      // Capture the unmarked foreground once. The text may move to a different
      // opening with each projection, so do not assume fixed pixel coordinates.
      await page.evaluate(() => {
        const draw = CanvasRenderingContext2D.prototype.fillText
        CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
          if (text === 'ChemistrySonify.com' && this.canvas.closest('.media-preview')) {
            const transform = this.getTransform()
            window.watermarkAngle = Math.atan2(transform.b, transform.a)
            window.foreground = this.canvas.toDataURL().split(',')[1]
          }
          return draw.call(this, text, ...args)
        }
      })
      await page.locator('[data-export=image]').click()
      await page.locator('.media-dialog [data-save]:enabled').waitFor()
      const pending = page.waitForEvent('download')
      await page.click('.media-dialog [data-save]')
      const file = join(dir, formula + '-' + view + '.png')
      await (await pending).saveAs(file)
      const { foreground, angle } = await page.evaluate(() => ({
        foreground: window.foreground,
        angle: window.watermarkAngle,
      }))
      assert.ok(angle < -0.3 && angle > -1, 'missing diagonal ChemistrySonify.com')
      const original = await sharp(Buffer.from(foreground, 'base64')).ensureAlpha().raw().toBuffer()
      const png = await sharp(file).ensureAlpha().raw().toBuffer()
      assert.equal(original.length, png.length)
      let ink = 0,
        overdraw = 0
      for (let i = 0; i < png.length; i += 4) {
        if (original[i + 3] === 255) {
          if (
            original[i] !== png[i] ||
            original[i + 1] !== png[i + 1] ||
            original[i + 2] !== png[i + 2]
          )
            overdraw++
        } else if (
          original[i + 3] === 0 &&
          png[i] > 90 &&
          png[i] < 180 &&
          png[i] === png[i + 1] &&
          png[i] === png[i + 2]
        )
          ink++
      }
      assert.equal(overdraw, 0, 'watermark on top of an opaque surface')
      assert.ok(ink > 3000, formula + ' lettering obscured')
    }
  })
}

test('Export controls and generated 2D previews in all languages', async (t) => {
  const page = await open(t, 'create/?q=H2O&duration=2&view=2d')
  await page.locator('[data-stage] svg').first().waitFor()
  const evidence = []
  const dialog = page.locator('.media-dialog[open]')
  for (const code of Object.keys(languages)) {
    const tr = await translator(code)
    if (code !== 'en-US') {
      await page.locator('header [data-language]').press('Enter')
      await page.locator('#languages [value="' + code + '"]').click()
      await page.locator('#languages').waitFor({ state: 'hidden' })
    }
    assert.equal(await page.getAttribute('html', 'lang'), code)
    const actions = await page.locator('#exports button').allTextContents()
    assert.deepEqual(
      actions.map((s) => s.trim()),
      [tr('Image'), tr('Video'), 'WAV', tr('Share')],
      code,
    )
    await page.locator('[data-export=image]').click()
    await dialog.locator('[data-save]:enabled').waitFor()
    const observed = await dialog.evaluate((box) => ({
      heading: box.querySelector('h2').textContent.trim(),
      names: [...box.querySelectorAll('[data-dismiss],.media-preview canvas,video,progress')].map(
        (el) => el.getAttribute('aria-label'),
      ),
      fields: [...box.querySelectorAll('legend,label')].map((el) =>
        [...el.childNodes]
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => n.textContent)
          .join('')
          .trim(),
      ),
      options: [...box.querySelectorAll('select option')].map((el) => el.textContent.trim()),
      buttons: [...box.querySelectorAll('footer button')].map((el) => el.textContent.trim()),
      overflow: box.scrollWidth - box.clientWidth,
    }))
    assert.equal(observed.heading, tr('Image'), code)
    assert.deepEqual(
      observed.names,
      [
        tr('Close export'),
        tr('2D preview of {title}').replace('{title}', tr('Water')),
        tr('Video preview'),
        tr('Video export'),
      ],
      code,
    )
    assert.deepEqual(
      observed.fields,
      [
        'Export settings',
        'Format',
        'Image size',
        'Orientation',
        'Quality',
        'Reaction',
        'Vibration',
        'Auto-rotate',
      ].map(tr),
      code,
    )
    assert.deepEqual(
      observed.options,
      [
        'MP4',
        'WebM',
        '720p',
        '1080p',
        '1440p',
        '2160p',
        tr('Landscape'),
        tr('Portrait'),
        tr('Square'),
        '720p · ' + tr('8 Mbps'),
        '1080p · ' + tr('14 Mbps'),
        tr('Together'),
        tr('Separate'),
      ],
      code,
    )
    assert.deepEqual(observed.buttons, ['Cancel', 'Download', 'Save PNG'].map(tr), code)
    assert.ok(observed.overflow <= 1, code)
    const size = dialog.locator('[data-detail] bdi').first()
    assert.equal(await size.textContent(), '2560 × 1440')
    assert.equal(await size.evaluate((el) => getComputedStyle(el).direction), 'ltr')
    evidence.push({ code, ...observed })
    if (code === 'ar' || code === 'de')
      await dialog.screenshot({ path: join(dir, code + '-preview.png') })
    await dialog.locator('[data-dismiss]').click()
    await dialog.waitFor({ state: 'detached' })
    await page.click('#exports [data-export=sound]')
    assert.equal((await dialog.locator('#sound-title').innerText()).trim(), tr('Sound'), code)
    assert.deepEqual(
      await dialog.locator('.sound-options span').allTextContents(),
      ['The sound you hear during playback.', 'Music notes to edit in a music app.'].map(tr),
      code,
    )
    await dialog.locator('[data-dismiss]').click()
    await page.click('#exports [data-export=video]')
    assert.equal((await dialog.locator('h2').innerText()).trim(), tr('Video'))
    assert.ok(await dialog.locator('[data-revolve]').isVisible())
    await dialog.locator('[data-dismiss]').click()
  }
  assert.equal(evidence.length, 20)
  await writeFile(join(dir, 'languages.json'), JSON.stringify(evidence, null, 2))
})

test('Scientist attribution follows the selected item and clears on manual entry', async (t) => {
  const page = await open(t, 'create/?sci=john-dalton&item=water&view=2d')
  await page.locator('[data-stage] svg').first().waitFor()
  await page.evaluate(() => {
    const draw = CanvasRenderingContext2D.prototype.fillText
    window.labels = []
    CanvasRenderingContext2D.prototype.fillText = function (value, x, y, ...args) {
      if (this.canvas.closest('.media-preview') && y > this.canvas.height * 0.9)
        window.labels.push(value)
      return draw.call(this, value, x, y, ...args)
    }
  })
  for (const linked of [true, false]) {
    if (!linked) {
      await page.fill('#q', 'CO2')
      await page.fill('#q', 'H2O')
      await page.locator('#scientist-context').waitFor({ state: 'hidden' })
    }
    await page.evaluate(() => {
      window.labels = []
    })
    await page.click('#exports [data-export=image]')
    const dialog = page.locator('.media-dialog[open]')
    await dialog.locator('[data-save]:enabled').waitFor()
    assert.deepEqual(await page.evaluate(() => window.labels), linked ? ['John Dalton'] : [])
    const pending = page.waitForEvent('download')
    await dialog.locator('[data-save]').click()
    const png = await pending
    assert.equal(png.suggestedFilename().includes('John-Dalton'), linked)
    const footer = await sharp(await png.path())
      .extract({ left: 640, top: 1296, width: 1280, height: 48 })
      .greyscale()
      .raw()
      .toBuffer()
    assert.equal(
      footer.some((channel) => channel > 80),
      linked,
    )
    await dialog.locator('[data-dismiss]').click()
    await dialog.waitFor({ state: 'detached' })
  }
})

test('Studio · Fritz Haber · Together · 3D', async (t) => {
  const page = await open(t, 'create/?sci=fritz-haber&item=haber-process&duration=2&view=3d', {
    locale: 'es',
  })
  await page.locator('[data-stage] canvas[role=img]').first().waitFor()
  await page.locator('[data-export=image]').click()
  await proof(page, 'haber', 'landscape', 1280, 720)
})
test('Studio · localized score, audio downloads, preview retry and mute warning', async (t) => {
  const page = await open(t, 'create/?q=H2O&duration=2&view=2d', { locale: 'es' })
  const tr = await translator('es')
  await page.locator('[data-stage] svg').first().waitFor()
  await page.click('#exports [data-export=sound]')
  for (const [button, extension] of [
    ['wav', 'wav'],
    ['midi', 'mid'],
  ]) {
    const event = page.waitForEvent('download')
    await page.click('.media-dialog [data-' + button + ']')
    const result = await event
    assert.ok(result.suggestedFilename().endsWith('.' + extension))
    const path = join(dir, 'es-score.' + extension)
    await result.saveAs(path)
    const bytes = await readFile(path)
    assert.equal(bytes.toString('ascii', 0, 4), button === 'wav' ? 'RIFF' : 'MThd')
    assert.ok(button === 'wav' ? bytes.subarray(44).some((v) => v > 4) : bytes.includes(0x90))
    if (button === 'wav') {
      const wav = new Input({ formats: ALL_FORMATS, source: new BufferSource(bytes) })
      const cover = (await wav.getMetadataTags()).images?.find(
        (image) => image.kind === 'coverFront',
      )
      assert.equal(cover?.mimeType, 'image/png')
      const download = page.waitForEvent('download')
      await page.click('.media-dialog [data-save]')
      const image = await download
      assert.ok(Buffer.from(cover.data).equals(await readFile(await image.path())))
      wav.dispose()
    }
    console.log('es-score', extension, bytes.length, 'bytes')
    assert.equal(await page.textContent('.media-dialog [role=status]'), tr('Download started.'))
  }
  await page.click('.media-dialog [data-dismiss]')
  await page.locator('#volume').evaluate((input) => {
    input.value = '0'
    input.dispatchEvent(new Event('input'))
    const encode = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (callback, ...args) {
      if (!this.closest('.media-dialog')) return encode.call(this, callback, ...args)
      HTMLCanvasElement.prototype.toBlob = encode
      callback(null)
    }
  })
  await page.locator('[data-export=image]').click()
  const box = page.locator('.media-dialog')
  const status = box.locator('[role=status]')
  const save = box.locator('[data-save]:enabled')
  await save.waitFor()
  assert.equal(await status.textContent(), tr('Could not encode the PNG.'))
  assert.equal(await save.textContent(), tr('Retry'))
  await save.click()
  await save.waitFor()
  assert.equal(await save.textContent(), tr('Save PNG'))
  await box.locator('[data-dismiss]').click()
  await page.locator('[data-export=video]:visible').click()
  await save.waitFor()
  assert.equal(await status.textContent(), tr('Studio volume is muted. This video will be silent.'))
})
test('Special · D-Glucose · 2D · WebM fallback', async (t) => {
  const page = await open(t, 'discover/', { light: true, webm: true, locale: 'ja' })
  await page.locator('main[aria-busy=false]').waitFor()
  await page.locator('#search').fill('D-Glucose')
  await page.locator('.special-card:visible a.btn').first().click()
  await page.waitForURL((url) => url.pathname.endsWith('/create/'))
  await page.locator('main[aria-busy=false]').waitFor()
  await page.locator('[data-stage] svg[role=group]').waitFor()
  await page.locator('#exports [data-export=image]').click()
  await proof(page, 'glucose', 'portrait', 1080, 1920)
  assert.equal(
    await page.locator('.media-dialog video').evaluate((v) => v.currentSrc.startsWith('blob:')),
    true,
  )
  assert.match(await page.locator('.media-dialog [data-detail]').innerText(), /WEBM/)
})
test('Elements · Zr · 3D', async (t) => {
  const page = await open(t, 'elements/zr/', { locale: 'ar' })
  await page.locator('[data-element-structure] summary').click()
  await page.locator('[data-orbitals] canvas').waitFor()
  await page.locator('[data-dimension]').selectOption('3d')
  await page.locator('[data-stage] canvas[role=img]').waitFor()
  await page.locator('[data-export=image]').click()
  await proof(page, 'zr', 'square', 720, 720)
})
test('Scientists · Haber · Separate · 2D', async (t) => {
  const page = await open(t, 'scientists/fritz-haber/', { light: true })
  const item = page.locator('#item-fritz-haber-haber-process')
  await item.locator('summary').click()
  await item.locator('[data-export=image]').click()
  await proof(page, 'haber-separate', 'landscape', 1280, 720, true)
})
test('Library · mobile file share and cancel', async (t) => {
  const page = await open(t, 'library/#zr', { mobile: true, locale: 'ar' })
  const tr = await translator('ar')
  await page.evaluate(() => {
    navigator.canShare = ({ files }) => files[0] instanceof File
    navigator.share = async ({ files }) => {
      window.shared = files[0].type
    }
  })
  const trigger = page.locator('#drawer [data-export=image]')
  await trigger.click()
  const box = page.locator('.media-dialog')
  await box.locator('[data-save]:enabled').click()
  assert.equal(await page.evaluate(() => window.shared), 'image/png')
  const status = box.locator('[role=status]')
  assert.equal(await status.textContent(), tr('Shared.'))
  for (const [name, message] of [
    ['AbortError', 'Sharing cancelled.'],
    ['NotAllowedError', 'Sharing failed. Download the file instead.'],
  ]) {
    await page.evaluate((name) => {
      navigator.share = async () => {
        throw new DOMException('Native share failed', name)
      }
    }, name)
    await box.locator('[data-save]').click()
    assert.equal(await status.textContent(), tr(message))
  }
  await box.screenshot({ path: join(dir, 'mobile.png') })
  const download = page.waitForEvent('download')
  await box.locator('[data-download]').click()
  assert.equal(await (await download).failure(), null)
  assert.equal(await status.textContent(), tr('Download started.'))
  await box.locator('[data-dismiss]').click()
  await page.locator('[data-export=video]:visible').click()
  await box.locator('[data-save]:enabled').click()
  await box.locator('[data-cancel]').click()
  await box.waitFor({ state: 'detached' })
  assert.equal(
    await page.locator('#drawer [data-export=video]').evaluate((b) => document.activeElement === b),
    true,
  )
})
