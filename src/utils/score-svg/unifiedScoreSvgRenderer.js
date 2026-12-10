/**
 * Point d'entrée pur du graveur SVG A4 Portrait unifié
 * (Chant + Percussions, Percussions seules ou Chant seul).
 * Module pur (0 dépendance React/DOM).
 */
import { buildUnifiedScoreIR } from '../score-engine/unifiedScoreModelBuilder.js';
import { buildScoreBulaModel } from '../percussion-score/percussionBulaBuilder.js';
import { wrapA4PortraitScoreDocument } from '../vocal-score/twoStaffSvgPrimitives.js';
import {
  PAGE_W,
  PAGE_H,
  computeSystemVerticalLayout,
  groupMeasuresIntoSystems,
  paginateSystemsA4,
} from './unifiedSystemLayoutHelper.js';
import { measureBulaBoxHeight } from './scoreBulaSvgRenderer.js';
import {
  renderUnifiedPageHeaderSvg,
  renderUnifiedSystemSvg,
} from './unifiedSystemSvgBuilder.js';

/**
 * Génère les pages SVG A4 Portrait (`viewBox="0 0 794 1123"`) et le HTML imprimable d'un `ScoreDocumentIR`.
 */
export function renderUnifiedScoreSvgPages(scoreIR, options = {}) {
  const lang = options.lang === 'pt' || options.lang === 'br' ? 'pt' : (scoreIR.bula?.lang || 'fr');
  const showBula = options.showBula !== undefined ? Boolean(options.showBula) : Boolean(scoreIR.hasPercussion);
  const bula = showBula ? (scoreIR.bula?.lang === lang ? scoreIR.bula : buildScoreBulaModel(scoreIR, { lang })) : null;
  const bulaH = showBula ? measureBulaBoxHeight(bula) : 0;

  const vLayout = computeSystemVerticalLayout(scoreIR.parts || []);
  const systems = groupMeasuresIntoSystems(scoreIR, options);
  const page1StartY = bulaH > 0 ? 76 + bulaH + 18 : 92;
  const pages = paginateSystemsA4(systems, vLayout.systemHeight, {
    page1StartY,
    otherPageStartY: 54,
    pageBottomY: PAGE_H - 28,
  });

  const equipEmittedSet = new Set();
  const wedgeStates = new Map();
  let seenFirstSys = false;

  const svgPages = pages.map((page, pIdx) => {
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE_W} ${PAGE_H}" width="100%" style="background:#fff;color:#000;display:block;">`;
    svg += renderUnifiedPageHeaderSvg(scoreIR, pIdx, pages.length, bula, showBula);

    for (const item of page.systems) {
      svg += renderUnifiedSystemSvg({
        sysGlobalIndices: item.sys,
        originY: item.originY,
        scoreIR,
        vLayout,
        isVeryFirstSys: !seenFirstSys,
        totalMeasures: (scoreIR.measureMetas || []).length,
        lang,
        equipEmittedSet,
        wedgeStates,
      });
      seenFirstSys = true;
    }
    return `${svg}</svg>`;
  });

  const innerHtml = svgPages.map((s) => `<div class="vocal-score-portrait-page">${s}</div>`).join('\n');
  const fullHtml = wrapA4PortraitScoreDocument(innerHtml, `${scoreIR.title || 'Partition'} — O Girador`);
  return { scoreIR, svgPages, fullHtml, systems, pages };
}

/**
 * Construit le `ScoreDocumentIR` (si nécessaire) et retourne le HTML A4 Portrait prêt pour `<iframe>` / impression.
 */
export function renderUnifiedScoreHtmlDocument(inputOrIR = {}, options = {}) {
  const isAlreadyIR = Boolean(inputOrIR && Array.isArray(inputOrIR.parts) && Array.isArray(inputOrIR.measureMetas));
  const scoreIR = isAlreadyIR
    ? inputOrIR
    : buildUnifiedScoreIR({ ...inputOrIR, options: { ...(inputOrIR.options || {}), ...options } });
  const res = renderUnifiedScoreSvgPages(scoreIR, options);
  return { ...res, html: res.fullHtml };
}
