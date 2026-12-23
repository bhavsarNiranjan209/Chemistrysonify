import type { APIRoute } from 'astro'
import { getCollection } from 'astro:content'
import { href } from '../../lib/paths'
import { rss } from '../../lib/blog'

export const GET: APIRoute = async ({ site }) =>
  new Response(rss(await getCollection('blog'), new URL(href('blog/'), site)), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  })
