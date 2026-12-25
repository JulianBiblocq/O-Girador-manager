/**
 * mostradorVideoScenes.mjs
 * Boucles vidéo muettes `.webm` VP9 1280x720 @ 30 fps (ou PNG clé en `--scout`) :
 * - `mo-01` : Parcours vitrine Mostrador (Hero -> Présentation -> Agenda -> Espace Pro)
 * - `mo-04` : Présentation culturelle, histoire & ouverture galerie
 * - `mo-09` : Recrutement -> Espace Pro -> ouverture de `PublicBookingModal`
 */
import { clickLocatorCenter, smoothMoveCursor } from './captureCursorOverlay.mjs';
import {
  bootMostradorDemo,
  openCaptureContext,
  recordHdLoop,
  scrollToSelector,
  snapSceneImage,
} from './captureSessionHelpers.mjs';

const VIDEO_IDS = ['mo-01', 'mo-04', 'mo-09'];

/** Capture ou tourne les 3 scènes vidéo de Mostrador (`mo-01`, `mo-04`, `mo-09`). */
export async function captureMostradorVideoScenes(
  browser,
  ffmpegBin,
  netStats,
  { outDir, tmpDir, onlySet = null, isScout = false, diagnostics = null }
) {
  const wanted = VIDEO_IDS.filter((id) => !onlySet || onlySet.has(id));
  if (wanted.length === 0) return;

  if (isScout) {
    const { context, page } = await openCaptureContext(browser, netStats, {
      deviceScaleFactor: 1,
      diagnostics,
      label: 'mos-video-scout',
    });
    try {
      await bootMostradorDemo(page, { routePath: '/mostrador/nachuva' });
      if (wanted.includes('mo-01')) {
        await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'mo-01', isScout: true });
      }
      if (wanted.includes('mo-04')) {
        await scrollToSelector(page, '#presentation', 'start');
        await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'mo-04', isScout: true });
      }
      if (wanted.includes('mo-09')) {
        await scrollToSelector(page, '#programmer', 'center');
        const quoteBtn = page.locator('#programmer button').filter({ hasText: /devis|Booking|Contacter/i }).first();
        if (await quoteBtn.isVisible().catch(() => false)) {
          await quoteBtn.click();
          await page.waitForTimeout(450);
        }
        await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'mo-09', isScout: true });
      }
    } finally {
      await context.close();
    }
    return;
  }

  if (wanted.includes('mo-01')) {
    await recordHdLoop(browser, ffmpegBin, netStats, {
      outDir, tmpDir, cardId: 'mo-01', diagnostics, durationMs: 6400,
      setupFn: async (page, cursor) => {
        await bootMostradorDemo(page, { routePath: '/mostrador/nachuva' });
        await smoothMoveCursor(page, cursor, 640, 260, 120);
      },
      actionFn: async (page, cursor) => {
        await page.waitForTimeout(800);
        await scrollToSelector(page, '#presentation', 'start');
        await smoothMoveCursor(page, cursor, 480, 320, 700);
        await page.waitForTimeout(1000);
        await scrollToSelector(page, '#agenda', 'start');
        await smoothMoveCursor(page, cursor, 720, 340, 700);
        await page.waitForTimeout(1000);
        await scrollToSelector(page, '#programmer', 'start');
        await smoothMoveCursor(page, cursor, 600, 380, 700);
        await page.waitForTimeout(900);
      },
    });
  }

  if (wanted.includes('mo-04')) {
    await recordHdLoop(browser, ffmpegBin, netStats, {
      outDir, tmpDir, cardId: 'mo-04', diagnostics, durationMs: 6200,
      setupFn: async (page, cursor) => {
        await bootMostradorDemo(page, { routePath: '/mostrador/nachuva' });
        await scrollToSelector(page, '#presentation', 'start');
        await smoothMoveCursor(page, cursor, 420, 260, 120);
      },
      actionFn: async (page, cursor) => {
        await page.waitForTimeout(900);
        await smoothMoveCursor(page, cursor, 840, 380, 900);
        await page.waitForTimeout(900);
        await scrollToSelector(page, '#galerie', 'start');
        await smoothMoveCursor(page, cursor, 520, 360, 850);
        await page.waitForTimeout(1700);
      },
    });
  }

  if (wanted.includes('mo-09')) {
    await recordHdLoop(browser, ffmpegBin, netStats, {
      outDir, tmpDir, cardId: 'mo-09', diagnostics, durationMs: 6400,
      setupFn: async (page, cursor) => {
        await bootMostradorDemo(page, { routePath: '/mostrador/nachuva' });
        await scrollToSelector(page, '#recrutement', 'start');
        await smoothMoveCursor(page, cursor, 520, 260, 120);
      },
      actionFn: async (page, cursor) => {
        await page.waitForTimeout(850);
        await scrollToSelector(page, '#programmer', 'center');
        await page.waitForTimeout(450);
        const quoteBtn = page.locator('#programmer button').filter({ hasText: /devis|Booking|Contacter/i }).first();
        if (await quoteBtn.isVisible().catch(() => false)) {
          await clickLocatorCenter(page, cursor, quoteBtn, 600);
          await page.waitForTimeout(1800);
          await smoothMoveCursor(page, cursor, 640, 360, 650);
        }
        await page.waitForTimeout(1200);
      },
    });
  }
}
