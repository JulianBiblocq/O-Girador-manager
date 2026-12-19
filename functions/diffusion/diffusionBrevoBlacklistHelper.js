/**
 * Primitives HTTP Brevo v3 pour la détection groupée des désinscriptions,
 * rebonds durs et plaintes spam (Marketing + SMTP transactionnel, sans boucle par contact).
 */

const CONTACTS_PAGE_LIMIT = 500;
const CONTACTS_MAX_PAGES = 4;
const SMTP_BLOCKED_LIMIT = 100;

/** Classe une raison SMTP Brevo en motif métier normalisé (`hard_bounce`, `spam` ou `unsubscribed`). */
function classifyBlockedReason(rawReason) {
  const text = typeof rawReason === "string"
    ? rawReason.toLowerCase()
    : `${rawReason?.code || ""} ${rawReason?.message || ""}`.toLowerCase();
  if (text.includes("hard") || text.includes("bounce") || text.includes("invalid")) return "hard_bounce";
  if (text.includes("spam") || text.includes("complaint")) return "spam";
  return "unsubscribed";
}

/** Récupère en masse les e-mails désinscrits / rebonds / spam (Marketing + SMTP transactionnel). */
async function fetchBrevoBlacklistedEmails(apiKey, { modifiedSinceIso = "", fetchFn = fetch } = {}) {
  const headers = { accept: "application/json", "api-key": apiKey };
  const blockedByEmail = new Map();
  const warnings = [];

  for (let page = 0; page < CONTACTS_MAX_PAGES; page++) {
    const offset = page * CONTACTS_PAGE_LIMIT;
    const qs = new URLSearchParams({ limit: String(CONTACTS_PAGE_LIMIT), offset: String(offset) });
    if (modifiedSinceIso) qs.set("modifiedSince", modifiedSinceIso);
    try {
      const res = await fetchFn(`https://api.brevo.com/v3/contacts?${qs.toString()}`, { method: "GET", headers });
      if (!res.ok) {
        warnings.push(`contacts HTTP ${res.status}`);
        break;
      }
      const data = await res.json().catch(() => ({}));
      const list = Array.isArray(data?.contacts) ? data.contacts : [];
      for (const item of list) {
        if (item?.emailBlacklisted === true) {
          const mail = String(item.email || "").trim().toLowerCase();
          if (mail && !blockedByEmail.has(mail)) blockedByEmail.set(mail, "unsubscribed");
        }
      }
      if (list.length < CONTACTS_PAGE_LIMIT) break;
    } catch (err) {
      warnings.push(err?.message || "contacts fetch error");
      break;
    }
  }

  try {
    const smtpRes = await fetchFn(
      `https://api.brevo.com/v3/smtp/blockedContacts?limit=${SMTP_BLOCKED_LIMIT}&offset=0`,
      { method: "GET", headers }
    );
    if (smtpRes.ok) {
      const smtpData = await smtpRes.json().catch(() => ({}));
      const rows = Array.isArray(smtpData?.contacts) ? smtpData.contacts : [];
      for (const row of rows) {
        const mail = String(row?.email || "").trim().toLowerCase();
        if (!mail) continue;
        blockedByEmail.set(mail, classifyBlockedReason(row?.reason));
      }
    } else if (smtpRes.status !== 403 && smtpRes.status !== 404) {
      warnings.push(`smtp blockedContacts HTTP ${smtpRes.status}`);
    }
  } catch (err) {
    warnings.push(err?.message || "smtp blockedContacts error");
  }

  return { blockedByEmail, warnings };
}

module.exports = {
  classifyBlockedReason,
  fetchBrevoBlacklistedEmails
};
