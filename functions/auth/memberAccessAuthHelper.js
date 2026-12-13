/**
 * Utilitaires partagés d'accès membre, validation d'origine, génération
 * de liens Firebase Auth et contrôle RBAC multi-tenant côté serveur.
 */

const DEFAULT_SAFE_ORIGIN = "https://organizador.o-girador.com";

const ALLOWED_CLIENT_ORIGINS = [
  "https://organizador.o-girador.com",
  "https://o-girador-7828c.web.app",
  "http://localhost:5175",
  "https://localhost:5175"
];

const SECRETARIAT_KEYWORDS = [
  "secrétaire",
  "secretaire",
  "secrétariat",
  "secretariat",
  "bureau",
  "direction",
  "admin",
  "président",
  "présidente"
];

/**
 * Valide l'origine client fournie contre une liste blanche stricte.
 * Empêche toute injection d'URL externe dans les liens d'e-mails.
 *
 * @param {string} [clientOrigin] Origine transmise par le client
 * @returns {string} Origine sûre garantie
 */
function resolveSafeOrigin(clientOrigin) {
  const cleaned = String(clientOrigin || "").trim().replace(/\/+$/, "");
  if (ALLOWED_CLIENT_ORIGINS.includes(cleaned)) {
    return cleaned;
  }
  return DEFAULT_SAFE_ORIGIN;
}

/**
 * Construit l'URL de retour post-réinitialisation vers l'écran de connexion Organizador.
 *
 * @param {Object} params Paramètres d'URL
 * @returns {string} URL de continuation sécurisée
 */
function buildLoginContinueUrl({ safeOrigin, groupId }) {
  const cleanGroup = String(groupId || "").trim();
  const base = `${safeOrigin || DEFAULT_SAFE_ORIGIN}/login`;
  return cleanGroup ? `${base}?groupe=${encodeURIComponent(cleanGroup)}` : base;
}

/**
 * Construit l'URL d'activation / inscription pré-remplie pour un membre sans compte Auth.
 *
 * @param {Object} params Paramètres d'URL
 * @returns {string} URL d'inscription pré-remplie
 */
function buildActivationSignupUrl({ safeOrigin, email, groupId }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanGroup = String(groupId || "").trim();
  const origin = safeOrigin || DEFAULT_SAFE_ORIGIN;
  const base = `${origin}/login?mode=signup&email=${encodeURIComponent(cleanEmail)}`;
  return cleanGroup ? `${base}&groupe=${encodeURIComponent(cleanGroup)}` : base;
}

/**
 * Génère un lien officiel de réinitialisation Firebase Auth avec repli automatique
 * si le domaine de continuation est refusé par la liste blanche Firebase Auth.
 *
 * @param {import("firebase-admin/auth").Auth} authAdmin Instance Auth Admin
 * @param {string} cleanEmail Adresse e-mail normalisée
 * @param {string} continueUrl URL de redirection après modification du mot de passe
 * @returns {Promise<string>} Lien de réinitialisation Firebase officiel
 */
async function generatePasswordResetLinkSafe(authAdmin, cleanEmail, continueUrl) {
  try {
    return await authAdmin.generatePasswordResetLink(cleanEmail, {
      url: continueUrl,
      handleCodeInApp: false
    });
  } catch (err) {
    const code = err?.code || "";
    if (code === "auth/unauthorized-continue-uri" || code === "auth/invalid-continue-uri") {
      console.warn("generatePasswordResetLinkSafe - Repli sans continueUrl :", code);
      return await authAdmin.generatePasswordResetLink(cleanEmail);
    }
    throw err;
  }
}

/**
 * Détermine si le compte cible est protégé au niveau système (`isSystemAdmin` ou `super-admin`).
 *
 * @param {Object} userData Données Firestore du membre cible
 * @returns {boolean}
 */
function isSystemOrSuperAdminTarget(userData) {
  if (!userData) return false;
  const role = String(userData.role || "").trim().toLowerCase();
  return userData.isSystemAdmin === true || role === "super-admin";
}

function matchesAllowedKeyword(tagString, keyword) {
  if (!tagString || !keyword) return false;
  const t = String(tagString).toLowerCase().trim();
  const kw = String(keyword).toLowerCase().trim();

  if (kw === "admin") {
    if (t.includes("super-admin") || t.includes("superadmin")) return false;
    return (
      t === "admin" ||
      t === "administrateur" ||
      t === "administratrice" ||
      t.startsWith("admin ") ||
      t.endsWith(" admin") ||
      t.includes("administrateur") ||
      t.includes("administratrice")
    );
  }
  if (kw === "bureau") {
    if (t === "ca" || t.startsWith("ca ") || t.endsWith(" ca")) return false;
    return t === "bureau" || t.includes("bureau") || t.includes("président") || t.includes("présidente") || t.includes("présidence");
  }
  return t === kw || t.includes(kw);
}

