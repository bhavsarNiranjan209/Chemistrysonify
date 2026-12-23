import { loadPosts, postSchema } from './lib/blog.ts'
import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import elementRows from './data/elements.json'
import scientistRows from './data/scientists.json'
import playableRows from './data/playables.json'
import { profileSchema, playableSchema, validateCatalog } from './lib/scientist-catalog.ts'

const text = z.string().trim().min(1)
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const measured = z.number().positive().nullable()
const element = z
  .object({
    id,
    number: z.int().min(1).max(118),
    symbol: z.string().regex(/^[A-Z][a-z]?$/),
    name: text,
    weight: measured,
    group: z.int().min(1).max(18).nullable(),
    period: z.int().min(1).max(7),
    block: z.enum(['s', 'p', 'd', 'f']),
    category: text,
    configuration: text.nullable(),
    shells: z.array(z.int().min(0).max(32)).min(1).max(7).nullable(),
    state: z.enum(['Solid', 'Liquid', 'Gas']).nullable(),
    electronegativity: z.number().min(0).max(4).nullable(),
    melting: measured,
    boiling: measured,
    density: measured,
    radius: measured,
    ionization: measured,
    year: z.union([z.int(), z.literal('Ancient')]).nullable(),
    discoverer: text.nullable(),
    description: text,
  })
  .refine((e) => !e.shells || e.shells.reduce((sum, n) => sum + n, 0) === e.number, {
    message: 'Neutral shell populations must sum to the atomic number.',
  })
const catalog = validateCatalog(scientistRows, playableRows)
function unique(values: (string | number)[], label: string) {
  if (new Set(values).size !== values.length)
    throw Error('Duplicate ' + label + ' in content catalog.')
}
export const collections = {
  blog: defineCollection({ schema: postSchema, loader: async () => loadPosts() }),
  elements: defineCollection({
    schema: element,
    loader: async () => {
      const rows = z
        .array(element)
        .length(118)
        .parse(elementRows.map((e) => ({ ...e, id: e.symbol.toLowerCase() })))
      unique(
        rows.map((e) => e.number),
        'atomic number',
      )
      unique(
        rows.map((e) => e.id),
        'element ID',
      )
      return rows
    },
  }),
  scientists: defineCollection({ schema: profileSchema, loader: async () => catalog.scientists }),
  playables: defineCollection({ schema: playableSchema, loader: async () => catalog.playables }),
}
