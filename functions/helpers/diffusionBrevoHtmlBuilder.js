/**
 * Générateur d'e-mail HTML responsive pour les brouillons de campagnes Brevo Diffusion.
 * Mise en page par tableaux inline compatible Outlook, webmails municipaux et mobiles :
 * fond crème `#FAF6EE`, encre `#2C1E16`, bouton CTA `#C85A17`, miniature YouTube cliquable,
 * bouton Plaquette PDF strictement conditionnel et lien de désinscription `{{ unsubscribe }}`.
 */

const { escapeHtml } = require("./associationEmailGuardHelper");

const YOUTUBE_ID_RE = /(?:youtube\.com\/(?:watch\?.*?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;
const BREVO_TAG_SPLIT_RE = /(\{%[^<>]*?%\}|\{\{[^<>]*?\}\})/g;
const BREVO_TAG_MATCH_RE = /^(\{%[^<>]*?%\}|\{\{[^<>]*?\}\})$/;
const BREVO_CONDITIONAL_GREETING_FR = 'Bonjour{% if contact.RELATION_DIRECTE == "true" and contact.CONTACT %} {{ contact.CONTACT }}{% endif %},';
const BREVO_CONDITIONAL_GREETING_PT = 'Olá{% if contact.RELATION_DIRECTE == "true" and contact.CONTACT %} {{ contact.CONTACT }}{% endif %},';

/** Échappe le HTML anti-XSS tout en préservant les balises Brevo `{{ ... }}` et `{% ... %}`. */
function escapeHtmlPreservingBrevoTags(rawLine) {
  return String(rawLine ?? '')
    .split(BREVO_TAG_SPLIT_RE)
    .map((part) => (BREVO_TAG_MATCH_RE.test(part) ? part : escapeHtml(part)))
    .join('');
}

/** Extrait l'identifiant vidéo YouTube (11 caractères) d'une URL youtu.be ou youtube.com. */
function extractYouTubeVideoId(rawUrl) {
  const clean = String(rawUrl || "").trim();
  const match = clean.match(YOUTUBE_ID_RE);
  return match ? match[1] : "";
}

/** Valide et nettoie une URL HTTP(S) (ou strictement HTTPS si `httpsOnly` est activé). */
function sanitizeHttpUrl(rawUrl, { httpsOnly = false } = {}) {
  const clean = String(rawUrl || "").trim();
  if (!clean) return "";
  const pattern = httpsOnly ? /^https:\/\/[^\s"'<>]+$/i : /^https?:\/\/[^\s"'<>]+$/i;
  return pattern.test(clean) ? clean : "";
}

/** Convertit un texte éditable en blocs `<p>` / `<ul>` échappés XSS tout en préservant les balises Brevo. */
function formatBodyTextToHtml(rawText) {
  const normalized = String(rawText || "").replace(/\r\n?/g, "\n").trim();
  if (!normalized) return "";
  return normalized
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
      if (lines.length === 0) return "";
      const isBulletList = lines.every((line) => /^(?:[-*•])\s+/.test(line));
      if (isBulletList) {
        const items = lines
          .map((line) => `<li style="margin:0 0 6px 0;color:#2C1E16;">${escapeHtmlPreservingBrevoTags(line.replace(/^(?:[-*•])\s+/, ""))}</li>`)
          .join("");
        return `<ul style="margin:0 0 16px 0;padding-left:20px;color:#2C1E16;font-size:15px;line-height:1.6;">${items}</ul>`;
      }
      const htmlLines = lines.map((line) => escapeHtmlPreservingBrevoTags(line)).join("<br />");
      return `<p style="margin:0 0 14px 0;color:#2C1E16;font-size:15px;line-height:1.6;">${htmlLines}</p>`;
    })
    .filter(Boolean)
    .join("\n");
}

function buildButtonRow(href, label, { bg, color, border }) {
  const safeHref = escapeHtml(href);
  const safeLabel = escapeHtml(label);
  return [
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 12px auto;">`,
    `<tr><td align="center" style="border-radius:6px;background-color:${bg};border:1px solid ${border};">`,
    `<a href="${safeHref}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;color:${color};text-decoration:none;border-radius:6px;">${safeLabel}</a>`,
    `</td></tr></table>`
  ].join("");
}

/** Construit le HTML complet d'un brouillon de campagne Brevo Diffusion. */
function buildDiffusionCampaignHtml({
  groupName = "",
  bodyText = "",
  videoUrl = "",
  vitrineUrl = "",
  brochureUrl = "",
  primaryCtaLabel = "Voir la vidéo & Demander un devis",
  brochureCtaLabel = "Télécharger la plaquette & fiche technique (PDF)",
  replyToEmail = "",
  phone = "",
  unsubscribeLabel = "Se désinscrire de nos envois de programmation"
} = {}) {
  const safeGroup = escapeHtml(String(groupName || "Notre ensemble").trim());
  const safeVideoUrl = sanitizeHttpUrl(videoUrl);
  const safeVitrineUrl = sanitizeHttpUrl(vitrineUrl);
  const safeBrochureUrl = sanitizeHttpUrl(brochureUrl, { httpsOnly: true });
  const youtubeId = extractYouTubeVideoId(safeVideoUrl);
  const primaryHref = safeVitrineUrl || safeVideoUrl;
  const bodyHtml = formatBodyTextToHtml(bodyText);

  const videoBlock = youtubeId
    ? `<div style="margin:0 0 20px 0;text-align:center;"><a href="${escapeHtml(safeVideoUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;"><img src="https://img.youtube.com/vi/${escapeHtml(youtubeId)}/hqdefault.jpg" alt="${safeGroup}" width="540" style="display:block;width:100%;max-width:540px;height:auto;border:0;border-radius:6px;margin:0 auto;" /></a></div>`
    : "";

  const ctaPrimaryHtml = primaryHref
    ? buildButtonRow(primaryHref, primaryCtaLabel, { bg: "#C85A17", color: "#FFFFFF", border: "#A64810" })
    : "";
  const ctaBrochureHtml = safeBrochureUrl
    ? buildButtonRow(safeBrochureUrl, brochureCtaLabel, { bg: "#FAF6EE", color: "#2C1E16", border: "#C85A17" })
    : "";

  const sigParts = [];
  if (phone && String(phone).trim()) sigParts.push(`Tél. : ${escapeHtml(String(phone).trim())}`);
  if (replyToEmail && String(replyToEmail).trim()) {
    const cleanMail = escapeHtml(String(replyToEmail).trim());
    sigParts.push(`<a href="mailto:${cleanMail}" style="color:#C85A17;text-decoration:underline;">${cleanMail}</a>`);
  }
  if (safeVitrineUrl) {
    const cleanVitrine = escapeHtml(safeVitrineUrl);
    sigParts.push(`<a href="${cleanVitrine}" target="_blank" rel="noopener noreferrer" style="color:#C85A17;text-decoration:underline;">${cleanVitrine}</a>`);
  }

  return [
    `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /><meta name="color-scheme" content="light" /><meta name="supported-color-schemes" content="light" /></head>`,
    `<body style="margin:0;padding:0;background-color:#FAF6EE;font-family:Arial,Helvetica,sans-serif;color:#2C1E16;">`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FAF6EE;color:#2C1E16;padding:24px 12px;">`,
    `<tr><td align="center">`,
    `<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background-color:#FFFFFF;color:#2C1E16;border:1px solid #E5DCCB;border-radius:8px;">`,
    `<tr><td style="padding:24px 28px 14px 28px;border-bottom:2px solid #C85A17;text-align:center;">`,
    `<h1 style="margin:0;font-size:22px;line-height:1.3;color:#2C1E16;letter-spacing:0.5px;">${safeGroup}</h1>`,
    `</td></tr>`,
    `<tr><td style="padding:24px 28px;">`,
    videoBlock,
    bodyHtml,
    `<div style="margin:22px 0 8px 0;text-align:center;">${ctaPrimaryHtml}${ctaBrochureHtml}</div>`,
    `</td></tr>`,
    `<tr><td style="padding:18px 28px;background-color:#FAF6EE;border-top:1px solid #E5DCCB;font-size:13px;line-height:1.6;color:#2C1E16;">`,
    `<strong>${safeGroup}</strong>${sigParts.length ? `<br />${sigParts.join(" &bull; ")}` : ""}`,
    `</td></tr>`,
    `<tr><td style="padding:14px 28px;text-align:center;font-size:11px;line-height:1.5;color:#6B5B4D;">`,
    `<a href="{{ unsubscribe }}" style="color:#6B5B4D;text-decoration:underline;">${escapeHtml(unsubscribeLabel)}</a>`,
    `</td></tr></table></td></tr></table></body></html>`
  ].join("\n");
}

module.exports = {
  BREVO_CONDITIONAL_GREETING_FR,
  BREVO_CONDITIONAL_GREETING_PT,
  extractYouTubeVideoId,
  sanitizeHttpUrl,
  escapeHtmlPreservingBrevoTags,
  formatBodyTextToHtml,
  buildDiffusionCampaignHtml
};
