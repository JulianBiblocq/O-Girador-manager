/**
 * Service d'envoi d'e-mails transactionnels via l'API Brevo v3
 * avec blindage des clés API et repli optionnel vers la plateforme O Girador.
 */

const {
  DEFAULT_SENDER_EMAIL,
  normalizeBrevoApiKey,
  isSmtpRelayKey,
  resolveAssociationEmailIdentity
} = require("./associationEmailIdentityHelper");

const FALLBACK_TRIGGER_STATUSES = new Set([400, 401, 403]);

/**
 * Envoie un e-mail transactionnel via l'API v3 de Brevo.
 *
 * @param {Object} params Paramètres de l'e-mail
 * @returns {Promise<{ok: boolean, status: number, messageId?: string, error?: string, raw?: Object}>}
 */
async function sendBrevoTransactionalEmail({
  apiKey,
  sender,
  replyTo,
  to,
  subject,
  htmlContent,
  textContent,
  attachment
}) {
  const cleanApiKey = normalizeBrevoApiKey(apiKey);
  if (!cleanApiKey) {
    return {
      ok: false,
      status: 400,
      error: "Clé API Brevo absente.",
      raw: {}
    };
  }
  if (isSmtpRelayKey(cleanApiKey)) {
    console.warn("sendBrevoTransactionalEmail - Clé SMTP (xsmtpsib-) rejetée avant appel API REST v3.");
    return {
      ok: false,
      status: 401,
      error: "Clé SMTP Brevo (xsmtpsib-) incompatible avec l'API REST v3 (clé xkeysib- requise).",
      raw: { code: "invalid_smtp_key_prefix" }
    };
  }

  const payload = {
    sender: {
      name: sender?.name || "O GIRADOR",
      email: sender?.email || DEFAULT_SENDER_EMAIL
    },
    to: Array.isArray(to) ? to : [{ email: to }],
    subject,
    htmlContent
  };

  if (replyTo?.email) {
    payload.replyTo = {
      name: replyTo.name || payload.sender.name,
      email: replyTo.email
    };
  }
  if (textContent) {
    payload.textContent = textContent;
  }
  // Brevo rejette la requête si 'attachment' est un tableau vide
  if (Array.isArray(attachment) && attachment.length > 0) {
    payload.attachment = attachment;
  }

  const brevoRes = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": cleanApiKey
    },
    body: JSON.stringify(payload)
  });

  const raw = await brevoRes.json().catch(() => ({}));
  if (brevoRes.ok) {
    return { ok: true, status: brevoRes.status, messageId: raw.messageId, raw };
  }
  return {
    ok: false,
    status: brevoRes.status,
    error: raw.message || "Erreur Brevo",
    raw
  };
}

/**
 * Envoie un e-mail transactionnel pour le compte d'une association via Brevo.
 * En mode `custom`, si `fallbackToPlatform: true` est activé et que l'envoi échoue
 * (clé SMTP invalide ou HTTP 400/401/403), bascule automatiquement sur la clé plateforme
 * `BREVO_API_KEY` et `contact@o-girador.com` en conservant le `replyTo` de l'association.
 *
 * @param {FirebaseFirestore.Firestore} db Instance Firestore Admin
 * @param {Object} params Paramètres d'envoi
 * @returns {Promise<{ok: boolean, status: number, messageId?: string, error?: string, identity: Object, usedPlatformFallback?: boolean}>}
 */
async function sendEmailForAssociation(db, {
  groupId,
  defaultBrevoApiKey,
  to,
  subject,
  htmlContent,
  textContent,
  sender,
  replyTo,
  attachment,
  fallbackToPlatform = false
}) {
  const identity = await resolveAssociationEmailIdentity(db, groupId, { sender, replyTo });
  const cleanPlatformKey = normalizeBrevoApiKey(defaultBrevoApiKey);
  const cleanCustomKey = normalizeBrevoApiKey(identity.emailProviderApiKey);
  const useCustomBrevo =
    identity.deliveryMode === "custom" &&
    identity.connectionType === "api" &&
    identity.apiProvider === "brevo" &&
    Boolean(cleanCustomKey);

  const sendViaPlatform = async () => sendBrevoTransactionalEmail({
    apiKey: cleanPlatformKey,
    sender: { name: identity.emailSenderName, email: DEFAULT_SENDER_EMAIL },
    replyTo: { name: identity.emailSenderName, email: identity.emailReplyTo },
    to,
    subject,
    htmlContent,
    textContent,
    attachment
  });

  if (useCustomBrevo) {
    if (isSmtpRelayKey(cleanCustomKey)) {
      console.warn(
        `sendEmailForAssociation - Clé custom SMTP (xsmtpsib-) invalide pour "${groupId || "inconnu"}".`
      );
      if (fallbackToPlatform && cleanPlatformKey) {
        console.warn("sendEmailForAssociation - Repli automatique vers la clé plateforme O Girador.");
        const fallbackResult = await sendViaPlatform();
        return { ...fallbackResult, identity, usedPlatformFallback: true };
      }
      return {
        ok: false,
        status: 401,
        error: "Clé SMTP Brevo (xsmtpsib-) incompatible avec l'API REST v3.",
        raw: { code: "invalid_smtp_key_prefix" },
        identity,
        usedPlatformFallback: false
      };
    }

    const customResult = await sendBrevoTransactionalEmail({
      apiKey: cleanCustomKey,
      sender: { name: identity.emailSenderName, email: identity.emailReplyTo },
      replyTo: { name: identity.emailSenderName, email: identity.emailReplyTo },
      to,
      subject,
      htmlContent,
      textContent,
      attachment
    });

    if (
      !customResult.ok &&
      fallbackToPlatform &&
      cleanPlatformKey &&
      FALLBACK_TRIGGER_STATUSES.has(customResult.status)
    ) {
      console.warn(
        `sendEmailForAssociation - Échec custom Brevo (HTTP ${customResult.status}) pour "${groupId || "inconnu"}", repli automatique vers O Girador.`,
        customResult.error
      );
      const fallbackResult = await sendViaPlatform();
      return { ...fallbackResult, identity, usedPlatformFallback: true };
    }

    return { ...customResult, identity, usedPlatformFallback: false };
  }

  const platformResult = await sendViaPlatform();
  return { ...platformResult, identity, usedPlatformFallback: false };
}

module.exports = {
  DEFAULT_SENDER_EMAIL,
  normalizeBrevoApiKey,
  isSmtpRelayKey,
  resolveAssociationEmailIdentity,
  sendBrevoTransactionalEmail,
  sendEmailForAssociation
};
