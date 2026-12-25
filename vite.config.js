import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'

const packageJson = JSON.parse(readFileSync('./package.json', 'utf-8'))

/**
 * Middleware local pour simuler/traiter l'endpoint API neutre /api/newsletter/export.
 * Permet de tester localement sans déploiement en production.
 */
function newsletterApiPlugin() {
  return {
    name: 'newsletter-api-middleware',
    configureServer(server) {
      server.middlewares.use('/api/newsletter/export', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Méthode non autorisée. Utilisez POST.' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });

        req.on('end', () => {
          try {
            const payload = JSON.parse(body || '{}');
            const apiKey = process.env.NEWSLETTER_API_KEY;
            const templateId = process.env.NEWSLETTER_TEMPLATE_ID;

            console.log('[Newsletter API Endpoint Neutre] Payload reçu avec succès :', {
              titre_campagne: payload.titre_campagne,
              nombre_prochaines_dates: payload.prochaines_dates?.length || 0,
              nombre_evenements_passes: payload.evenements_passes?.length || 0
            });

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                message: 'Brouillon de newsletter généré avec succès dans le service emailing.',
                draftId: `draft_${Date.now()}`,
                provider: apiKey ? 'brevo' : 'neutral-adapter-local',
                templateId: templateId || 'template-default',
                receivedData: payload
              })
            );
          } catch (err) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Format JSON invalide.' }));
          }
        });
      });

      server.middlewares.use('/api/newsletter/sync', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Méthode non autorisée. Utilisez POST.' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });

        req.on('end', () => {
          try {
            const payload = JSON.parse(body || '{}');
            console.log('[Newsletter API Sync Simulateur Local] Demande reçue :', payload);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                message: 'Synchronisation simulée avec succès en environnement local.',
                synced: payload.count || 1,
                total: payload.count || 1
              })
            );
          } catch (err) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Format JSON invalide.' }));
          }
        });
      });

      const handleDevManifest = (req, res) => {
        try {
          const fallbackManifest = JSON.parse(readFileSync('./public/manifest.json', 'utf-8'));
          const reqUrl = new URL(req.url || '/', 'http://localhost:5175');
          const grp = (reqUrl.searchParams.get('groupe') || reqUrl.searchParams.get('tenant') || '').trim();
          if (grp) {
            fallbackManifest.start_url = `/?groupe=${encodeURIComponent(grp)}`;
            fallbackManifest.id = fallbackManifest.start_url;
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          res.end(JSON.stringify(fallbackManifest, null, 2));
        } catch {
          res.statusCode = 500;
          res.end('{}');
        }
      };
      server.middlewares.use('/api/manifest.webmanifest', handleDevManifest);
      server.middlewares.use('/manifest.webmanifest', handleDevManifest);
    }
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  resolve: {
    alias: {
      'firebase/firestore': fileURLToPath(new URL('./src/demo/firestoreDemoAdapter.js', import.meta.url)),
      'firebase/auth': fileURLToPath(new URL('./src/demo/authDemoAdapter.js', import.meta.url)),
      'firebase/storage': fileURLToPath(new URL('./src/demo/storageDemoAdapter.js', import.meta.url)),
      'firebase/functions': fileURLToPath(new URL('./src/demo/functionsDemoAdapter.js', import.meta.url))
    }
  },
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(`v${packageJson.version}`)
  },
  plugins: [
    react(),
    tailwindcss(),
    newsletterApiPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icon-192-v2.png', 'icon-512-v2.png', 'icon-192-maskable-v2.png', 'icon-512-maskable-v2.png', 'icons/badge-alfaia-mono.png', 'apple-touch-icon.png', 'og-image.png', 'manifest.json'],
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        globIgnores: ['**/guide/**'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        manifestTransforms: [
          async (entries) => {
            const manifest = entries.map((entry) => {
              if (entry.url === 'index.html') {
                return { ...entry, url: 'app.html' };
              }
              return entry;
            });
            return { manifest, warnings: [] };
          }
        ],
        navigateFallback: 'app.html',
        navigateFallbackDenylist: [/^\/__/, /^\/assets\//, /^\/guide\//, /^\/robots\.txt$/, /^\/sitemap\.xml$/, /^\/version\.json$/, /^\/api\/manifest\.webmanifest/, /^\/manifest\.webmanifest/, /^\/manifest\.json$/],
        importScripts: ['/firebase-messaging-sw.js', '/share-target-sw.js'],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true
      }
    })
  ],
  server: {
    port: 5175,
    strictPort: true, // Interdit à Vite de basculer silencieusement sur un autre port
    host: '0.0.0.0',  // Permet l'accès réseau local (tablette / mobile)
  },
  build: {
    target: ['es2020', 'safari15.4', 'ios15.4'],
    modulePreload: false,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
        manualChunks(id) {
          if (id.includes('node_modules')) {
            const normalizedId = id.replace(/\\/g, '/');
            if (
              normalizedId.includes('/react/') ||
              normalizedId.includes('/react-dom/') ||
              normalizedId.includes('/scheduler/') ||
              normalizedId.includes('/react-helmet-async/') ||
              normalizedId.includes('/use-sync-external-store/')
            ) {
              return 'vendor-react';
            }
            if (normalizedId.includes('/firebase/') || normalizedId.includes('/@firebase/')) {
              return 'vendor-firebase';
            }
            if (
              normalizedId.includes('/jspdf/') ||
              normalizedId.includes('/fflate/') ||
              normalizedId.includes('/html2canvas/') ||
              normalizedId.includes('/canvg/') ||
              normalizedId.includes('/stackblur-canvas/') ||
              normalizedId.includes('/rgbcolor/') ||
              normalizedId.includes('/svg-pathdata/') ||
              normalizedId.includes('/fast-png/') ||
              normalizedId.includes('/iobuffer/')
            ) {
              return 'vendor-pdf';
            }
            if (
              normalizedId.includes('/@tiptap/') ||
              normalizedId.includes('/prosemirror') ||
              normalizedId.includes('/orderedmap/') ||
              normalizedId.includes('/rope-sequence/') ||
              normalizedId.includes('/w3c-keyname/')
            ) {
              return 'vendor-editor';
            }
            if (
              normalizedId.includes('/jszip/') ||
              normalizedId.includes('/pako/') ||
              normalizedId.includes('/html5-qrcode/') ||
              normalizedId.includes('/browser-image-compression/') ||
              normalizedId.includes('/qrcode.react/')
            ) {
              return 'vendor-tools';
            }
            return 'vendor';
          }
        }
      }
    }
  }
})