function extractNormalizedCallerTagStrings(callerData, tagsDisponibles = []) {
  const rawTags = Array.isArray(callerData?.tags) ? callerData.tags : [];
  const collected = new Set();
  const tagMap = new Map();

  for (const item of Array.isArray(tagsDisponibles) ? tagsDisponibles : []) {
    if (!item || typeof item !== "object") continue;
    [item.id, item.nomM, item.nomF, item.name].forEach((k) => {
      const clean = String(k || "").toLowerCase().trim();
      if (clean) tagMap.set(clean, item);
    });
  }

  const queue = [];
  const visited = new Set();
  const pushAndEnqueue = (val) => {
    const clean = String(val || "").toLowerCase().trim();
    if (!clean || clean === "super-admin" || clean === "superadmin") return;
    collected.add(clean);
    if (!visited.has(clean)) {
      visited.add(clean);
      queue.push(clean);
    }
  };

  for (const tag of rawTags) {
    if (!tag) continue;
    if (typeof tag === "string") {
      pushAndEnqueue(tag);
    } else if (typeof tag === "object") {
      [tag.id, tag.nomM, tag.nomF, tag.name].forEach(pushAndEnqueue);
    }
  }

  // Parcours BFS anti-cycle pour résoudre l'héritage récursif `inheritsFrom`
  while (queue.length > 0) {
    const currentKey = queue.shift();
    const tagObj = tagMap.get(currentKey);
    if (!tagObj) continue;
    [tagObj.id, tagObj.nomM, tagObj.nomF, tagObj.name].forEach(pushAndEnqueue);
    if (Array.isArray(tagObj.inheritsFrom)) {
      tagObj.inheritsFrom.forEach((parentRef) => {
        if (typeof parentRef === "string") pushAndEnqueue(parentRef);
        else if (parentRef && typeof parentRef === "object") {
          [parentRef.id, parentRef.nomM, parentRef.nomF, parentRef.name].forEach(pushAndEnqueue);
        }
      });
    }
  }

  const rawRole = String(callerData?.roleOfficiel || callerData?.role || "").toLowerCase().trim();
  if (["president", "président", "tresorier", "trésorier", "secretaire", "secrétaire", "bureau"].includes(rawRole)) {
    collected.add("bureau");
  }
  if (rawRole === "secretaire" || rawRole === "secrétaire") {
    collected.add("secrétaire");
  }

  return Array.from(collected);
}

/**
 * Contrôle strict RBAC & cloisonnement multi-tenant aligné sur `permissionUtils.js` (`export-annu`).
 *
 * @param {Object} params Contexte appelant / cible / association
 * @returns {boolean} true si l'appelant est autorisé à assister cette cible
 */
function canCallerRescueTarget({ callerData, targetData, associationData }) {
  if (!callerData || !targetData) return false;

  // Garde anti-escalade : seule une identité isSystemAdmin peut agir sur un compte système/super-admin
  if (isSystemOrSuperAdminTarget(targetData)) {
    return callerData.isSystemAdmin === true;
  }

  const callerRole = String(callerData.role || "").trim().toLowerCase();
  if (callerData.isSystemAdmin === true || callerRole === "super-admin") {
    return true;
  }

  const callerGroup = String(callerData.groupId || "").trim().toLowerCase();
  const targetGroup = String(targetData.groupId || "").trim().toLowerCase();
  if (!callerGroup || !targetGroup || callerGroup !== targetGroup) {
    return false;
  }

  if (["admin", "mestre", "bureau"].includes(callerRole)) {
    return true;
  }

  const assocTags = associationData?.tagsDisponibles || associationData?.tags || [];
  const callerTags = extractNormalizedCallerTagStrings(callerData, assocTags);
  const matrice = associationData?.permissionsMatrice;
  if (matrice && typeof matrice === "object") {
    const tabTags = Array.isArray(matrice["export-annu"]) ? matrice["export-annu"] : [];
    const poleTags = Array.isArray(matrice.secretariat) ? matrice.secretariat : [];
    const formattedTabTags = tabTags.map((t) => (typeof t === "string" ? t.toLowerCase() : (t.id || t.nomF || t.nomM || "").toLowerCase()));
    const formattedPoleTags = poleTags.map((t) => (typeof t === "string" ? t.toLowerCase() : (t.id || t.nomF || t.nomM || "").toLowerCase()));

    if (formattedTabTags.length > 0 && callerTags.some((ut) => formattedTabTags.includes(ut))) {
      return true;
    }
    if (formattedPoleTags.length > 0) {
      return callerTags.some((ut) => formattedPoleTags.includes(ut));
    }
  }

  return callerTags.some((ut) => SECRETARIAT_KEYWORDS.some((kw) => matchesAllowedKeyword(ut, kw)));
}

module.exports = {
  DEFAULT_SAFE_ORIGIN,
  ALLOWED_CLIENT_ORIGINS,
  resolveSafeOrigin,
  buildLoginContinueUrl,
  buildActivationSignupUrl,
  generatePasswordResetLinkSafe,
  isSystemOrSuperAdminTarget,
  extractNormalizedCallerTagStrings,
  canCallerRescueTarget
};
