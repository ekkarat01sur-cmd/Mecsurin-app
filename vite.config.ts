import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const basePath = process.env.VITE_BASE_PATH || './';
  const devRouteBase =
    basePath === './' ? '/' : basePath.endsWith('/') ? basePath : `${basePath}/`;
  const pwaManifest = {
    id: basePath,
    name: 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
    short_name: 'ศศค.สุรินทร์',
    description:
      'ระบบสารสนเทศและแพลตฟอร์มการศึกษาทางคลินิกครบวงจร สำหรับนักศึกษาแพทย์ อาจารย์แพทย์ และฝ่ายวิชาการ ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
    theme_color: '#032C22',
    background_color: '#F6FAF8',
    display: 'standalone' as const,
    orientation: 'any' as const,
    start_url: basePath,
    scope: basePath,
    lang: 'th',
    categories: ['medical', 'education', 'productivity'],
    shortcuts: [
      {
        name: 'บันทึก E-Logbook',
        short_name: 'E-Logbook',
        description: 'เปิดระบบบันทึกหัตถการและเคสผู้ป่วย',
        url: `${basePath}?tab=logbook`,
        icons: [{src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png'}],
      },
      {
        name: 'ตารางเวร & เช็กอิน QR',
        short_name: 'ตารางเวร',
        description: 'ตรวจสอบตารางเวรหอผู้ป่วยและสแกน QR Check-in',
        url: `${basePath}?tab=curriculum`,
        icons: [{src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png'}],
      },
      {
        name: 'ประเมินผล OSCE / EPA',
        short_name: 'OSCE / EPA',
        description: 'ดูผลประเมินทางคลินิกและเกรดรายวิชา',
        url: `${basePath}?tab=assessment`,
        icons: [{src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png'}],
      },
    ],
    icons: [
      {
        src: 'pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: 'pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: 'pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };

  return {
    base: basePath,
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'dev-pwa-safe-manifest',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const urlPath = req.url?.split('?')[0];
            if (urlPath === `${devRouteBase}manifest.webmanifest` || urlPath === '/manifest.webmanifest') {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
              res.end(JSON.stringify(pwaManifest, null, 2));
              return;
            }
            if (
              process.env.DISABLE_HMR === 'true' &&
              (urlPath === '/@vite-plugin-pwa/pwa-entry-point-loaded' ||
                urlPath === `${devRouteBase}@vite-plugin-pwa/pwa-entry-point-loaded`)
            ) {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
              res.end('export default function registerDevSW() {}\n');
              return;
            }
            next();
          });
        },
        transformIndexHtml(html: string) {
          if (html.includes('rel="manifest"')) {
            return html;
          }
          return html.replace(
            '</head>',
            `    <link rel="manifest" href="${basePath}manifest.webmanifest" />\n  </head>`
          );
        },
      },
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'favicon-32x32.png',
          'favicon-64x64.png',
          'surin-mec-logo.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: pwaManifest,
        workbox: {
          maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const builtIndex = path.join(distDir, 'index.html');
          const built404 = path.join(distDir, '404.html');
          if (fs.existsSync(builtIndex)) {
            fs.copyFileSync(builtIndex, built404);
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
