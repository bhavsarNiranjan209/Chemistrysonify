import { defineConfig } from 'astro/config'
import { languages } from './src/i18n/locales.js'
import { copyFile, writeFile } from 'node:fs/promises'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import { siteConfig, isPlaceholder } from './site.config.js'
import { localizedPages } from './scripts/localized-pages.mjs'

const base = process.env.BASE_PATH || '/'
const customPages = []
export default defineConfig({
  site: siteConfig.siteUrl,
  base,
  output: 'static',
  // Let unmatched paths reach 404.astro even without a trailing slash.
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  build: { format: 'directory', inlineStylesheets: 'never' },
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0 },
    server: {
      // QA contains nested checkouts with dependency junctions back into this project.
      watch: { ignored: [/[/\\]\.qa(?:[/\\]|$)/, /[/\\]spiffy-sphere(?:[/\\]|$)/] },
    },
  },
  integrations: [
    {
      name: 'localized-pages',
      hooks: {
        'astro:build:done': async ({ dir, logger }) => {
          customPages.length = 0
          customPages.push(...(await localizedPages(dir, siteConfig.siteUrl, base)))
          logger.info('Localized HTML pages: ' + customPages.length)
        },
      },
    },
    sitemap({ customPages }),
    {
      name: 'release-settings',
      hooks: {
        'astro:build:done': async ({ dir }) => {
          // Cloudflare Pages serves these redirects before the static 404 fallback.
          const prefix = base.replace(/\/?$/, '/')
          const redirects = Object.keys(languages).map((code) => {
            const root = prefix + (code === 'en-US' ? '' : code + '/')
            return root + '3d/ ' + root + 'create/ 301'
          })
          // Keep cached social embeds from the previous host working.
          redirects.push(prefix + '.netlify/functions/share-image ' + prefix + 'share-image 301')
          await writeFile(new URL('_redirects', dir), redirects.join('\n') + '\n')
          // Preserve the original public sitemap URL for crawlers with saved settings.
          await copyFile(new URL('sitemap-index.xml', dir), new URL('sitemap.xml', dir))
        },
        'astro:build:start': ({ logger }) => {
          if (isPlaceholder)
            logger.warn(
              'RELEASE WARNING: Set the production URL and feedback destination in site.config.js before publishing.',
            )
        },
      },
    },
  ],
})
