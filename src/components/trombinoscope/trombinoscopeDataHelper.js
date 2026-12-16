import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { formatTagGender, getTagId } from '../../utils/tagUtils';
import { isDefaultMemberBadge } from '../../utils/trombinoscopeUtils';

/**
 * Normalise la structure `linkedInstruments` issue de la configuration d'association.
 */
export function normalizeLinkedInstruments(rawLinks) {
  if (!Array.isArray(rawLinks)) return [];
  return rawLinks
    .map((link) => {
      if (Array.isArray(link)) return { name: '', instruments: link };
      if (link && typeof link === 'object') {
        if (Array.isArray(link.instruments)) {
          return { name: link.name || '', instruments: link.instruments };
        }
        if (link.inst1 && link.inst2) {
          return { name: link.name || '', instruments: [link.inst1, link.inst2] };
        }
      }
      return null;
    })
    .filter(Boolean);
}

/**
 * Charge la configuration du document `/associations/{groupId}` (avec repli minuscule).
 */
export async function fetchAssociationTrombiConfig(groupId) {
  let docSnap = await getDoc(doc(db, 'associations', groupId));
  if (!docSnap.exists() && groupId.toLowerCase() !== groupId) {
    docSnap = await getDoc(doc(db, 'associations', groupId.toLowerCase()));
  }
  if (!docSnap.exists()) return null;

  const data = docSnap.data() || {};
  const rawInsts =
    Array.isArray(data.instrumentsDisponibles) && data.instrumentsDisponibles.length > 0
      ? data.instrumentsDisponibles
      : (Array.isArray(data.instrumentsActifs) ? data.instrumentsActifs : []);

  return {
    tagsDisponibles: Array.isArray(data.tagsDisponibles) ? data.tagsDisponibles : [],
    instrumentsDisponibles: rawInsts,
    linkedInstruments: normalizeLinkedInstruments(data.linkedInstruments),
    fieldsConfig: data.fieldsConfig || null,
    permissionsMatrice: data.permissionsMatrice || null
  };
}

/**
 * Nettoie les champs d'adresse d'un adhérent pour les lecteurs non-administrateurs.
 */
export function buildSanitizedTrombiMember(docId, data, { isViewerAdmin, effectiveUid, effectivePhotoURL }) {
  const cleanData = { ...data };
  if (!isViewerAdmin && docId !== effectiveUid) {
    delete cleanData.adresse;
    delete cleanData.adresseRue;
    delete cleanData.adresseCP;
    delete cleanData.adressePhysique;
  }
  const resolvedPhotoURL =
    cleanData.noTrombiPhoto === true
      ? null
      : cleanData.photoURL !== undefined
        ? (cleanData.photoURL || null)
        : (effectiveUid && docId === effectiveUid ? effectivePhotoURL : null);
  return {
    id: docId,
    ...cleanData,
    photoURL: resolvedPhotoURL
  };
}

/**
 * Construit le profil de repli si la requête Firestore ne retourne aucun document
 * mais que le membre effectif appartient au groupe courant.
 */
export function buildSingleMemberFallback({ effectiveUid, resolvedProfile, effectiveUser, effectivePhotoURL, t }) {
  return {
    id: effectiveUid,
    groupId: resolvedProfile?.groupId || '',
    prenom: resolvedProfile?.prenom || t('trombiUi.youFallback'),
    nom: resolvedProfile?.nom || '',
    email: effectiveUser?.email || '',
    photoURL: resolvedProfile?.noTrombiPhoto === true ? null : (effectivePhotoURL || null),
    noTrombiPhoto: Boolean(resolvedProfile?.noTrombiPhoto),
    noTrombiPhotoBy: resolvedProfile?.noTrombiPhotoBy || null,
    role: resolvedProfile?.role || 'membre',
    tags: resolvedProfile?.tags || [],
    statutActuel: resolvedProfile?.statutActuel || 'active',
    dateNaissance: resolvedProfile?.dateNaissance || '',
    afficherDateNaissance: resolvedProfile?.afficherDateNaissance,
    publierDateNaissance: resolvedProfile?.publierDateNaissance
  };
}

/**
 * Construit la liste dédoublonnée des badges filtrables dans la barre d'outils.
 */
export function buildAvailableFilterTags(tagsDisponibles, majoriteFeminine, t) {
  const list = [];
  const seen = new Set();
  const addTag = (id, label) => {
    const key = String(id).toLowerCase().replace(/\./g, '').trim();
    if (!seen.has(key) && !isDefaultMemberBadge(id) && !isDefaultMemberBadge(label)) {
      seen.add(key);
      list.push({ id, label });
    }
  };

  addTag('Bureau', `🏛️ ${t('trombiUi.tagBureau')}`);
  addTag('C.A.', `📜 ${t('trombiUi.tagBoard')}`);

  (tagsDisponibles || []).forEach((tagItem) => {
    const id = getTagId(tagItem);
    const label = formatTagGender(tagItem, null, majoriteFeminine, tagsDisponibles);
    if (id) addTag(id, label);
  });

  return list;
}
