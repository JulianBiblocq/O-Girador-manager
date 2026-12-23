// Lanceur SSO et constructeur de Deep Links vers Dançador (<= 75 L utiles)
import { launchCrossApp } from './crossAppAuth.js';
import { getEcosystemUrl } from '../constants/ecosystemUrls.js';
export { canEditDancadorFromOrganizador } from './dancadorAccessHelper.js';

function cleanStr(val) {
  return val ? String(val).trim() : '';
}

function appendParams(searchParams, entries) {
  for (const [key, value] of entries) {
    if (value) searchParams.set(key, value);
  }
}

/**
 * Construit l'URL Deep Link vers Dançador (pas isolé /player/step/:stepId ou chorégraphie/Table).
 */
export function buildDancadorUrl({
  choreoId,
  stepId,
  groupId,
  pieceId,
  presetId,
  audioMasterId,
  mode,
} = {}) {
  const cleanStepId = cleanStr(stepId);
  const cleanChoreoId = cleanStr(choreoId);
  const cleanGroupId = cleanStr(groupId).toLowerCase();
  const cleanPieceId = cleanStr(pieceId);
  const cleanPresetId = cleanStr(presetId);
  const cleanAudioMasterId = cleanStr(audioMasterId);
  const cleanMode = cleanStr(mode);
  const params = new URLSearchParams();

  if (cleanStepId) {
    appendParams(params, [
      ['groupId', cleanGroupId],
      ['choreoId', cleanChoreoId],
      ['pieceId', cleanPieceId],
      ['presetId', cleanPresetId],
      ['audioMasterId', cleanAudioMasterId],
      ['mode', cleanMode],
    ]);
    const qs = params.toString();
    return getEcosystemUrl('dancador', `/player/step/${encodeURIComponent(cleanStepId)}${qs ? `?${qs}` : ''}`);
  }

  appendParams(params, [
    ['choreoId', cleanChoreoId],
    ['groupId', cleanGroupId],
    ['pieceId', cleanPieceId],
    ['presetId', cleanPresetId],
    ['audioMasterId', cleanAudioMasterId],
    ['mode', cleanMode],
  ]);
  const qs = params.toString();
  return getEcosystemUrl('dancador', qs ? `?${qs}` : '');
}

/**
 * Ouvre Dançador via la passerelle SSO transversale.
 */
export async function launchDancador(params = {}, options = {}) {
  const targetUrl = buildDancadorUrl(params);
  if (typeof window !== 'undefined' && !options.dryRun) {
    await launchCrossApp(targetUrl, {
      appLabel: options.appLabel || 'Dançador',
      forceSameTab: Boolean(options.forceSameTab),
      ...options,
    });
  }
  return targetUrl;
}
