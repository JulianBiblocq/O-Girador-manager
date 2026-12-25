/**
 * organizadorStillScenesCore.mjs
 * Captures fixes HD Mode Clair (`or-02`, `or-03`, `or-05`, `or-06`, `or-07`, `or-08`)
 * couvrant Agenda, Covoiturage / Porte-Voix, Répertoire Bula, Pédagogie, Lutherie et Logistique.
 */
import {
  bootOrganizadorDemo,
  clickRibbonTab,
  clickSidebarPole,
  openCaptureContext,
  snapSceneImage,
} from './captureSessionHelpers.mjs';

const SCENE_IDS = ['or-02', 'or-03', 'or-05', 'or-06', 'or-07', 'or-08'];

/** Capture les 6 scènes fixes cœur d'Organizador (`or-02..or-08`). */
export async function captureOrganizadorCoreStillScenes(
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
    label: 'org-still-core',
  });

  try {
    await bootOrganizadorDemo(page, { persona: 'mestre' });

    if (wanted.includes('or-02')) {
      await clickSidebarPole(page, /Espace/i);
      await clickRibbonTab(page, 'agenda');
      await page.waitForTimeout(700);
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-02', isScout });
    }

    if (wanted.includes('or-03')) {
      await clickSidebarPole(page, /Espace/i);
      await clickRibbonTab(page, 'agenda');
      await page.waitForTimeout(500);
      const feteCard = page.locator('button, div[role="button"], h3, h4').filter({ hasText: /Fête Maritime de la Ria/i }).first();
      if (await feteCard.isVisible().catch(() => false)) {
        await feteCard.click();
        await page.waitForTimeout(750);
        const carpoolTab = page.locator('button').filter({ hasText: /CONVOI & PRÉSENCES|Covoiturage/i }).first();
        if (await carpoolTab.isVisible().catch(() => false)) {
          await carpoolTab.click();
          await page.waitForTimeout(550);
        }
      }
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-03', isScout });
      await page.keyboard.press('Escape').catch(() => {});
      await bootOrganizadorDemo(page, { persona: 'mestre' });
    }

    if (wanted.includes('or-05')) {
      await clickSidebarPole(page, /Mestria/i);
      await clickRibbonTab(page, 'mestre-repertoire');
      await page.waitForTimeout(700);
      const luandaBtn = page.locator('button').filter({ hasText: /BAQUE DE LUANDA/i }).first();
      if (await luandaBtn.isVisible().catch(() => false)) {
        await luandaBtn.click();
        await page.waitForTimeout(600);
      }
      const partitionBtn = page.locator('button, a').filter({ hasText: /Voir la partition|Bula|Partition|Partitura/i }).first();
      if (await partitionBtn.isVisible().catch(() => false)) {
        await partitionBtn.click();
        await page.waitForTimeout(750);
      }
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-05', isScout });
      await page.keyboard.press('Escape').catch(() => {});
      await bootOrganizadorDemo(page, { persona: 'mestre' });
    }

    if (wanted.includes('or-06')) {
      await clickSidebarPole(page, /Pédagogie|Pedagogia/i);
      await clickRibbonTab(page, 'mestre-pedagogy-dashboard');
      await page.waitForTimeout(750);
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-06', isScout });
    }

    if (wanted.includes('or-07')) {
      await clickSidebarPole(page, /Lutherie|Luthieria/i);
      await clickRibbonTab(page, 'inventory-projects');
      await page.waitForTimeout(750);
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-07', isScout });
    }

    if (wanted.includes('or-08')) {
      await clickSidebarPole(page, /Logistique|Logística/i);
      await clickRibbonTab(page, 'logistics-kits');
      await page.waitForTimeout(750);
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-08', isScout });
    }
  } finally {
    await context.close();
  }
}
