/**
 * organizadorVideoScenes.mjs
 * Boucles vidéo muettes `.webm` VP9 1280x720 @ 30 fps (délègue `--scout` à `organizadorVideoScout.mjs`) :
 * - `or-01` : Accueil Organizador, Mégaphone & recherche rapide Ctrl+K
 * - `or-04` : Répertoire / Éditeur Toada & légende Grammaire Vocale v2
 * - `or-10` : Pipeline concerts (`gigs_pipeline`)
 * - `or-13` : Pôle Mostrador dans Organizador (SEO + 4 dossiers pro)
 */
import { clickLocatorCenter, smoothMoveCursor } from './captureCursorOverlay.mjs';
import {
  bootOrganizadorDemo,
  clickRibbonTab,
  clickSidebarPole,
  recordHdLoop,
} from './captureSessionHelpers.mjs';
import {
  captureOrganizadorVideoScouts,
  openToadaEditorAndLegend,
} from './organizadorVideoScout.mjs';

const VIDEO_IDS = ['or-01', 'or-04', 'or-10', 'or-13'];

/** Capture ou tourne les 4 scènes vidéo d'Organizador (`or-01`, `or-04`, `or-10`, `or-13`). */
export async function captureOrganizadorVideoScenes(
  browser,
  ffmpegBin,
  netStats,
  { outDir, tmpDir, onlySet = null, isScout = false, diagnostics = null }
) {
  const wanted = VIDEO_IDS.filter((id) => !onlySet || onlySet.has(id));
  if (wanted.length === 0) return;

  if (isScout) {
    await captureOrganizadorVideoScouts(browser, ffmpegBin, netStats, { wanted, outDir, tmpDir, diagnostics });
    return;
  }

  if (wanted.includes('or-01')) {
    await recordHdLoop(browser, ffmpegBin, netStats, {
      outDir, tmpDir, cardId: 'or-01', diagnostics, durationMs: 6300,
      setupFn: async (page, cursor) => {
        await bootOrganizadorDemo(page, { persona: 'mestre' });
        await smoothMoveCursor(page, cursor, 640, 220, 120);
      },
      actionFn: async (page, cursor) => {
        await page.waitForTimeout(600);
        const searchBtn = page.locator('button[aria-label="Palette de commande"], button[aria-label*="Rechercher"]').first();
        await clickLocatorCenter(page, cursor, searchBtn, 600);
        await page.waitForTimeout(650);
        await page.keyboard.type('Agenda', { delay: 95 });
        await page.waitForTimeout(1600);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(1200);
      },
    });
  }

  if (wanted.includes('or-04')) {
    await recordHdLoop(browser, ffmpegBin, netStats, {
      outDir, tmpDir, cardId: 'or-04', diagnostics, durationMs: 6400,
      setupFn: async (page, cursor) => {
        await bootOrganizadorDemo(page, { persona: 'mestre' });
        await openToadaEditorAndLegend(page);
        await smoothMoveCursor(page, cursor, 540, 260, 120);
      },
      actionFn: async (page, cursor) => {
        await page.waitForTimeout(700);
        const legendBtn = page.locator('button').filter({ hasText: /^.*Légende$|^.*Legenda$/i }).first();
        if (await legendBtn.isVisible().catch(() => false)) {
          await clickLocatorCenter(page, cursor, legendBtn, 650);
          await page.waitForTimeout(2600);
          await smoothMoveCursor(page, cursor, 760, 420, 650);
        } else {
          await smoothMoveCursor(page, cursor, 680, 420, 1200);
        }
        await page.waitForTimeout(1400);
      },
    });
  }

  if (wanted.includes('or-10')) {
    await recordHdLoop(browser, ffmpegBin, netStats, {
      outDir, tmpDir, cardId: 'or-10', diagnostics, durationMs: 6300,
      setupFn: async (page, cursor) => {
        await bootOrganizadorDemo(page, { persona: 'mestre' });
        await clickSidebarPole(page, /Diffusion|Difusão/i);
        await clickRibbonTab(page, 'gigs-pipeline');
        await smoothMoveCursor(page, cursor, 320, 280, 120);
      },
      actionFn: async (page, cursor) => {
        await page.waitForTimeout(600);
        await smoothMoveCursor(page, cursor, 560, 340, 900);
        await page.waitForTimeout(900);
        await smoothMoveCursor(page, cursor, 880, 340, 900);
        const contactsTab = page.locator('[data-tab-id="diffusion-contacts"]').first();
        if (await contactsTab.isVisible().catch(() => false)) {
          await clickLocatorCenter(page, cursor, contactsTab, 550);
          await page.waitForTimeout(1300);
        }
      },
    });
  }

  if (wanted.includes('or-13')) {
    await recordHdLoop(browser, ffmpegBin, netStats, {
      outDir, tmpDir, cardId: 'or-13', diagnostics, durationMs: 6300,
      setupFn: async (page, cursor) => {
        await bootOrganizadorDemo(page, { persona: 'mestre' });
        await clickSidebarPole(page, /Vitrine|Mostrador/i);
        await clickRibbonTab(page, 'vitrine-general');
        await smoothMoveCursor(page, cursor, 420, 240, 120);
      },
      actionFn: async (page, cursor) => {
        await page.waitForTimeout(750);
        await clickLocatorCenter(page, cursor, page.locator('[data-tab-id="vitrine-organisateur"]'), 650);
        await page.waitForTimeout(1700);
        await smoothMoveCursor(page, cursor, 680, 420, 800);
        await page.waitForTimeout(1500);
      },
    });
  }
}
