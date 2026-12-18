/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'favicon-night.svg',
        'icon.svg',
        'icon-night.svg',
        'icon-animated.svg',
        'icon-animated-night.svg',
        'apple-touch-icon-180x180.png',
      ],
      manifest: {
        name: 'Perfect Pencil',
        short_name: 'Perfect Pencil',
        description: 'Creative OS para manga, webtoon, cómic, manhua y storyboard.',
        lang: 'es-CL',
        start_url: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#e6e3dc',
        theme_color: '#f4f3ef',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
          { src: 'maskable-icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      devOptions: { enabled: true },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
