import { Resvg } from '@resvg/resvg-wasm'
import { subjectOf, escapeMarkup } from './share-subject.ts'

export type Assets = { fetch(url: URL): Promise<Response> }

// The Pages runtime has no system fonts. Load only the scripts used by the subject.
function fontsFor(subject: string) {
  const fonts = ['regular', 'bold']
  if (/\p{Script=Arabic}/u.test(subject)) fonts.push('arabic')
  if (/\p{Script=Hangul}/u.test(subject)) fonts.push('korean')
  if (/\p{Script=Han}/u.test(subject)) fonts.push('chinese')
  if (/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]/u.test(subject))
    fonts.push('japanese')
  if (/[⇌⇄⇋⟶]/u.test(subject)) fonts.push('math')
  return fonts
}

export async function shareImage(request: Request, assets: Assets) {
  async function asset(path: string) {
    const response = await assets.fetch(new URL(path, request.url))
    if (!response.ok) throw Error('Missing share image asset ' + path)
    return new Uint8Array(await response.arrayBuffer())
  }

  const subject = subjectOf(new URL(request.url)) || 'ChemistrySonify'
  const [icon, ...fontBuffers] = await Promise.all([
    asset('/icon-192.png'),
    ...fontsFor(subject).map((name) => asset('/share-fonts/' + name + '.ttf')),
  ])
  const logo = btoa(String.fromCharCode(...icon))
  const lines = subject.match(/.{1,30}/gu) || []
  const size =
    lines.length === 1 ? Math.min(120, Math.floor(1020 / Math.max(1, subject.length))) : 36
  const text = lines
    .map(
      (line, i) =>
        '<text x="74" y="' +
        (350 + (i - (lines.length - 1) / 2) * 62) +
        '" fill="#ffffff" font-size="' +
        size +
        '" font-weight="bold">' +
        escapeMarkup(line) +
        '</text>',
    )
    .join('')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" xmlns:xlink="http://www.w3.org/1999/xlink" font-family="Arimo, sans-serif"><rect width="1200" height="630" fill="#080808"/><text x="189" y="118" font-size="40" fill="#46d9c2">ChemistrySonify</text>' +
    '<image x="74" y="54" width="96" height="96" xlink:href="data:image/png;base64,' +
    logo +
    '"/>' +
    text +
    '<text x="76" y="558" fill="#a8b6ba" font-size="32">Turn chemistry into sound</text></svg>'
  const renderer = new Resvg(svg, { font: { fontBuffers, defaultFontFamily: 'Arimo' } })
  try {
    const image = renderer.render()
    try {
      return new Response(new Uint8Array(image.asPng()), {
        headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' },
      })
    } finally {
      image.free()
    }
  } finally {
    renderer.free()
  }
}
