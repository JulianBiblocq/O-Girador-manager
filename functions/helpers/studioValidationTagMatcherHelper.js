/**
 * Résolution stricte des porteurs explicites de badges pour la validation Studio Social.
 * Gère les variantes masculin/féminin (`nomM`, `nomF`), l'accentuation et l'héritage
 * `inheritsFrom` sans jamais accorder de passe-droit implicite aux rôles Mestre/CA/Bureau.
 */

const { isActiveMemberRecord } = require("./associationEmailGuardHelper");

/** Normalise une chaîne d'étiquette (minuscules, trim, sans diacritiques). */
function foldTag(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Extrait l'identifiant canonique d'un tag (chaîne ou objet). */
function extractTagId(tag) {
  if (!tag) return "";
  if (typeof tag === "string") return tag.trim();
  return String(tag.id || tag.nomM || tag.nomF || tag.name || tag.nom || "").trim();
}

/** Indexe le catalogue `tagsDisponibles` par id, nomM, nomF et name pliés. */
function buildTagCatalogIndex(tagsDisponibles = []) {
  const index = new Map();
  for (const item of Array.isArray(tagsDisponibles) ? tagsDisponibles : []) {
    if (!item) continue;
    const keys = typeof item === "string"
      ? [item]
      : [item.id, item.nomM, item.nomF, item.name, item.nom];
    for (const key of keys) {
      const folded = foldTag(key);
      if (folded) index.set(folded, item);
    }
  }
  return index;
}

/** Collecte les clés pliées des badges explicitement portés par un membre (+ héritages `inheritsFrom`). */
function collectExplicitMemberTagKeys(memberData, tagsDisponibles = []) {
  if (!memberData || typeof memberData !== "object") return new Set();
  const tagIndex = buildTagCatalogIndex(tagsDisponibles);
  const collected = new Set();
  const queue = [];

  const enqueue = (raw) => {
    const folded = foldTag(raw);
    if (!folded || collected.has(folded)) return;
    collected.add(folded);
    queue.push(folded);
  };

  const rawTags = Array.isArray(memberData.tags) ? memberData.tags : [];
  for (const tag of rawTags) {
    if (typeof tag === "string") enqueue(tag);
    else if (tag && typeof tag === "object") {
      [tag.id, tag.nomM, tag.nomF, tag.name, tag.nom].forEach(enqueue);
    }
  }
  if (typeof memberData.roleOfficiel === "string" && memberData.roleOfficiel.trim()) {
    enqueue(memberData.roleOfficiel);
  }

  while (queue.length > 0) {
    const current = queue.shift();
    const tagObj = tagIndex.get(current);
    if (!tagObj || typeof tagObj !== "object") continue;
    [tagObj.id, tagObj.nomM, tagObj.nomF, tagObj.name, tagObj.nom].forEach(enqueue);
    if (Array.isArray(tagObj.inheritsFrom)) {
      tagObj.inheritsFrom.forEach((parent) => {
        if (typeof parent === "string") enqueue(parent);
        else if (parent && typeof parent === "object") {
          [parent.id, parent.nomM, parent.nomF, parent.name, parent.nom].forEach(enqueue);
        }
      });
    }
  }

  return collected;
}

/** Construit l'ensemble des clés pliées cibles pour une liste de `reviewerTags`. */
function buildTargetTagKeys(reviewerTags = [], tagsDisponibles = []) {
  const tagIndex = buildTagCatalogIndex(tagsDisponibles);
  const targetKeys = new Set();
  for (const raw of Array.isArray(reviewerTags) ? reviewerTags : []) {
    const folded = foldTag(extractTagId(raw));
    if (!folded) continue;
    targetKeys.add(folded);
    const catalogObj = tagIndex.get(folded);
    if (catalogObj && typeof catalogObj === "object") {
      [catalogObj.id, catalogObj.nomM, catalogObj.nomF, catalogObj.name, catalogObj.nom]
        .map(foldTag)
        .filter(Boolean)
        .forEach((k) => targetKeys.add(k));
    }
  }
  return targetKeys;
}

/** Vérifie qu'un membre actif porte explicitement au moins un badge de `reviewerTags`. */
function memberExplicitlyHasReviewerTag(memberData, reviewerTags = [], tagsDisponibles = []) {
  if (!isActiveMemberRecord(memberData) || memberData?.isDependent === true) return false;
  const targetKeys = buildTargetTagKeys(reviewerTags, tagsDisponibles);
  if (targetKeys.size === 0) return false;
  const memberKeys = collectExplicitMemberTagKeys(memberData, tagsDisponibles);
  for (const key of memberKeys) {
    if (targetKeys.has(key)) return true;
  }
  return false;
}

/** Résout la liste nominative des membres actifs éligibles à la validation pair-à-pair. */
function resolveEligibleValidators(membersList = [], reviewerTags = [], tagsDisponibles = []) {
  const seen = new Set();
  const eligibleValidators = [];
  for (const member of Array.isArray(membersList) ? membersList : []) {
    const uid = String(member?.id || member?.uid || "").trim();
    if (!uid || seen.has(uid)) continue;
    if (!memberExplicitlyHasReviewerTag(member, reviewerTags, tagsDisponibles)) continue;
    seen.add(uid);
    const fullName = `${member.prenom || ""} ${member.nom || ""}`.trim() || member.displayName || "Membre";
    eligibleValidators.push({ uid, name: fullName });
  }
  return {
    eligibleValidatorIds: eligibleValidators.map((v) => v.uid),
    eligibleValidators
  };
}

module.exports = {
  foldTag,
  extractTagId,
  buildTagCatalogIndex,
  collectExplicitMemberTagKeys,
  buildTargetTagKeys,
  memberExplicitlyHasReviewerTag,
  resolveEligibleValidators
};
