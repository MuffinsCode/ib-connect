import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url));
const pages = ['index.html','pages/how-it-works.html','pages/artisans.html','pages/artisan-profile.html','pages/contact.html','pages/support.html','pages/privacy-policy.html','pages/professional-register.html','pages/professional-login.html','pages/professional-dashboard.html','pages/professional-notifications.html','pages/professional-requests.html','pages/professional-notification-settings.html','pages/professional-profile.html','pages/professional-images.html','pages/professional-activity.html','pages/founder-login.html','pages/founder-dashboard.html'];
export default defineConfig({ root: resolve(root,'frontend'), plugins:[tailwindcss()], build:{ outDir: resolve(root,'dist'), emptyOutDir:true, rollupOptions:{ input:Object.fromEntries(pages.map(p=>[p.replaceAll('/','-').replace('.html',''),resolve(root,'frontend',p)])) } } });
