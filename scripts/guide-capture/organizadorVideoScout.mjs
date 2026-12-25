/**
 * organizadorVideoScout.mjs
 * Captures fixes de repérage (Passe 1 `--scout`) pour les 4 scènes vidéo d'Organizador
 * (`or-01`, `or-04`, `or-10`, `or-13`).
 */
import {
  bootOrganizadorDemo,
  clickRibbonTab,
  clickSidebarPole,
  openCaptureContext,
  snapSceneImage,
} from './captureSessionHelpers.mjs';

/** Ouvre l'éditeur musical Toada (onglet Structure Musicale) et localise le bouton Légende. */
export async function openToadaEditorAndLegend(page) {
  await clickSidebarPole(page, /Pédagogie|Pedagogia/i);
  await clickRibbonTab(page, 'varal-manager');
  await page.waitForTimeout(650);
  const editBtn = page.locator('button[title*="Modifier"], button').filter({ hasText: /Modifier|Éditer|✏️/i }).first();
  if (await editBtn.isVisible().catch(() => false)) {
    await editBtn.click();
    await page.waitForTimeout(750);
  }
  const structTab = page.locator('button').filter({ hasText: /STRUCTURE MUSICALE/i }).first();
  if (await structTab.isVisible().catch(() => false)) {
    await structTab.click();
    await page.waitForTimeout(650);
  }
  const tempsBtn = page.locator('button').filter({ hasText: /Poser les Temps|Marcar os Tempos/i }).first();
  if (await tempsBtn.count() > 0) {
    await tempsBtn.scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(250);
    await tempsBtn.click().catch(() => {});
    await page.waitForTimeout(450);
  }
  const legendBtn = page.locator('button').filter({ hasText: /^.*Légende$|^.*Legenda$/i }).first();
  if (await legendBtn.count() > 0) {
    await legendBtn.scrollIntoViewIfNeeded().catch(() => {});
  }
  return legendBtn;
}

/** Exécute les PNG de repérage `--scout` pour `or-01`, `or-04`, `or-10` et `or-13`. */
export async function captureOrganizadorVideoScouts(
  browser,
  ffmpegBin,
  netStats,
  { wanted, outDir, tmpDir, diagnostics = null }
) {
  const { context, page } = await openCaptureContext(browser, netStats, {
    deviceScaleFactor: 1,
    diagnostics,
    label: 'org-video-scout',
  });
  try {
    await bootOrganizadorDemo(page, { persona: 'mestre' });
    if (wanted.includes('or-01')) {
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-01', isScout: true });
    }
    if (wanted.includes('or-04')) {
      const legendBtn = await openToadaEditorAndLegend(page);
      if (await legendBtn.isVisible().catch(() => false)) {
        await legendBtn.click();
        await page.waitForTimeout(450);
      }
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-04', isScout: true });
      const closeBtns = page.locator('button[aria-label*="Fermer"], button').filter({ hasText: /^✕$|^Fermer$/i });
      for (let i = 0; i < 2; i++) {
        if (await closeBtns.first().isVisible().catch(() => false)) {
          await closeBtns.first().click().catch(() => {});
          await page.waitForTimeout(200);
        }
      }
      await page.keyboard.press('Escape').catch(() => {});
      await bootOrganizadorDemo(page, { persona: 'mestre' });
    }
    if (wanted.includes('or-10')) {
      await clickSidebarPole(page, /Diffusion|Difusão/i);
      await clickRibbonTab(page, 'gigs-pipeline');
      await page.waitForTimeout(650);
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-10', isScout: true });
    }
    if (wanted.includes('or-13')) {
      await clickSidebarPole(page, /Vitrine|Mostrador/i);
      await clickRibbonTab(page, 'vitrine-organisateur');
      await page.waitForTimeout(650);
      await snapSceneImage(page, { ffmpegBin, outDir, tmpDir, cardId: 'or-13', isScout: true });
    }
  } finally {
    await context.close();
  }
}
