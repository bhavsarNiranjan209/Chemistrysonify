import type { APIRoute } from 'astro'
import { getCollection } from 'astro:content'
import { join } from 'node:path'
import sharp from 'sharp'
import { sourceDir } from '../../../lib/blog'

export async function getStaticPaths() {
  return (await getCollection('blog')).map(({ id, data }) => ({
    params: { slug: id },
    props: { file: data.cover.file },
  }))
}
export const GET: APIRoute<{ file: string }> = async ({ props }) => {
  const image = await sharp(join(sourceDir, 'covers', props.file))
    .rotate()
    .resize(1200, 630)
    .webp({ quality: 85 })
    .toBuffer()
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/webp' } })
}
