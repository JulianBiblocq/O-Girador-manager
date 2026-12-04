/**
 * Utilitaires « Os Quilombos » : grammaire portugaise des titres de salons par pupitre,
 * identifiants déterministes, tri personnalisé par instrument du membre et résolution des ressources.
 */

import { resolvePupitreForInstrument } from './tagUtils.js';
import { matchInstrumentFamily } from './repertoireVideoUtils.js';

const FEM_PLURAL = new Set(['alfaias', 'caixas', 'sementes', 'timbas', 'zabumbas', 'cuicas', 'vozes', 'dancas', 'congadas']);
const FEM_SINGULAR = new Set(['alfaia', 'caixa', 'semente', 'danca', 'danse', 'voz', 'voix', 'timba', 'zabumba', 'cuica', 'sanfona', 'rabeca', 'flauta']);
const MASC_ROOTS = new Set([
  'gongue', 'gongues', 'agbe', 'agbes', 'abe', 'abes', 'xequere', 'xequeres', 'shekere', 'shekeres',
  'mineiro', 'mineiros', 'tarol', 'tarois', 'canto', 'cantos', 'surdo', 'surdos', 'repique', 'repiques',
  'tamborim', 'tamborins', 'agogo', 'agogos', 'atabaque', 'atabaques', 'berimbau', 'berimbaus',
  'pandeiro', 'pandeiros', 'ganza', 'ganzas', 'chocalho', 'chocalhos', 'timbal', 'timbais', 'apito', 'apitos'
]);

