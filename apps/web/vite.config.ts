import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    tailwindcss(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['logo.png', 'favicon.svg'],
      devOptions: { enabled: true, type: 'module' },
      manifest: {
        name: 'Lyra',
        short_name: 'Lyra',
        description: 'Local-first AI inference engine. Run models, spawn agents, build with AI — entirely on your machine.',
        theme_color: '#0c0a09',
        background_color: '#0c0a09',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        lang: 'en',
        categories: ['productivity', 'developer'],
        icons: [
          { src: 'logo.png', sizes: '192x192',   type: 'image/png' },
          { src: 'logo.png', sizes: '512x512',   type: 'image/png' },
          { src: 'logo.png', sizes: '1024x1024', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/v1/, /^\/health/],
        runtimeCaching: [
          {
            // Never cache API calls — always hit the local backend live
            // Matches both same-origin /v1/* and cross-origin localhost:4000/v1/*
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/v1') ||
              url.pathname === '/health' ||
              url.hostname === 'localhost' ||
              url.hostname === '127.0.0.1',
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
  server: {
    proxy: {
      '/v1':    { target: 'http://localhost:4000', changeOrigin: true },
      '/health':{ target: 'http://localhost:4000', changeOrigin: true },
    },
  },
})
