/**
 * mostradorStillScenes.mjs
 * Captures fixes HD Mode Clair (`mo-02`, `mo-03`, `mo-05`, `mo-06`, `mo-07`, `mo-08`, `mo-10`, `mo-11`, `mo-12`)
 * sur Mostrador marque blanche (sans papier peint Cordel) et son administration dans Organizador.
 */
import {
  bootMostradorDemo,
  bootOrganizadorDemo,
  clickRibbonTab,
  clickSidebarPole,
  openCaptureContext,
  scrollToSelector,
  snapSceneImage,
} from './captureSessionHelpers.mjs';

const ADMIN_IDS = ['mo-02', 'mo-03'];
const PUBLIC_IDS = ['mo-05', 'mo-06', 'mo-07', 'mo-08', 'mo-11', 'mo-12'];

/** Capture les 9 scènes fixes de Mostrador (`mo-02..mo-12`). */
export async function captureMostradorStillScenes(
  browser,
  ffmpegBin,
  netStats,
  { outDir, tmpDir, onlySet = null, isScout = false, diagnostics = null }
) {
  const wantedAdmin = ADMIN_IDS.filter((id) => !onlySet || onlySet.has(id));
  const wantedPublic = PUBLIC_IDS.filter((id) => !onlySet || onlySet.has(id));
  const wantMo10 = !onlySet || onlySet.has('mo-10');

  if (wantedAdmin.length > 0) {
    const { context, page } = await openCaptureContext(browser, netStats, {
      deviceScaleFactor: isScout ? 1 : 2,
      diagnostics,
      label: 'mos-still-admin',
    });
    try {
      await bootOrganizadorDemo(page, { persona: 'mestre' });
      await clickSidebarPole(page, /Vitrine|Mostrador/i);
      if (wantedAdmin.includes('mo-02')) {
        await clickRibbonTab(page, 'vitrine-general');
        await page.waitForTimeout(600);
        await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'mo-02', isScout });
      }
      if (wantedAdmin.includes('mo-03')) {
        await clickRibbonTab(page, 'vitrine-apparence');
        await page.waitForTimeout(600);
        await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'mo-03', isScout });
      }
    } finally {
      await context.close();
    }
  }

  if (wantedPublic.length > 0) {
    const { context, page } = await openCaptureContext(browser, netStats, {
      deviceScaleFactor: isScout ? 1 : 2,
      diagnostics,
      label: 'mos-still-public',
    });
    try {
      await bootMostradorDemo(page, { routePath: '/mostrador/nachuva' });

      if (wantedPublic.includes('mo-05')) {
        await scrollToSelector(page, '#galerie', 'start');
        await page.waitForTimeout(450);
        const firstThumb = page.locator('#galerie .group\\/card').first();
        if (await firstThumb.isVisible().catch(() => false)) {
          await firstThumb.click({ force: true });
          await page.waitForTimeout(550);
        }
        await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'mo-05', isScout });
        await page.keyboard.press('Escape').catch(() => {});
        const closeBtn = page.locator('button[aria-label*="Fermer"], button').filter({ hasText: /^✕$/ }).first();
        if (await closeBtn.isVisible().catch(() => false)) await closeBtn.click().catch(() => {});
        await page.waitForTimeout(250);
      }

      if (wantedPublic.includes('mo-06')) {
        await scrollToSelector(page, '#programmer', 'center');
        await page.waitForTimeout(400);
        await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'mo-06', isScout });
      }

      if (wantedPublic.includes('mo-07')) {
        await scrollToSelector(page, '#agenda', 'center');
        await page.waitForTimeout(450);
        await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'mo-07', isScout });
      }

      if (wantedPublic.includes('mo-08')) {
        await scrollToSelector(page, '#programmer', 'end');
        await page.waitForTimeout(450);
        await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'mo-08', isScout });
      }

      if (wantedPublic.includes('mo-11')) {
        await scrollToSelector(page, '#recrutement', 'start');
        await page.waitForTimeout(450);
        await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'mo-11', isScout });
      }

      if (wantedPublic.includes('mo-12')) {
        await scrollToSelector(page, 'footer', 'end');
        await page.waitForTimeout(400);
        await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'mo-12', isScout });
      }
    } finally {
      await context.close();
    }
  }

  if (wantMo10) {
    const { context, page } = await openCaptureContext(browser, netStats, {
      deviceScaleFactor: isScout ? 1 : 2,
      diagnostics,
      label: 'mos-still-benevoles',
    });
    try {
      await bootMostradorDemo(page, { routePath: '/benevoles/demo_event_fete_maritime' });
      await page.waitForTimeout(600);
      await page.evaluate(() => window.scrollTo(0, 360));
      await page.waitForTimeout(300);
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'mo-10', isScout });
    } finally {
      await context.close();
    }
  }
}
