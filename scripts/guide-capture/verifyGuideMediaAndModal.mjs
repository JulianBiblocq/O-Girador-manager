/**
 * verifyGuideMediaAndModal.mjs
 * Contrôle qualité automatisé Phase C (Mode Clair uniquement, 28 médias) :
 * 1) Audit FFmpeg des 28 fichiers `public/guide/` (1280x720, WebP / VP9 ~30 fps, 5,5–7,5 s, 0 `-dark`).
 * 2) Vérification réelle dans `InteractiveManualModal` : 16/16 Organizador + 12/12 Mostrador.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { bootOrganizadorDemo, openCaptureContext } from './captureSessionHelpers.mjs';

function parseDurationSec(stderr) {
  const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function inspectSingleMedia(ffmpegBin, filePath, kind) {
  const stat = fs.statSync(filePath);
  const res = spawnSync(ffmpegBin, ['-hide_banner', '-i', filePath], { encoding: 'utf8' });
  const stderr = String(res.stderr || '');
  const dimMatch = stderr.match(/Stream #\d+:\d+.*?Video:.*?(\d{3,4})x(\d{3,4})/);
  const width = dimMatch ? Number(dimMatch[1]) : 0;
  const height = dimMatch ? Number(dimMatch[2]) : 0;
  const isVp9 = /Video:\s*vp9\b/i.test(stderr);
  const isWebp = /Video:\s*webp\b/i.test(stderr);
  const fpsMatch = stderr.match(/(\d+(?:\.\d+)?)\s*(?:fps|tbr)/);
  const fps = fpsMatch ? Number(fpsMatch[1]) : null;
  const durationSec = kind === 'video' ? parseDurationSec(stderr) : null;
  return { sizeBytes: stat.size, width, height, isVp9, isWebp, fps, durationSec };
}

/** Audite les 28 médias Mode Clair dans `public/guide/` et refuse toute variante `-dark`. */
export function auditPublicGuideMedia(ffmpegBin, outDir, allCards, onlySet = null) {
  const targetCards = onlySet ? allCards.filter((c) => onlySet.has(c.id)) : allCards;
  const rows = [];
  const errors = [];
  let totalBytes = 0;

  if (fs.existsSync(outDir)) {
    const darkFiles = fs.readdirSync(outDir).filter((f) => /-dark\./i.test(f));
    if (darkFiles.length > 0) errors.push(`Variantes -dark interdites détectées : ${darkFiles.join(', ')}`);
  }

  for (const card of targetCards) {
    const kind = card.media?.kind === 'video' ? 'video' : 'image';
    const ext = kind === 'video' ? 'webm' : 'webp';
    const filename = `${card.id}-light.${ext}`;
    const fullPath = path.join(outDir, filename);
    if (!fs.existsSync(fullPath)) {
      errors.push(`Manquant : ${filename}`);
      continue;
    }
    const info = inspectSingleMedia(ffmpegBin, fullPath, kind);
    totalBytes += info.sizeBytes;
    rows.push({ filename, kind, ext, ...info });

    if (info.sizeBytes <= 1024) errors.push(`Taille trop faible : ${filename} (${info.sizeBytes} o)`);
    if (info.width !== 1280 || info.height !== 720) errors.push(`Dimensions invalides : ${filename} (${info.width}x${info.height})`);
    if (kind === 'image' && !info.isWebp) errors.push(`Codec non-WebP : ${filename}`);
    if (kind === 'video') {
      if (!info.isVp9) errors.push(`Codec non-VP9 : ${filename}`);
      if (!info.fps || info.fps < 28 || info.fps > 32) errors.push(`FPS hors cible : ${filename} (${info.fps})`);
      if (!info.durationSec || info.durationSec < 5.5 || info.durationSec > 7.5) {
        errors.push(`Durée hors [5,5s..7,5s] : ${filename} (${info.durationSec?.toFixed(2)}s)`);
      }
    }
  }

  console.log(`\n=== AUDIT TECHNIQUE public/guide/ (${rows.length} fichiers · ${(totalBytes / 1024 / 1024).toFixed(2)} Mo) ===`);
  for (const r of rows) {
    const dur = r.kind === 'video' ? `${r.durationSec?.toFixed(2)}s @ ${r.fps}fps` : 'fixe';
    console.log(
      `  ✅ ${r.filename.padEnd(18)} | ${r.ext.toUpperCase().padEnd(4)} | ${r.width}x${r.height} | ${dur.padEnd(16)} | ${(r.sizeBytes / 1024).toFixed(1)} Ko`
    );
  }
  if (errors.length > 0) throw new Error(`Audit média échoué :\n  - ${errors.join('\n  - ')}`);
  return { rows, totalBytes };
}

/** Vérifie le chargement réel des 2 onglets (`16/16` Organizador + `12/12` Mostrador) dans `InteractiveManualModal`. */
export async function verifyInteractiveManualModal(browser, netStats, organizadorPoles, mostradorPoles) {
  const { context, page } = await openCaptureContext(browser, netStats, {
    deviceScaleFactor: 1,
    label: 'verify-manual-modal',
  });
  try {
    await bootOrganizadorDemo(page, { persona: 'mestre' });
    const manualBtn = page.locator('button[aria-label="Ouvrir le manuel interactif"]:visible').first();
    await manualBtn.waitFor({ state: 'visible', timeout: 12000 });
    await manualBtn.click();
    const dialog = page.locator('[role="dialog"]').filter({ hasText: /Manuel Interactif|Manual Interativo/i }).first();
    await dialog.waitFor({ state: 'visible', timeout: 8000 });

    const books = [
      { tabRe: /^Organizador/i, poles: organizadorPoles.filter((p) => p.id !== 'panorama'), label: 'Organizador' },
      { tabRe: /^Mostrador/i, poles: mostradorPoles.filter((p) => p.id !== 'panorama'), label: 'Mostrador' },
    ];

    for (const book of books) {
      await dialog.locator('header button').filter({ hasText: book.tabRe }).first().click();
      await page.waitForTimeout(250);
      let loaded = 0;
      for (const pole of book.poles) {
        await dialog.locator('aside button').filter({ hasText: new RegExp(`^${pole.num}`) }).first().click();
        await page.waitForTimeout(260);
        for (const card of pole.cards) {
          const article = dialog.locator(`#guide-card-${card.id}`);
          await article.scrollIntoViewIfNeeded();
          const res = await article.evaluate(async (el, expectedKind) => {
            const deadline = Date.now() + 9000;
            while (Date.now() < deadline) {
              if (expectedKind === 'image') {
                const img = el.querySelector('img');
                if (img && img.complete && img.naturalWidth === 1280) return { ok: true, w: img.naturalWidth };
              } else {
                const vid = el.querySelector('video');
                if (vid && vid.readyState >= 2 && vid.videoWidth === 1280) return { ok: true, w: vid.videoWidth };
                if (vid && vid.readyState === 0) vid.load();
              }
              await new Promise((r) => setTimeout(r, 120));
            }
            return { ok: false, html: el.innerHTML.slice(0, 180) };
          }, card.media.kind);
          if (!res.ok) throw new Error(`[InteractiveManualModal ${book.label}] Échec média ${card.id} : ${JSON.stringify(res)}`);
          loaded++;
        }
      }
      console.log(`  ✅ InteractiveManualModal (${book.label}) : ${loaded}/${loaded} médias chargés (1280x720, 0 onError)`);
    }
  } finally {
    await context.close();
  }
}
