import { getCollection } from 'astro:content'
import type { APIRoute } from 'astro'
export const GET: APIRoute = async () => {
  const [scientists, inputs] = await Promise.all([
    getCollection('scientists'),
    getCollection('playables'),
  ])
  return Response.json({
    people: scientists.map(({ data: { slug, name, years, fieldsRaw, items } }) => ({
      slug,
      name,
      years,
      fieldsRaw,
      items: items.map(({ id, type, typeLabel, title, status, playableRef }) => ({
        id,
        type,
        typeLabel,
        title,
        status,
        playableRef,
      })),
    })),
    playables: Object.fromEntries(inputs.map(({ id, data }) => [id, data])),
  })
}
