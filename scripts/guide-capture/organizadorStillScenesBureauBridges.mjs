/**
 * organizadorStillScenesBureauBridges.mjs
 * Captures fixes HD Mode Clair (`or-09`, `or-11`, `or-12`, `or-14`, `or-15`, `or-16`)
 * couvrant Costumerie, Trésorerie, Gouvernance, et ponts Afinador / Sequenciador / Dançador / SSO.
 */
import {
  bootOrganizadorDemo,
  clickRibbonTab,
  clickSidebarPole,
  openCaptureContext,
  snapSceneImage,
} from './captureSessionHelpers.mjs';

const SCENE_IDS = ['or-09', 'or-11', 'or-12', 'or-14', 'or-15', 'or-16'];

/** Capture les 6 scènes fixes Bureau & Ponts d'Organizador (`or-09..or-16`). */
export async function captureOrganizadorBureauAndBridgeScenes(
  browser,
  ffmpegBin,
  netStats,
  { outDir, tmpDir, onlySet = null, isScout = false, diagnostics = null }
) {
  const wanted = SCENE_IDS.filter((id) => !onlySet || onlySet.has(id));
  if (wanted.length === 0) return;

  const { context, page } = await openCaptureContext(browser, netStats, {
    deviceScaleFactor: isScout ? 1 : 2,
    diagnostics,
    label: 'org-still-bureau-bridges',
  });

  try {
    await bootOrganizadorDemo(page, { persona: 'mestre' });

    if (wanted.includes('or-09')) {
      await clickSidebarPole(page, /Costumerie|Figurino/i);
      await clickRibbonTab(page, 'wardrobe-sizes');
      await page.waitForTimeout(750);
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-09', isScout });
    }

    if (wanted.includes('or-11')) {
      await clickSidebarPole(page, /Trésorerie|Tesouraria/i);
      await clickRibbonTab(page, 'dashboard-finance');
      await page.waitForTimeout(750);
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-11', isScout });
    }

    if (wanted.includes('or-12')) {
      await clickSidebarPole(page, /Gouvernance|Governança/i);
      await clickRibbonTab(page, 'ca-reunions');
      await page.waitForTimeout(750);
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-12', isScout });
    }

    if (wanted.includes('or-14')) {
      await clickSidebarPole(page, /Logistique|Logística/i);
      await clickRibbonTab(page, 'inventory');
      await page.waitForTimeout(650);
      const cardsBtn = page.locator('button').filter({ hasText: /^.*Cartes$/i }).first();
      if (await cardsBtn.isVisible().catch(() => false)) {
        await cardsBtn.click();
        await page.waitForTimeout(550);
      }
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-14', isScout });
    }

    if (wanted.includes('or-15')) {
      await clickSidebarPole(page, /Espace/i);
      await clickRibbonTab(page, 'repertoire');
      await page.waitForTimeout(650);
      const supportsBtn = page.locator('button, summary').filter({ hasText: /SUPPORTS/i }).first();
      if (await supportsBtn.isVisible().catch(() => false)) {
        await supportsBtn.click();
        await page.waitForTimeout(350);
      }
      const trainBtn = page.locator('button, summary').filter({ hasText: /S'ENTRAÎNER|ENTRAÎNER/i }).first();
      if (await trainBtn.isVisible().catch(() => false)) {
        await trainBtn.click();
        await page.waitForTimeout(450);
      }
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-15', isScout });
    }

    if (wanted.includes('or-16')) {
      await clickSidebarPole(page, /Accueil|Início/i);
      await page.waitForTimeout(500);
      const launcherBtn = page.locator('button[aria-label="Applications de l\'écosystème"]:visible').first();
      await launcherBtn.waitFor({ state: 'visible', timeout: 8000 });
      await launcherBtn.click();
      await page.waitForTimeout(450);
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-16', isScout });
    }
  } finally {
    await context.close();
  }
}
