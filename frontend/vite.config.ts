import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Same paths as production (see vercel.json): the API and share pages belong to FastAPI.
const backend = 'http://127.0.0.1:8000'

/** The public address of the site. Set SITE_URL on Vercel when a custom domain is added. */
const SITE_URL = (process.env.SITE_URL ?? 'https://roast-my-resume-nc.vercel.app').replace(/\/$/, '')

/** Fills in the address, adds the Search Console tag if there is one, and preloads the fonts the first screen draws. */
function seo(): Plugin {
  return {
    name: 'seo',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const tags = []
        const verify = process.env.GOOGLE_SITE_VERIFICATION
        if (verify) tags.push({ tag: 'meta', attrs: { name: 'google-site-verification', content: verify }, injectTo: 'head' as const })
        for (const file of Object.keys(ctx.bundle ?? {}).filter((f) => /(albert|shantell)-sans-latin-wght-normal.*\.woff2$/.test(f)))
          tags.push({
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${file}`, crossorigin: '' },
            injectTo: 'head' as const,
          })
        return { html: html.replaceAll('%SITE_URL%', SITE_URL), tags }
      },
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        // Shared cards are kept out of search with a noindex tag instead, because blocking them here
        // would also stop LinkedIn and WhatsApp from fetching the link preview.
        source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
      })
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${SITE_URL}/</loc>\n    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>\n  </url>\n</urlset>\n`,
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), seo()],
  server: { port: 5173, strictPort: true, proxy: { '/api': backend, '/r/': backend } },
  test: {
    environment: 'jsdom',
    globals: true,
    // On some Windows setups the default pools lose track of the test runner ("failed to find the
    // runner") and report no tests at all. This pool runs each file in its own isolated context.
    pool: 'vmThreads',
  },
})
