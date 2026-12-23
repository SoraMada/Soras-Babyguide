import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Nur im Build, weil der Dev-Server Inline-Skripte braucht. Der Gemini-Key liegt
// im localStorage: Mit dieser Regel kann ihn kein fremdes Ziel erreichen.
const csp: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: [
          "default-src 'self'",
          "connect-src 'self' https://generativelanguage.googleapis.com",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data:",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'none'",
        ].join('; '),
      },
      injectTo: 'head-prepend',
    },
  ],
}

export default defineConfig({
  // Relativ, damit dieselben Dateien unter /<repo>/ auf GitHub Pages und in der Android-App laufen.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    csp,
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Babyguide',
        short_name: 'Babyguide',
        description: 'Essen, Symptome und Hausmittel für Babys und Kleinkinder nachschlagen',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f3f5f1',
        theme_color: '#f3f5f1',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Ohne skipWaiting bliebe eine alte Version aktiv, bis alle Fenster geschlossen sind.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}'], skipWaiting: true, clientsClaim: true },
    }),
  ],
})
