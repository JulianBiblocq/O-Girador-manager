/**
 * capture-guide-media.mjs
 * Studio Photo & Boucles 100 % Hors-Ligne Mode Clair (`-light`) pour le double Manuel Interactif
 * Organizador (`or-01`..`or-16` : 4 .webm + 12 .webp) & Mostrador (`mo-01`..`mo-12` : 3 .webm + 9 .webp).
 *
 * Drapeaux CLI :
 *   (défaut)             Passe 2 HD définitive dans `public/guide/` (28 médias) + audit + vérif modale
 *   --scout              Passe 1 de repérage visuel dans `.tmp-guide-scout/` (28 PNG + _diagnostics.json)
 *   --verify-only        Audite les 28 fichiers `public/guide/` et leur lecture dans `InteractiveManualModal`
 *   --skip-modal-verify  Ignore le parcours Playwright final de `InteractiveManualModal`
 *   --only=id1,id2       Filtre les fiches (`or-04,mo-08`, etc.)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ORGANIZADOR_ALL_GUIDE_CARDS,
  ORGANIZADOR_GUIDE_POLES,
} from '../src/data/guide/organizador/index.js';
import {
  MOSTRADOR_ALL_GUIDE_CARDS,
  MOSTRADOR_GUIDE_POLES,
} from '../src/data/guide/mostrador/index.js';
import { resolveFfmpegBinary } from './guide-capture/ffmpegEncoder.mjs';
import {
  assertZeroExternalRequests,
  createFirewallStats,
  ensureLocalViteServer,
  resolvePlaywrightChromium,
} from './guide-capture/captureFirewallAndServer.mjs';
import { captureOrganizadorCoreStillScenes } from './guide-capture/organizadorStillScenesCore.mjs';
import { captureOrganizadorBureauAndBridgeScenes } from './guide-capture/organizadorStillScenesBureauBridges.mjs';
import { captureOrganizadorVideoScenes } from './guide-capture/organizadorVideoScenes.mjs';
import { captureMostradorStillScenes } from './guide-capture/mostradorStillScenes.mjs';
import { captureMostradorVideoScenes } from './guide-capture/mostradorVideoScenes.mjs';
import {
  auditPublicGuideMedia,
  verifyInteractiveManualModal,
} from './guide-capture/verifyGuideMediaAndModal.mjs';

const REPO_ROOT = process.cwd();
const OUT_DIR = path.join(REPO_ROOT, 'public', 'guide');
const SCOUT_DIR = path.join(REPO_ROOT, '.tmp-guide-scout');

function parseCliArgs(argv) {
  const isScout = argv.includes('--scout');
  const isVerifyOnly = argv.includes('--verify-only');
  const skipModalVerify = argv.includes('--skip-modal-verify');
  const onlyArg = argv.find((a) => a.startsWith('--only='));
  const onlySet = onlyArg
    ? new Set(onlyArg.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean))
    : null;
  return { isScout, isVerifyOnly, skipModalVerify, onlySet };
}

function logFirewallAndDiagnostics(netStats, diagnostics) {
  assertZeroExternalRequests(netStats);
  console.log('\n=== BILAN PARE-FEU HORS-LIGNE (PORT 5175) ===');
  console.log(
    `allowedLocal=${netStats.allowedLocal} | blockedExternal=${netStats.blockedExternal} | ` +
      `passedExternal=${netStats.passedExternal}`
  );
  if (netStats.blockedHosts.size > 0) {
    console.log(`Hôtes externes bloqués : ${Array.from(netStats.blockedHosts).join(', ')}`);
  }
  const errCount = diagnostics.reduce(
    (sum, d) => sum + d.events.consoleErrors.length + d.events.pageErrors.length + d.events.httpErrors.length,
    0
  );
  console.log(`Erreurs console/page/HTTP >= 400 : ${errCount}`);
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const allCards = [...ORGANIZADOR_ALL_GUIDE_CARDS, ...MOSTRADOR_ALL_GUIDE_CARDS];
  const ffmpeg = resolveFfmpegBinary();
  console.log(
    `[STUDIO] Manifestes chargés : ${ORGANIZADOR_ALL_GUIDE_CARDS.length} Organizador + ` +
      `${MOSTRADOR_ALL_GUIDE_CARDS.length} Mostrador = ${allCards.length} fiches (Mode Clair)`
  );
  console.log(`[STUDIO] FFmpeg prêt : ${ffmpeg.binary} (VP9=${ffmpeg.hasVp9}, WebP=${ffmpeg.hasWebp})`);

  const chromium = await resolvePlaywrightChromium(REPO_ROOT);
  const netStats = createFirewallStats();
  const diagnostics = [];
  const server = await ensureLocalViteServer(REPO_ROOT);
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required'],
  });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'og-organizador-hd-'));

  try {
    if (args.isScout) {
      fs.mkdirSync(SCOUT_DIR, { recursive: true });
      console.log('\n=== PASSE 1 SCOUT (MODE CLAIR — 28 SCÈNES) ===');
      const opts = { outDir: SCOUT_DIR, tmpDir, onlySet: args.onlySet, isScout: true, diagnostics };
      await captureOrganizadorCoreStillScenes(browser, ffmpeg.binary, netStats, opts);
      await captureOrganizadorBureauAndBridgeScenes(browser, ffmpeg.binary, netStats, opts);
      await captureOrganizadorVideoScenes(browser, ffmpeg.binary, netStats, opts);
      await captureMostradorStillScenes(browser, ffmpeg.binary, netStats, opts);
      await captureMostradorVideoScenes(browser, ffmpeg.binary, netStats, opts);
      fs.writeFileSync(
        path.join(SCOUT_DIR, '_diagnostics.json'),
        JSON.stringify({ blockedHosts: Array.from(netStats.blockedHosts), blockedUrls: netStats.blockedUrls, diagnostics }, null, 2),
        'utf8'
      );
    } else {
      fs.mkdirSync(OUT_DIR, { recursive: true });
      if (!args.isVerifyOnly) {
        console.log('\n=== PASSE 2 HD (MODE CLAIR — 28 MÉDIAS) ===');
        const opts = { outDir: OUT_DIR, tmpDir, onlySet: args.onlySet, isScout: false, diagnostics };
        await captureOrganizadorCoreStillScenes(browser, ffmpeg.binary, netStats, opts);
        await captureOrganizadorBureauAndBridgeScenes(browser, ffmpeg.binary, netStats, opts);
        await captureOrganizadorVideoScenes(browser, ffmpeg.binary, netStats, opts);
        await captureMostradorStillScenes(browser, ffmpeg.binary, netStats, opts);
        await captureMostradorVideoScenes(browser, ffmpeg.binary, netStats, opts);
      }
      auditPublicGuideMedia(ffmpeg.binary, OUT_DIR, allCards, args.onlySet);
      if (!args.skipModalVerify && !args.onlySet) {
        console.log('\n=== VÉRIFICATION RÉELLE InteractiveManualModal ===');
        await verifyInteractiveManualModal(browser, netStats, ORGANIZADOR_GUIDE_POLES, MOSTRADOR_GUIDE_POLES);
      }
    }
  } finally {
    await browser.close();
    server.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    if (!args.isScout && fs.existsSync(SCOUT_DIR)) {
      fs.rmSync(SCOUT_DIR, { recursive: true, force: true });
    }
  }

  logFirewallAndDiagnostics(netStats, diagnostics);
}

main().catch((err) => {
  console.error('❌ [STUDIO] Erreur :', err);
  process.exit(1);
});