function stripAccents(str) {
  return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Normalise un nom de pupitre en clé slug ASCII déterministe. */
export function slugifyPupitreKey(pupitreName) {
  return stripAccents(pupitreName).toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'general';
}

/** Génère l'identifiant Firestore déterministe du dossier racine ou d'un salon Quilombo. */
export function buildQuilomboChannelId(groupId, pupitreSlug = null) {
  const cleanGrp = stripAccents(groupId).toLowerCase().trim().replace(/[^a-z0-9_-]+/g, '');
  if (!pupitreSlug || pupitreSlug === 'root') return `quilombo_${cleanGrp}_root`;
  return `quilombo_${cleanGrp}_${slugifyPupitreKey(pupitreSlug)}`;
}

/** Formate le titre authentique « O Quilombo do / da / dos / das {pupitreName} » (FR & PT). */
export function formatQuilomboTitle(pupitreName, _lang = 'fr') {
  const cleanName = String(pupitreName || '').trim();
  if (!cleanName) return 'Os Quilombos';
  const firstWord = cleanName.split(/[\s&+/,-]+/)[0] || cleanName;
  const w = stripAccents(firstWord).toLowerCase();

  if (FEM_PLURAL.has(w)) return `O Quilombo das ${cleanName}`;
  if (FEM_SINGULAR.has(w)) return `O Quilombo da ${cleanName}`;

  const isPlural = (w.endsWith('s') && !w.endsWith('is')) || w.endsWith('ois') || w.endsWith('ais') || w.endsWith('ins') || w.endsWith('oes');
  if (isPlural) {
    if (!MASC_ROOTS.has(w) && (w.endsWith('as') || w.endsWith('coes') || w.endsWith('soes'))) {
      return `O Quilombo das ${cleanName}`;
    }
    return `O Quilombo dos ${cleanName}`;
  }

  if (!MASC_ROOTS.has(w) && (w.endsWith('a') || w.endsWith('cao') || w.endsWith('sao'))) {
    return `O Quilombo da ${cleanName}`;
  }
  return `O Quilombo do ${cleanName}`;
}

/** Place en tête les Quilombos correspondant aux instruments du membre connecté, puis par ordre alphabétique. */
export function sortQuilomboChannelsForUser(channels = [], profileData = null, pupitresList = [], linkedInstruments = []) {
  const rawInsts = [
    profileData?.instrumentPrincipal,
    profileData?.instrument,
    ...(Array.isArray(profileData?.instrumentsJoues) ? profileData.instrumentsJoues : [])
  ].filter(Boolean);

  const userKeys = new Set();
  rawInsts.forEach((inst) => {
    const resolved = resolvePupitreForInstrument(inst, pupitresList, linkedInstruments);
    if (resolved) userKeys.add(slugifyPupitreKey(resolved));
    const fam = matchInstrumentFamily(inst);
    if (fam) userKeys.add(fam);
  });

  const isUserQuilombo = (ch) => {
    const target = ch?.pupitreId || '';
    if (!target || userKeys.size === 0) return false;
    const key = slugifyPupitreKey(target);
    const fam = matchInstrumentFamily(target);
    return userKeys.has(key) || Boolean(fam && userKeys.has(fam));
  };

  return [...channels].sort((a, b) => {
    const matchA = isUserQuilombo(a);
    const matchB = isUserQuilombo(b);
    if (matchA && !matchB) return -1;
    if (!matchA && matchB) return 1;
    return String(a.name || '').localeCompare(String(b.name || ''), 'fr', { sensitivity: 'base' });
  });
}

/** Vérifie si un libellé de ressource (playlist, fiche lutherie, modèle) correspond à un pupitre canonique. */
export function matchesQuilomboPupitre(rawLabel, pupitreId, pupitresList = [], linkedInstruments = []) {
  if (!rawLabel || !pupitreId) return false;
  const targetSlug = slugifyPupitreKey(pupitreId);
  const labelSlug = slugifyPupitreKey(rawLabel);
  if (labelSlug === targetSlug || labelSlug.includes(targetSlug) || targetSlug.includes(labelSlug)) return true;

  const resolvedTarget = slugifyPupitreKey(resolvePupitreForInstrument(pupitreId, pupitresList, linkedInstruments) || pupitreId);
  const resolvedLabel = slugifyPupitreKey(resolvePupitreForInstrument(rawLabel, pupitresList, linkedInstruments));
  if (resolvedLabel && resolvedLabel === resolvedTarget) return true;

  const targetFam = matchInstrumentFamily(pupitreId);
  const labelFam = matchInstrumentFamily(rawLabel);
  return Boolean(targetFam && labelFam && targetFam === labelFam);
}

/** Résout la playlist YouTube, les fiches Lutherie (hors couture) et les modèles d'instruments d'un pupitre. */
export function resolveQuilomboResources(pupitreId, youtubePlaylists = [], varalDocs = [], instrumentModels = [], pupitresList = [], linkedInstruments = []) {
  if (!pupitreId) return { playlist: null, lutherieDocs: [], models: [], totalCount: 0 };

  const playlist = (youtubePlaylists || []).find(
    (pl) => pl?.playlistId && matchesQuilomboPupitre(pl.label, pupitreId, pupitresList, linkedInstruments)
  ) || null;

  const lutherieDocs = (varalDocs || []).filter((d) => {
    if (!d || d.isVirtualAtelier || d.isWorkshopVirtual || String(d.id || '').startsWith('model_')) return false;
    const isCostume = d.domaine === 'costumerie' || d.domain === 'costumerie' || d.theme === 'couture' ||
      d.themeCulture === 'couture' || d.type === 'patron_costume' || d.typeDoc === 'patron_costume' ||
      ['Costumerie', 'PatronsCostumes', 'TutosCostumes', 'Toadas', 'Culture', 'Administratif', 'ComptesRendus', 'PhotosPrestations'].includes(d.categoryId);
    if (isCostume || /artisanat|reliure|carnet|cuir|pochoir/i.test(d.instrumentConcerne || '')) return false;

    const isLutherie = d.categoryId === 'TutosFabrication' || d.type === 'TutosFabrication' || d.typeDoc === 'TutosFabrication' ||
      d.categorie === 'Tutos Fabrication' || d.categorie === 'TutosFabrication' || d.domaine === 'lutherie' || d.domain === 'lutherie';
    return isLutherie && matchesQuilomboPupitre(d.instrumentConcerne || d.instrument || d.titre, pupitreId, pupitresList, linkedInstruments);
  });

  const models = (instrumentModels || []).filter(
    (m) => m && (m.nom || m.type) && matchesQuilomboPupitre(m.type || m.nom, pupitreId, pupitresList, linkedInstruments)
  );

  return { playlist, lutherieDocs, models, totalCount: (playlist ? 1 : 0) + lutherieDocs.length + models.length };
}
