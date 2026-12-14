/**
 * Traitement serveur sécurisé des demandes publiques de prestation (Vitrine Mostrador ➔ Diffusion).
 * Validation stricte, anti-bot honeypot, rate-limiting transactionnel par IP (sans bucket partagé),
 * création dans `/gigs_pipeline` au statut `'1_demande'` et notification interne Admin SDK.
 */

const crypto = require("crypto");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { isActiveMemberRecord } = require("./associationEmailGuardHelper");

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const NOTIFY_ROLES = ["mestre", "admin", "bureau", "president", "président", "presidente", "présidente", "diffusion", "booking"];
const NOTIFY_TAGS = ["diffusion", "booking", "production", "programmation", "bureau", "mestre", "admin", "président", "présidente"];
const BOOKING_I18N = {
  fr: {
    rateLimit: "Trop de demandes envoyées. Merci de réessayer dans une heure.",
    invalidGroup: "Identifiant d'association invalide.",
    invalidFields: "Veuillez renseigner tous les champs obligatoires avec un format valide.",
    assocNotFound: "Association introuvable.",
    defaultType: "Prestation",
    defaultEventName: (type) => `Prestation ${type}`,
    notifTitle: "📅 Nouvelle demande de prestation (Vitrine)",
    notifMessage: (org, evt, date) => `${org} pour ${evt} (${date})`
  },
  pt: {
    rateLimit: "Muitos pedidos enviados. Tente novamente dentro de uma hora.",
    invalidGroup: "Identificador da associação inválido.",
    invalidFields: "Preencha todos os campos obrigatórios com um formato válido.",
    assocNotFound: "Associação não encontrada.",
    defaultType: "Apresentação",
    defaultEventName: (type) => `Apresentação ${type}`,
    notifTitle: "📅 Novo pedido de apresentação (Mostrador)",
    notifMessage: (org, evt, date) => `${org} para ${evt} (${date})`
  }
};

function resolveBookingLang(rawLocale, assocData = null, rawRequest = null) {
  const cand = String(
    rawLocale || assocData?.defaultLanguage || assocData?.language || rawRequest?.headers?.["accept-language"] || ""
  ).trim().toLowerCase();
  if (cand.startsWith("pt") || String(assocData?.currency || "").toUpperCase() === "BRL") return "pt";
  return "fr";
}

/** Extrait une adresse IP exploitable depuis la requête brute (jamais de bucket partagé `'unknown'`). */
function extractClientIp(rawRequest) {
  if (!rawRequest) return "";
  const fwd = rawRequest.headers?.["x-forwarded-for"] || rawRequest.headers?.["X-Forwarded-For"] || "";
  if (typeof fwd === "string" && fwd.trim()) {
    const first = fwd.split(",")[0].trim();
    if (first && first.toLowerCase() !== "unknown") return first;
  }
  const direct = String(rawRequest.ip || rawRequest.connection?.remoteAddress || "").trim();
  return direct && direct.toLowerCase() !== "unknown" ? direct : "";
}

/** Génère un identifiant de bucket de rate-limit haché pour le couple (groupId, IP). */
function buildRateLimitBucketId(groupId, ip) {
  return crypto.createHash("sha256").update(`${groupId.toLowerCase()}::${ip}`).digest("hex").slice(0, 32);
}

/** Vérifie et incrémente le compteur transactionnel dans `_booking_rate_limits` (max 5 / heure par IP). */
async function enforceBookingRateLimit(db, { groupId, ip, nowMs = Date.now(), lang = "fr" }) {
  if (!ip) return { skipped: true };
  const bucketId = buildRateLimitBucketId(groupId, ip);
  const ref = db.collection("_booking_rate_limits").doc(bucketId);
  const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;
  const msgs = BOOKING_I18N[lang === "pt" ? "pt" : "fr"];

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const prevHits = snap.exists && Array.isArray(snap.data()?.hits) ? snap.data().hits : [];
    const recent = prevHits.filter((ts) => typeof ts === "number" && ts >= cutoff);
    if (recent.length >= RATE_LIMIT_MAX) {
      throw new HttpsError("resource-exhausted", msgs.rateLimit);
    }
    recent.push(nowMs);
    tx.set(ref, { groupId, hits: recent, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  });

  return { skipped: false, bucketId };
}

