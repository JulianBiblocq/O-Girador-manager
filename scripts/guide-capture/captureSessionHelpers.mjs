/**
 * captureSessionHelpers.mjs
 * Utilitaires partagés du Studio HD Organizador & Mostrador (Mode Clair uniquement).
 * Contexte anonyme strict port 5175, navigation pôles/onglets, PNG/WebP 1280x720 et boucles .webm VP9.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  ORGANIZADOR_BASE_URL,
  buildOrganizadorInitScript,
  installStrictLocalhostFirewall,
} from './captureFirewallAndServer.mjs';
import { GUIDE_CURSOR_INIT_SCRIPT } from './captureCursorOverlay.mjs';
import { encodeWebmVp9, encodeWebp1280 } from './ffmpegEncoder.mjs';

export const HD_VIEWPORT = { width: 1280, height: 720 };

/** Ouvre un contexte Chromium vierge (pare-feu strict 5175, serviceWorkers bloqués, Mode Clair). */
export async function openCaptureContext(browser, netStats, { deviceScaleFactor = 2, diagnostics = null, label = '' } = {}) {
  const context = await browser.newContext({
    storageState: undefined,
    viewport: HD_VIEWPORT,
    deviceScaleFactor,
    colorScheme: 'light',
    locale: 'fr-FR',
    serviceWorkers: 'block',
  });
  await installStrictLocalhostFirewall(context, netStats);
  await context.addInitScript(buildOrganizadorInitScript({ lang: 'fr' }));
  await context.addInitScript(GUIDE_CURSOR_INIT_SCRIPT);
  const page = await context.newPage();
  const events = { consoleErrors: [], pageErrors: [], httpErrors: [] };
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const txt = msg.text();
    if (!/ERR_BLOCKED_BY_CLIENT|Failed to load resource/i.test(txt)) {
      events.consoleErrors.push(txt);
    }
  });
  page.on('pageerror', (err) => events.pageErrors.push(String(err?.message || err)));
  page.on('response', (res) => {
    if (res.status() >= 400 && res.url().startsWith(ORGANIZADOR_BASE_URL)) {
      events.httpErrors.push(`${res.status()} ${res.url()}`);
    }
  });
  if (diagnostics) diagnostics.push({ label, events });
  return { context, page, cursor: { x: 640, y: 360 }, events };
}

/** Charge Organizador en mode Démo hors-ligne sur 127.0.0.1:5175. */
export async function bootOrganizadorDemo(page, { persona = 'mestre', routePath = '/demo', extraQuery = '' } = {}) {
  const extra = extraQuery ? `&${extraQuery}` : '';
  const url = `${ORGANIZADOR_BASE_URL}${routePath}?demo=true&capture=1&persona=${persona}${extra}`;
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('button[aria-label="Palette de commande"]', { state: 'visible', timeout: 30000 });
  await page.waitForTimeout(850);
}

/** Charge Mostrador ou la page bénévoles publique en mode Démo hors-ligne. */
export async function bootMostradorDemo(page, { routePath = '/mostrador/nachuva' } = {}) {
  const url = `${ORGANIZADOR_BASE_URL}${routePath}?demo=true&capture=1`;
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#hero, main, h1', { timeout: 30000 });
  await page.waitForTimeout(750);
}

/** Clique un pôle de la barre latérale desktop (`aside button`). */
export async function clickSidebarPole(page, matcher) {
  const btn = page.locator('button.theme-btn:visible').filter({ hasText: matcher }).first();
  await btn.waitFor({ state: 'visible', timeout: 10000 });
  await btn.click();
  await page.waitForTimeout(650);
}

/** Clique un sous-onglet du ruban horizontal (`[data-tab-id="..."]`). */
export async function clickRibbonTab(page, tabId) {
  const tab = page.locator(`[data-tab-id="${tabId}"]`).first();
  await tab.waitFor({ state: 'visible', timeout: 10000 });
  await tab.click();
  await page.waitForTimeout(650);
}

