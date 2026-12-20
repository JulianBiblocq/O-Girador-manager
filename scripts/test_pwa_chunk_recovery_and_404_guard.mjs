/**
 * Test unitaire : garde-fou 404 assets manquants (`serveDynamicAppGuardHelper`),
 * résolution des hôtes Firebase Hosting et récupération anti-boucle des chunks PWA.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import {
  _resetChunkRecoveryStateForTests,
  isChunkLoadError,
  tryRecoverFromChunkError
} from '../src/utils/chunkRecovery.js';

const require = createRequire(import.meta.url);
const {
  isMissingStaticAssetPath,
  replyIfMissingStaticAsset,
  resolveHostingCandidates
} = require('../functions/helpers/serveDynamicAppGuardHelper');

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
}

function createMockResponse() {
  const headers = {};
  let statusCode = 200;
  let body = null;
  return {
    headers,
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
    set(key, value) {
      headers[key] = value;
    },
    status(code) {
      statusCode = code;
      return this;
    },
    send(payload) {
      body = payload;
      return this;
    }
  };
}

async function runTests() {
  console.log('=== TEST PWA CHUNK RECOVERY & GARDE-FOU 404 ===');

  // 1. Détection des assets statiques manquants
  const missingAssets = [
    '/assets/index-BRtE9cTw.js',
    '/assets/does-not-exist-probe.js',
    '/assets/index-BP6OdDFR.css?v=1',
    '/registerSW.js',
    '/logo.png',
    '/fonts/Cactus%20Regular.otf',
    '/data.json'
  ];
  for (const assetPath of missingAssets) {
    assert.equal(isMissingStaticAssetPath(assetPath), true, `Doit bloquer ${assetPath}`);
  }

  const validAppRoutes = [
    '/',
    '/app',
    '/app/events/123',
    '/index.html',
    '/app.html',
    '/manifest.webmanifest',
    '/api/manifest.webmanifest'
  ];
  for (const route of validAppRoutes) {
    assert.equal(isMissingStaticAssetPath(route), false, `Ne doit pas bloquer ${route}`);
  }

  const res404 = createMockResponse();
  assert.equal(replyIfMissingStaticAsset({ path: '/assets/missing.js' }, res404), true);
  assert.equal(res404.statusCode, 404);
  assert.equal(res404.headers['Cache-Control'], 'no-store, no-cache, must-revalidate');
  assert.equal(res404.headers['Content-Type'], 'text/plain; charset=utf-8');
  assert.equal(res404.body, 'Not Found');

  const resApp = createMockResponse();
  assert.equal(replyIfMissingStaticAsset({ path: '/app' }, resApp), false);
  console.log('✅ Garde-fou 404 assets statiques validé');

  // 2. Alignement des candidats Firebase Hosting
  assert.equal(
    resolveHostingCandidates({ cleanHost: 'organizador.o-girador.com' })[0],
    'o-girador-7828c.web.app'
  );
  assert.equal(
    resolveHostingCandidates({ cleanHost: 'mostrador.o-girador.com' })[0],
    'o-girador-7828c.web.app'
  );
  assert.equal(
    resolveHostingCandidates({ cleanHost: 'o-girador-organizador.web.app' })[0],
    'o-girador-organizador.web.app'
  );
  assert.equal(
    resolveHostingCandidates({ cleanHost: 'o-girador-mostrador.web.app' })[0],
    'o-girador-mostrador.web.app'
  );
  assert.equal(
    resolveHostingCandidates({ cleanHost: 'asso.exemple.org', isCustomDomain: true })[0],
    'o-girador-7828c.web.app'
  );
  console.log('✅ Ordre des hôtes Firebase Hosting validé');

  // 3. Détection des erreurs de chunk / MIME-type
  assert.equal(
    isChunkLoadError(new Error('Failed to load module script: MIME type of "text/html"')),
    true
  );
  assert.equal(
    isChunkLoadError(new Error('Failed to fetch dynamically imported module: /assets/x.js')),
    true
  );
  assert.equal(isChunkLoadError(new Error('Validation email incorrecte')), false);

  // 4. Ordre strict unregister() -> caches.delete() -> reload() & anti-boucle
  _resetChunkRecoveryStateForTests();
  const storage = createMemoryStorage();
  const events = [];
  const nav = {
    serviceWorker: {
      async getRegistrations() {
        events.push('getRegistrations');
        return [
          {
            async unregister() {
              events.push('unregister');
              return true;
            }
          }
        ];
      }
    }
  };
  const winCaches = {
    async keys() {
      events.push('caches.keys');
      return ['workbox-precache-v2'];
    },
    async delete(name) {
      events.push(`caches.delete:${name}`);
      return true;
    }
  };
  const reload = () => events.push('reload');

  const firstAttempt = await tryRecoverFromChunkError(new Error('MIME type'), {
    storage,
    nav,
    winCaches,
    reload,
    appVersion: 'v1.9.1'
  });
  assert.equal(firstAttempt, true);
  assert.deepEqual(events, [
    'getRegistrations',
    'unregister',
    'caches.keys',
    'caches.delete:workbox-precache-v2',
    'reload'
  ]);

  // Seconde tentative dans la même session/version : bloquée
  const secondAttempt = await tryRecoverFromChunkError(new Error('MIME type'), {
    storage,
    nav,
    winCaches,
    reload,
    appVersion: 'v1.9.1'
  });
  assert.equal(secondAttempt, false);
  assert.equal(events.length, 5, 'Aucune action supplémentaire autorisée sur la même version');

  // Nouvelle version : 1 nouvelle tentative autorisée
  _resetChunkRecoveryStateForTests();
  const thirdAttempt = await tryRecoverFromChunkError(new Error('MIME type'), {
    storage,
    nav,
    winCaches,
    reload,
    appVersion: 'v1.9.2'
  });
  assert.equal(thirdAttempt, true);
  console.log('✅ Récupération chunk (ordre unregister -> caches -> reload + anti-boucle) validée');

  // 5. Contrôles statiques de configuration
  const viteConfig = fs.readFileSync('vite.config.js', 'utf-8');
  assert.match(viteConfig, /\/\^\\\/assets\\\//, 'navigateFallbackDenylist doit exclure /assets/');

  const indexHtml = fs.readFileSync('index.html', 'utf-8');
  assert.match(indexHtml, /og_css_recovery_attempted/, 'index.html doit borner la reprise CSS');
  assert.doesNotMatch(indexHtml, /href \+ '\?v=' \+ Date\.now\(\)/, 'Pas de cache-buster aveugle');

  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf-8'));
  assert.equal(
    pkg.scripts['deploy:hosting'],
    'npm run build && firebase deploy --only hosting:organizador,hosting:organizador-legacy,hosting:mostrador'
  );
  console.log('✅ Contrôles statiques vite.config.js / index.html / package.json validés');
  console.log('🎉 Tous les tests PWA & garde-fou 404 sont PASS !');
}

runTests().catch((error) => {
  console.error('❌ Échec test PWA / garde-fou 404 :', error);
  process.exit(1);
});
