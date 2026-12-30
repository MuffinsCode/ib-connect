import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const pages = [
  'index.html',
  'pages/how-it-works.html',
  'pages/artisans.html',
  'pages/artisan-profile.html',
  'pages/track-request.html',
  'pages/business-gallery.html',
  'pages/contact.html',
  'pages/support.html',
  'pages/privacy-policy.html',
  'pages/professional-register.html',
  'pages/professional-login.html',
  'pages/professional-dashboard.html',
  'pages/professional-notifications.html',
  'pages/professional-requests.html',
  'pages/professional-notification-settings.html',
  'pages/professional-profile.html',
  'pages/professional-images.html',
  'pages/professional-activity.html',
  'pages/founder-login.html',
  'pages/founder-dashboard.html'
];

function firebaseChunks(id) {
  if (!id.includes('/node_modules/')) return;

  // Keep the heavy Firestore runtime isolated from pages that do not use it.
  // Leave Firebase's shared internals to Rollup to avoid circular manual chunks.
  if (id.includes('/node_modules/@firebase/firestore/')) return 'firebase-firestore';
  if (id.includes('/node_modules/@firebase/auth/')) return 'firebase-auth';
  if (id.includes('/node_modules/@firebase/functions/')) return 'firebase-functions';
}

export default defineConfig({
  root: resolve(root, 'frontend'),
  envDir: root,
  plugins: [
    tailwindcss(),
    {
      name: 'ib-connect-favicon',
      transformIndexHtml() {
        return [
          { tag: 'link', attrs: { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/icon-32.png' }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'apple-touch-icon', sizes: '180x180', href: '/icon-180.png' }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'manifest', href: '/site.webmanifest' }, injectTo: 'head' },
          { tag: 'meta', attrs: { name: 'theme-color', content: '#07132b' }, injectTo: 'head' }
        ];
      }
    }
  ],
  build: {
    // Firestore is isolated to Firebase-powered pages; its current gzip size is ~159 KB.
    chunkSizeWarningLimit: 650,
    outDir: resolve(root, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: Object.fromEntries(
        pages.map((page) => [
          page.replaceAll('/', '-').replace('.html', ''),
          resolve(root, 'frontend', page)
        ])
      ),
      output: {
        manualChunks: firebaseChunks
      }
    }
  }
});