/** Défile proprement la zone principale ou la fenêtre vers une section ancrée. */
export async function scrollToSelector(page, selector, block = 'start') {
  await page.evaluate(({ sel, blk }) => {
    const el = document.querySelector(sel);
    if (el) el.scrollIntoView({ behavior: 'instant', block: blk });
  }, { sel: selector, blk: block });
  await page.waitForTimeout(350);
}

/** Capture une image fixe Mode Clair (PNG scout ou `.webp` 1280x720 Lanczos). */
export async function snapSceneImage(
  page,
  { ffmpegBin, outDir, tmpDir, cardId, isScout = false, showCursor = false }
) {
  await page.evaluate((vis) => window.__setGuideCursorVisible?.(vis), showCursor);
  await page.waitForTimeout(200);
  if (isScout) {
    const outPng = path.join(outDir, `${cardId}-light.png`);
    await page.screenshot({ path: outPng, type: 'png' });
    console.log(`  [SCOUT] ${cardId}-light.png (${(fs.statSync(outPng).size / 1024).toFixed(1)} Ko)`);
    return;
  }
  const pngPath = path.join(tmpDir, `${cardId}-light.png`);
  const outWebp = path.join(outDir, `${cardId}-light.webp`);
  await page.screenshot({ path: pngPath, type: 'png' });
  encodeWebp1280(ffmpegBin, pngPath, outWebp, 86);
  fs.rmSync(pngPath, { force: true });
  console.log(`  [WEBP]  ${cardId}-light.webp (${(fs.statSync(outWebp).size / 1024).toFixed(1)} Ko)`);
}

/** Enregistre une boucle vidéo muette `.webm` VP9 1280x720 à 30 fps (5,5–7,5 s). */
export async function recordHdLoop(
  browser,
  ffmpegBin,
  netStats,
  { outDir, tmpDir, cardId, setupFn, actionFn, durationMs = 6300, diagnostics = null }
) {
  const framesDir = fs.mkdtempSync(path.join(tmpDir, `vid-${cardId}-light-`));
  const { context, page, cursor } = await openCaptureContext(browser, netStats, {
    deviceScaleFactor: 1,
    diagnostics,
    label: `video:${cardId}`,
  });
  const fps = 30;
  const totalOutFrames = Math.round((durationMs / 1000) * fps);
  const captured = [];
  try {
    await setupFn(page, cursor);
    await page.evaluate(() => window.__setGuideCursorVisible?.(true));
    await page.waitForTimeout(180);
    const cdp = await context.newCDPSession(page);
    const startMs = performance.now();
    const first = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    captured.push({ relMs: 0, buf: Buffer.from(first.data, 'base64') });
    cdp.on('Page.screencastFrame', (evt) => {
      captured.push({ relMs: Math.max(0, performance.now() - startMs), buf: Buffer.from(evt.data, 'base64') });
      cdp.send('Page.screencastFrameAck', { sessionId: evt.sessionId }).catch(() => {});
    });
    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 92,
      maxWidth: 1280,
      maxHeight: 720,
      everyNthFrame: 1,
    });
    await actionFn(page, cursor);
    const elapsedMs = performance.now() - startMs;
    if (elapsedMs < durationMs) await page.waitForTimeout(Math.round(durationMs - elapsedMs));
    await cdp.send('Page.stopScreencast').catch(() => {});
    await cdp.detach().catch(() => {});
  } finally {
    await context.close();
  }
  let srcIdx = 0;
  for (let k = 0; k < totalOutFrames; k++) {
    const targetMs = (k / fps) * 1000;
    while (srcIdx + 1 < captured.length && captured[srcIdx + 1].relMs <= targetMs) srcIdx++;
    fs.writeFileSync(path.join(framesDir, `frame_${String(k).padStart(4, '0')}.jpg`), captured[srcIdx].buf);
  }
  const outWebm = path.join(outDir, `${cardId}-light.webm`);
  encodeWebmVp9(ffmpegBin, framesDir, outWebm, fps);
  fs.rmSync(framesDir, { recursive: true, force: true });
  console.log(
    `  [WEBM]  ${cardId}-light.webm (${(fs.statSync(outWebm).size / 1024).toFixed(1)} Ko · ` +
      `${captured.length} trames -> ${(durationMs / 1000).toFixed(1)}s @ 30fps)`
  );
}
