// Utilitaires de calcul pour le Cockpit Pédagogique (Suivi & Analyse de la Troupe)
// Fichier conforme à la règle anti-monolithe (< 160 lignes)

import { normalizeString } from './repertoireMatcher';
export { computeTroupeChallengeMetrics } from './troupeChallengeMetrics';

/**
 * Familles d'instruments de percussion du Maracatu
 */
export const PERCUSSION_FAMILIES = [
  { id: 'alfaias', labelKey: 'pedagogy.engine.alfaias', icon: '🥁', keywords: ['alfaia', 'marcador', 'mele', 'tambor', 'surdo'] },
  { id: 'caixas', labelKey: 'pedagogy.engine.caixas', icon: '🥁', keywords: ['caixa', 'tarol', 'caixas'] },
  { id: 'metaux', labelKey: 'pedagogy.engine.metauxGongue', icon: '🔔', keywords: ['gongue', 'gonguê', 'mineiro', 'ferro', 'metal', 'métaux'] },
  { id: 'agbes', labelKey: 'pedagogy.engine.agbes', icon: '🪇', keywords: ['agbe', 'agbê', 'abe', 'abê', 'xequere', 'xequerê', 'shekere'] }
];

/**
 * Détermine les utilisateurs appartenant à une famille de percussion
 */
export function getUsersForFamily(familyId, usersList = []) {
  const family = PERCUSSION_FAMILIES.find((f) => f.id === familyId);
  if (!family || !Array.isArray(usersList)) return [];

  const matched = usersList.filter((u) => {
    const inst = (u.instrument || u.instrumentPrincipal || u.pupitre || '').toLowerCase();
    const sec = (u.instrumentSecondaire || '').toLowerCase();
    const wishes = Array.isArray(u.voeuxInstruments) ? u.voeuxInstruments.map((w) => String(w).toLowerCase()) : [];

    return family.keywords.some(
      (kw) => inst.includes(kw) || sec.includes(kw) || wishes.some((w) => w.includes(kw))
    );
  });

  // Si aucun membre n'est formellement assigné à ce pupitre, repli sur l'ensemble des percussionnistes actifs
  if (matched.length === 0 && usersList.length > 0) {
    return usersList;
  }
  return matched;
}

/**
 * Calcule le niveau de confort (%) d'une famille d'instruments pour un morceau
 */
export function computeFamilyComfort(piece, familyUsers = [], evaluationsMap = {}, userAisanceMap = {}, resolvedTrainings = []) {
  if (!piece || !Array.isArray(familyUsers) || familyUsers.length === 0) {
    return null;
  }

  const pieceKeys = [
    piece.id,
    piece.sequenceurId,
    piece.presetId,
    normalizeString(piece.titre)
  ].filter(Boolean);

  // Recherche des entraînements associés à ce morceau
  const pieceTrainings = (resolvedTrainings || []).filter(
    (t) =>
      (piece.id && t.matchedPiece?.id === piece.id) ||
      (piece.sequenceurId && t.presetId === piece.sequenceurId) ||
      (t.title && normalizeString(t.title) === normalizeString(piece.titre))
  );

  let totalScore = 0;
  let countEvaluated = 0;

  familyUsers.forEach((u) => {
    let score = null;

    // 1. Recherche dans les évaluations déclarées du parcours
    for (const key of pieceKeys) {
      const evalValue = evaluationsMap[u.id]?.[key];
      if (evalValue) {
        if (evalValue === 'referent') score = 100;
        else if (evalValue === 'alaise' || evalValue === 'oui') score = 80;
        else if (evalValue === 'pratique') score = 55;
        else if (evalValue === 'decouverte') score = 30;
        break;
      }
    }

    // 2. Repli ou complément avec les paliers métronomiques d'entraînement
    if (score === null && pieceTrainings.length > 0) {
      let stagesRatioSum = 0;
      let stagesCount = 0;
      pieceTrainings.forEach((t) => {
        const uStages = userAisanceMap[u.id]?.[t.id] || [];
        const totalStages = t.stages?.length || 0;
        if (totalStages > 0) {
          stagesRatioSum += (uStages.length / totalStages) * 100;
          stagesCount++;
        }
      });
      if (stagesCount > 0) {
        score = Math.round(stagesRatioSum / stagesCount);
      }
    }

    if (score !== null) {
      totalScore += score;
      countEvaluated++;
    }
  });

  if (countEvaluated === 0) return null;
  return Math.round(totalScore / countEvaluated);
}

/**
 * Extrait ou génère la liste des variations, breaks et conventions d'un morceau
 */
export function resolvePieceVariationsAndBreaks(piece) {
  if (!piece) return [];
  const list = [];

  // 1. Variations explicites dans la fiche morceau
  if (Array.isArray(piece.variations) && piece.variations.length > 0) {
    piece.variations.forEach((v, idx) => {
      list.push({
        id: `var_${idx}`,
        nom: typeof v === 'string' ? v : v.nom || v.titre || `Variation ${idx + 1}`,
        type: 'variation'
      });
    });
  }

  // 2. Breaks et conventions du Mestre
  if (Array.isArray(piece.sinaisDoMestre) && piece.sinaisDoMestre.length > 0) {
    piece.sinaisDoMestre.forEach((s, idx) => {
      list.push({
        id: `sig_${s.id || idx}`,
        nom: s.name || s.titre || `Signal / Convention ${idx + 1}`,
        type: 'break',
        measure: s.targetMeasure || s.measure || null
      });
    });
  }

  // 3. Repli si aucune variation renseignée : structure standard de Maracatu
  if (list.length === 0) {
    list.push(
      { id: 'def_baque', nom: 'Baque de base (rythme continu)', type: 'base' },
      { id: 'def_virada', nom: 'Virada (relance & accélération)', type: 'variation' },
      { id: 'def_parada', nom: 'Parada Temps 1 (convention d’arrêt)', type: 'break' }
    );
  }

  return list;
}
