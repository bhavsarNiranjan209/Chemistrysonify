import { subjectOf, escapeMarkup } from '../subject.js'

// Return the same Studio HTML to people and link readers, before client JS runs.
export default async function preview(request, context) {
  const url = new URL(request.url)
  const subject = subjectOf(url)
  const response = await context.next()
  if (
    !subject ||
    request.method !== 'GET' ||
    !response.ok ||
    !response.headers.get('content-type')?.includes('text/html')
  )
    return response
  const title = subject + ' · ChemistrySonify'
  const description = subject + ' · Turn chemistry into sound.'
  const image = new URL('/.netlify/functions/share-image', url)
  image.searchParams.set('subject', subject)
  const fields = { title, description, image: image.href, 'image:alt': title, url: url.href }
  const html = (await response.text())
    .replace(/<title>[^<]*<\/title>/, () => '<title>' + escapeMarkup(title) + '</title>')
    .replace(
      /<meta (?:property|name)="(?:(?:og|twitter):)?(title|description|url|image|image:alt)" content="[^"]*"[^>]*>/g,
      (tag, key) =>
        tag.replace(/content="[^"]*"/, () => 'content="' + escapeMarkup(fields[key]) + '"'),
    )
  const headers = new Headers(response.headers)
  for (const name of ['content-length', 'content-encoding', 'etag']) headers.delete(name)
  headers.set('cache-control', 'private, no-store')
  return new Response(html, { headers })
}
