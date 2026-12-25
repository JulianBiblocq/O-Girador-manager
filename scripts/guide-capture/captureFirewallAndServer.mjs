/**
 * captureFirewallAndServer.mjs
 * Pare-feu localhost strict (port 5175 + data: / blob:), résolution Playwright,
 * démarrage/réutilisation Vite local (`--strictPort`, `DISABLE_HMR=true`) et init FR.
 */
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

export const ORGANIZADOR_PORT = 5175;
export const ORGANIZADOR_BASE_URL = `http://127.0.0.1:${ORGANIZADOR_PORT}`;

/** Initialise les compteurs d'audit réseau du pare-feu hors-ligne. */
export function createFirewallStats() {
  return {
    allowedLocal: 0,
    blockedExternal: 0,
    passedExternal: 0,
    blockedHosts: new Set(),
    blockedUrls: [],
  };
}

function isAllowedOfflineUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'data:' || parsed.protocol === 'blob:') return true;
    const isHttp = parsed.protocol === 'http:' || parsed.protocol === 'https:';
    const isLocalHost = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
    const port = parsed.port || (parsed.protocol === 'https:' ? '443' : '80');
    return isHttp && isLocalHost && port === String(ORGANIZADOR_PORT);
  } catch {
    return false;
  }
}

/** Installe le pare-feu strict AVANT tout page.goto(). */
export async function installStrictLocalhostFirewall(context, stats) {
  await context.route('**/*', async (route) => {
    const rawUrl = route.request().url();
    if (isAllowedOfflineUrl(rawUrl)) {
      stats.allowedLocal++;
      await route.continue();
      return;
    }
    stats.blockedExternal++;
    if (stats.blockedUrls.length < 40 && !stats.blockedUrls.includes(rawUrl)) {
      stats.blockedUrls.push(rawUrl);
    }
    try {
      const parsed = new URL(rawUrl);
      stats.blockedHosts.add(parsed.hostname || parsed.protocol);
    } catch {
      stats.blockedHosts.add('malformed-url');
    }
    await route.abort('blockedbyclient');
  });

  context.on('response', (response) => {
    if (!isAllowedOfflineUrl(response.url())) {
      stats.passedExternal++;
    }
  });
}

/** Vérifie qu'aucune requête externe n'a franchi le pare-feu. */
export function assertZeroExternalRequests(stats) {
  if (stats.passedExternal !== 0) {
    throw new Error(
      `Violation du pare-feu hors-ligne : passedExternal=${stats.passedExternal} (attendu 0).`
    );
  }
}

/** Résout dynamiquement `chromium` depuis `@playwright/test` local ou dépôts frères. */
export async function resolvePlaywrightChromium(repoRoot) {
  const siblingCandidates = [
    path.resolve(repoRoot, 'node_modules/@playwright/test/index.mjs'),
    path.resolve(repoRoot, '../o-girador-vocal-lab/node_modules/@playwright/test/index.mjs'),
    path.resolve(repoRoot, '../o-girador-sequenciador/node_modules/@playwright/test/index.mjs'),
  ];
  for (const candidate of siblingCandidates) {
    if (!fs.existsSync(candidate)) continue;
    const mod = await import(pathToFileURL(candidate).href);
    if (mod?.chromium) return mod.chromium;
  }
  const fallback = await import('@playwright/test');
  return fallback.chromium;
}

function checkPortListening(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    sock.setTimeout(800);
    sock.once('connect', () => { sock.destroy(); resolve(true); });
    sock.once('error', () => { sock.destroy(); resolve(false); });
    sock.once('timeout', () => { sock.destroy(); resolve(false); });
    sock.connect(port, host);
  });
}

/** Démarre ou réutilise Vite sur 127.0.0.1:5175 (`--strictPort`). */
export async function ensureLocalViteServer(repoRoot) {
  if (await checkPortListening(ORGANIZADOR_PORT)) {
    console.log(`[STUDIO] Serveur Vite déjà actif sur 127.0.0.1:${ORGANIZADOR_PORT}`);
    return { stop: () => {} };
  }
  console.log(`[STUDIO] Démarrage temporaire de Vite sur 127.0.0.1:${ORGANIZADOR_PORT} (DISABLE_HMR=true)...`);
  const viteBin = path.join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(
    process.execPath,
    [viteBin, `--port=${ORGANIZADOR_PORT}`, '--host=127.0.0.1', '--strictPort'],
    {
      cwd: repoRoot,
      env: { ...process.env, DISABLE_HMR: 'true' },
      stdio: 'ignore',
    }
  );

  for (let i = 0; i < 90; i++) {
    if (await checkPortListening(ORGANIZADOR_PORT)) {
      console.log(`[STUDIO] Vite prêt sur 127.0.0.1:${ORGANIZADOR_PORT}`);
      return {
        stop: () => {
          try { child.kill(); } catch {}
        },
      };
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  try { child.kill(); } catch {}
  throw new Error(`Impossible de démarrer Vite sur le port ${ORGANIZADOR_PORT}.`);
}

/** Prépare la locale FR et Neutralise les fenêtres d'accueil/tours en session vierge. */
export function buildOrganizadorInitScript({ lang = 'fr' } = {}) {
  return `
    try {
      localStorage.setItem('o-girador-lang', '${lang}');
      localStorage.setItem('o_girador_lang', '${lang}');
      localStorage.setItem('ogirador_welcome_tour_seen', 'true');
      localStorage.setItem('ogirador_tour_welcome_done', 'true');
      sessionStorage.setItem('ogirador_capture_mode', 'true');
    } catch (_) {}
  `;
}
