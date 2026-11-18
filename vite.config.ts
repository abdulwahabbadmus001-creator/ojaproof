import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, loadEnv } from 'vite'

function readCssToken(cssText: string, varName: string, fallback: string): string {
  const regex = new RegExp(`${varName}\\s*:\\s*([^;]+);`)
  const match = cssText.match(regex)
  return match?.[1]?.trim() || fallback
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiProxyTarget = (env.API_PROXY_TARGET || 'http://localhost:8000').replace(/\/+$/, '')

  const themeCss = fs.readFileSync(path.resolve(process.cwd(), 'src/config/theme.css'), 'utf8')
  const themeColor = readCssToken(themeCss, '--green', '#0b6b4f')
  const backgroundColor = readCssToken(themeCss, '--background', '#f6f4ee')

  const commonJson = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'src/content/en/common.json'), 'utf8'),
  ) as {
    appName: string
    appDescription: string
    pwa: {
      shortcutNewName: string
      shortcutNewShort: string
      shortcutNewDesc: string
      shortcutHistoryName: string
      shortcutHistoryShort: string
      shortcutHistoryDesc: string
    }
  }

  const appName = (env.VITE_APP_NAME || commonJson.appName).trim()
  const defaultLocale = (env.VITE_DEFAULT_LOCALE || 'en').trim()
  const enablePwaDev = (env.VITE_PWA_DEV || '').trim().toLowerCase() === 'true'
  const hasOgPng = fs.existsSync(path.resolve(process.cwd(), 'public/og-image.png'))

  return {
    define: {
      'import.meta.env.VITE_OG_IMAGE_AVAILABLE': JSON.stringify(hasOgPng),
    },
    server: {
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: [
          'favicon.svg',
          'favicon.ico',
          'icon-source.svg',
          'pwa-64x64.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'maskable-icon-512x512.png',
          'apple-touch-icon-180x180.png',
        ],
        devOptions: {
          enabled: enablePwaDev,
        },
        workbox: {
          cleanupOutdatedCaches: true,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webmanifest}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/v\//],
          runtimeCaching: [
            {
              urlPattern: ({ url, request }) =>
                !url.pathname.startsWith('/api/') &&
                !url.pathname.startsWith('/v/') &&
                (request.destination === 'font' || /\.woff2$/i.test(url.pathname)),
              handler: 'CacheFirst',
              options: {
                cacheName: 'ojaproof-fonts-v1',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
              },
            },
            {
              urlPattern: ({ url, request }) =>
                !url.pathname.startsWith('/api/') &&
                !url.pathname.startsWith('/v/') &&
                (request.destination === 'image' || /\.(?:svg|png|ico)$/i.test(url.pathname)),
              handler: 'CacheFirst',
              options: {
                cacheName: 'ojaproof-icons-v1',
                expiration: {
                  maxEntries: 40,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
              },
            },
          ],
        },
        manifest: {
          name: appName,
          short_name: appName,
          description: commonJson.appDescription,
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          background_color: backgroundColor,
          theme_color: themeColor,
          lang: defaultLocale,
          categories: ['finance', 'business'],
          icons: [
            {
              src: '/pwa-64x64.png',
              sizes: '64x64',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/maskable-icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: commonJson.pwa.shortcutNewName,
              short_name: commonJson.pwa.shortcutNewShort,
              description: commonJson.pwa.shortcutNewDesc,
              url: '/new',
              icons: [
                {
                  src: '/pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
            {
              name: commonJson.pwa.shortcutHistoryName,
              short_name: commonJson.pwa.shortcutHistoryShort,
              description: commonJson.pwa.shortcutHistoryDesc,
              url: '/history',
              icons: [
                {
                  src: '/pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
          ],
        },
      }),
    ],
  }
})
