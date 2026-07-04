// Scenario D: one framework does everything. Nuxt runs as a pure SPA
// (ssr: false) so the camera + WASM decoder never hit the server, while Nitro
// server routes provide the whole backend — one repo, one deploy.
export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  ssr: false, // SPA mode — critical for a camera/WASM app

  modules: ['@pinia/nuxt', '@vite-pwa/nuxt'],

  css: [
    // Fonts are self-hosted (no Google CDN): the app must load on isolated
    // warehouse networks. Subsets split by unicode-range, precached by the SW.
    '@fontsource/ibm-plex-sans/400.css',
    '@fontsource/ibm-plex-sans/500.css',
    '@fontsource/ibm-plex-sans/600.css',
    '@fontsource/ibm-plex-sans/700.css',
    '@fontsource/ibm-plex-mono/400.css',
    '@fontsource/ibm-plex-mono/500.css',
    '~/assets/css/main.css',
  ],

  app: {
    head: {
      title: 'Складской учёт',
      meta: [
        { charset: 'UTF-8' },
        {
          name: 'viewport',
          content: 'width=device-width, initial-scale=1.0, maximum-scale=1.0, viewport-fit=cover',
        },
        { name: 'theme-color', content: '#de6a12' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
      ],
      link: [{ rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' }],
    },
  },

  pwa: {
    registerType: 'autoUpdate',
    includeAssets: ['favicon.svg', 'icon.svg'],
    manifest: {
      name: 'МУТ · Складской учёт',
      short_name: 'Склад',
      description: 'Мобильный складской учёт: приёмка, отгрузка, инвентаризация, сканер ШК/QR',
      theme_color: '#de6a12',
      background_color: '#e4e2dd',
      display: 'standalone',
      orientation: 'portrait',
      start_url: '/',
      icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
    },
    workbox: {
      // Precache the whole shell INCLUDING the zxing WASM decoder and the
      // self-hosted fonts: after the first visit the scanner starts offline.
      globPatterns: ['**/*.{js,css,html,svg,woff2,wasm}'],
      maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      navigateFallback: '/',
      navigateFallbackDenylist: [/^\/api\//],
    },
    client: { installPrompt: false },
  },

  nitro: {
    plugins: ['~/server/plugins/init.ts'],
  },

  typescript: { strict: true },
});
