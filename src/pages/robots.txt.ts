import type { APIRoute } from 'astro'
import { href } from '../lib/paths'
// One permissive group covers search engines and AI crawlers alike.
export const GET: APIRoute = ({ site }) =>
  new Response(
    'User-agent: *\nAllow: /\nSitemap: ' + new URL(href('sitemap-index.xml'), site).href + '\n',
    { headers: { 'Content-Type': 'text/plain' } },
  )