/** Détermine si un membre actif du groupe doit recevoir la notification de demande entrante. */
function shouldNotifyMemberForBooking(u) {
  if (!isActiveMemberRecord(u) || u.isDependent === true) return false;
  const role = String(u.role || "").toLowerCase().trim();
  const roleOff = String(u.roleOfficiel || "").toLowerCase().trim();
  if (NOTIFY_ROLES.includes(role) || NOTIFY_ROLES.includes(roleOff)) return true;
  const tags = [...(Array.isArray(u.tags) ? u.tags : []), ...(Array.isArray(u.userTags) ? u.userTags : [])]
    .map((t) => String(typeof t === "string" ? t : (t?.nom || t?.name || t?.id || "")).toLowerCase().trim());
  return tags.some((tag) => NOTIFY_TAGS.some((kw) => tag === kw || tag.includes(kw)));
}

function cleanText(val, maxLen) {
  return String(val ?? "").trim().slice(0, maxLen);
}

/** Exécute la soumission publique complète d'une demande de prestation depuis la Vitrine. */
async function handlePublicBookingSubmission({ db, request, nowMs = Date.now() }) {
  const data = request?.data || {};
  if (cleanText(data.website, 200).length > 0) {
    return { success: true, accepted: true, filtered: true };
  }

  const reqLang = resolveBookingLang(data.locale, null, request?.rawRequest);
  const reqMsgs = BOOKING_I18N[reqLang];
  const cleanGroupId = cleanText(data.groupId, 80);
  const organizer = cleanText(data.organizer, 160);
  const contactEmail = cleanText(data.contactEmail, 160).toLowerCase();
  const contactPhone = cleanText(data.contactPhone, 40);
  const eventType = cleanText(data.eventType || reqMsgs.defaultType, 60) || reqMsgs.defaultType;
  const eventName = cleanText(data.eventName, 160) || reqMsgs.defaultEventName(eventType);
  const date = cleanText(data.date, 20);
  const location = cleanText(data.location, 200);
  const notes = cleanText(data.message ?? data.notes, 2000);

  if (!cleanGroupId || !/^[a-zA-Z0-9_-]{2,80}$/.test(cleanGroupId)) {
    throw new HttpsError("invalid-argument", reqMsgs.invalidGroup);
  }
  if (!organizer || !contactEmail || !EMAIL_RE.test(contactEmail) || !date || !DATE_RE.test(date) || !location) {
    throw new HttpsError("invalid-argument", reqMsgs.invalidFields);
  }

  const assocSnap = await db.collection("associations").doc(cleanGroupId).get();
  if (!assocSnap.exists) {
    throw new HttpsError("not-found", reqMsgs.assocNotFound);
  }

  const assocLang = resolveBookingLang(assocSnap.data()?.defaultLanguage, assocSnap.data(), null);
  const notifMsgs = BOOKING_I18N[assocLang];
  await enforceBookingRateLimit(db, { groupId: cleanGroupId, ip: extractClientIp(request?.rawRequest), nowMs, lang: reqLang });

  const docRef = await db.collection("gigs_pipeline").add({
    groupId: cleanGroupId,
    eventName,
    organizer,
    contactId: null,
    contactEmail,
    contactPhone,
    date,
    location,
    eventType,
    amount: 0,
    heureArrivee: "",
    heureBalances: "",
    heurePassage: "",
    notes,
    nextRelanceDate: "",
    status: "1_demande",
    source: "public_showcase",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  });

  try {
    const usersSnap = await db.collection("users").where("groupId", "==", cleanGroupId).get();
    const targetUrl = "/app?pole=diffusion&tab=gigs-pipeline";
    const writes = [];
    usersSnap.forEach((uDoc) => {
      if (!shouldNotifyMemberForBooking(uDoc.data())) return;
      writes.push(
        db.collection("users").doc(uDoc.id).collection("in_app_notifications").add({
          groupId: cleanGroupId,
          type: "system",
          titre: notifMsgs.notifTitle,
          title: notifMsgs.notifTitle,
          message: notifMsgs.notifMessage(organizer, eventName, date),
          targetUrl,
          link: targetUrl,
          icon: "📅",
          read: false,
          isRead: false,
          dateCreation: new Date(nowMs).toISOString(),
          createdAt: FieldValue.serverTimestamp()
        })
      );
    });
    await Promise.allSettled(writes);
  } catch (notifErr) {
    console.warn("submitPublicBookingRequest - Notification ignorée :", notifErr?.message || notifErr);
  }

  return { success: true, gigId: docRef.id };
}

/** Fabrique la Cloud Function callable publique `submitPublicBookingRequest`. */
function createSubmitPublicBookingRequest() {
  return onCall({ cors: true }, (request) => handlePublicBookingSubmission({ db: getFirestore(), request }));
}

module.exports = {
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_MS,
  BOOKING_I18N,
  resolveBookingLang,
  extractClientIp,
  buildRateLimitBucketId,
  enforceBookingRateLimit,
  handlePublicBookingSubmission,
  createSubmitPublicBookingRequest
};
