import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import { localApi } from './scripts/local-api.ts';
import { VitePWA } from 'vite-plugin-pwa';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const name of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'APP_URL'])
    if (env[name]) process.env[name] = env[name];
  return {
    plugins: [
      react(),
      localApi(),
      VitePWA({
        selfDestroying: true,
        registerType: 'prompt',
        injectRegister: null,
        includeAssets: ['fonts/*.woff2', 'fonts/font.css', 'icons/*.svg', 'icons/*.png'],
        manifest: {
          name: 'Hisaab',
          short_name: 'Hisaab',
          description: 'Kis se lena hai, kis ko dena hai, aur paisa kahan gaya',
          theme_color: '#FFD23F',
          background_color: '#FFFFFF',
          display: 'standalone',
          start_url: '/#/app',
          scope: '/',
          id: '/',
          shortcuts: [
            {
              name: 'Likho',
              url: '/#/app?likho',
              icons: [{ src: '/icons/hisaab-192.png', sizes: '192x192' }],
            },
            {
              name: 'Kharcha baanto',
              url: '/#/app?baanto',
              icons: [{ src: '/icons/hisaab-192.png', sizes: '192x192' }],
            },
            {
              name: 'Kis se lena hai',
              url: '/#/app/people?filter=get',
              icons: [{ src: '/icons/hisaab-192.png', sizes: '192x192' }],
            },
            {
              name: 'Har mahine',
              url: '/#/app/mahina',
              icons: [{ src: '/icons/hisaab-192.png', sizes: '192x192' }],
            },
          ],
          // A bank message shared to the app stays on the phone: public/yaad-sw.js answers this address.
          share_target: {
            action: '/bank',
            method: 'POST',
            enctype: 'multipart/form-data',
            params: { title: 'title', text: 'text', url: 'url' },
          },
          icons: [
            { src: '/icons/hisaab-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icons/hisaab-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          ],
        },
        workbox: {
          importScripts: ['/yaad-sw.js'],
          globPatterns: ['**/*.{js,css,html}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
        },
        devOptions: { enabled: false },
      }),
    ],
    root: 'frontend',
    publicDir: '../public',
    envDir: fileURLToPath(new URL('.', import.meta.url)),
    build: { outDir: '../dist', emptyOutDir: true },
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      fs: { allow: [fileURLToPath(new URL('.', import.meta.url))] },
    },
  };
});
