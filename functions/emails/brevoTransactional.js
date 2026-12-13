/**
 * Service d'envoi d'e-mails transactionnels via l'API Brevo v3
 * et résolution de l'identité d'expéditeur SaaS par association.
 */

const DEFAULT_SENDER_EMAIL = "contact@o-girador.com";

/**
 * Lit la configuration d'expédition d'e-mails de l'association dans Firestore
 * (`associations/{groupId}` et `private_settings/credentials`).
 *
 * @param {FirebaseFirestore.Firestore} db Instance Firestore Admin
 * @param {string} [groupId] Identifiant de l'association
 * @param {Object} [overrides] Surcharges fournies par la requête
 * @returns {Promise<Object>} Configuration résolue (expéditeur, replyTo, mode, SMTP/Brevo)
 */
async function resolveAssociationEmailIdentity(db, groupId, overrides = {}) {
  const { sender, replyTo, deliveryConfig } = overrides;

  let emailSenderName = sender?.name || "O GIRADOR";
  let emailReplyTo = replyTo?.email || DEFAULT_SENDER_EMAIL;
  let finalDeliveryMode = deliveryConfig?.deliveryMode || "ogirador";
  let finalConnectionType = deliveryConfig?.connectionType || "api";
  let finalApiProvider = deliveryConfig?.apiProvider || "brevo";
  let smtpPassword = "";
  let emailProviderApiKey = "";
  let smtpHost = deliveryConfig?.smtpHost || "";
  let smtpPort = deliveryConfig?.smtpPort || 587;
  let smtpUser = deliveryConfig?.smtpUser || "";
  let smtpSecure = deliveryConfig?.smtpSecure || "tls";

  if (groupId && db) {
    try {
      const assocDoc = await db.collection("associations").doc(groupId).get();
      if (assocDoc.exists) {
        const assocData = assocDoc.data() || {};
        if (assocData.emailSenderName) {
          emailSenderName = assocData.emailSenderName;
        } else if (assocData.nom) {
          emailSenderName = assocData.nom;
        }

        if (assocData.emailReplyTo) {
          emailReplyTo = assocData.emailReplyTo;
        } else if (assocData.email) {
          emailReplyTo = assocData.email;
        }

        if (assocData.emailDeliveryMode) finalDeliveryMode = assocData.emailDeliveryMode;
        if (assocData.emailConnectionType) finalConnectionType = assocData.emailConnectionType;
        if (assocData.emailApiProvider) finalApiProvider = assocData.emailApiProvider;
        if (assocData.smtpHost) smtpHost = assocData.smtpHost;
        if (assocData.smtpPort) smtpPort = assocData.smtpPort;
        if (assocData.smtpUser) smtpUser = assocData.smtpUser;
        if (assocData.smtpSecure) smtpSecure = assocData.smtpSecure;
      }

      const credsDoc = await db
        .collection("associations")
        .doc(groupId)
        .collection("private_settings")
        .doc("credentials")
        .get();
      if (credsDoc.exists) {
        const credsData = credsDoc.data() || {};
        smtpPassword = credsData.smtpPassword || "";
        emailProviderApiKey = credsData.emailProviderApiKey || "";
      }
    } catch (dbErr) {
      console.warn("resolveAssociationEmailIdentity - Erreur lecture Firestore :", dbErr.message);
    }
  }

  return {
    emailSenderName,
    emailReplyTo,
    deliveryMode: finalDeliveryMode,
    connectionType: finalConnectionType,
    apiProvider: finalApiProvider,
    smtpHost,
    smtpPort,
    smtpUser,
    smtpSecure,
    smtpPassword,
    emailProviderApiKey
  };
}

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
      "api-key": apiKey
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
 * Envoie un e-mail transactionnel pour le compte d'une association via Brevo
 * (en utilisant la clé dédiée de l'association si configurée, sinon la clé centrale O Girador).
 *
 * @param {FirebaseFirestore.Firestore} db Instance Firestore Admin
 * @param {Object} params Paramètres d'envoi
 * @returns {Promise<{ok: boolean, status: number, messageId?: string, error?: string, identity: Object}>}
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
  attachment
}) {
  const identity = await resolveAssociationEmailIdentity(db, groupId, { sender, replyTo });
  const useCustomBrevo =
    identity.deliveryMode === "custom" &&
    identity.connectionType === "api" &&
    identity.apiProvider === "brevo" &&
    Boolean(identity.emailProviderApiKey);

  const apiKey = useCustomBrevo ? identity.emailProviderApiKey : defaultBrevoApiKey;
  const senderEmail = useCustomBrevo ? identity.emailReplyTo : DEFAULT_SENDER_EMAIL;

  const result = await sendBrevoTransactionalEmail({
    apiKey,
    sender: { name: identity.emailSenderName, email: senderEmail },
    replyTo: { name: identity.emailSenderName, email: identity.emailReplyTo },
    to,
    subject,
    htmlContent,
    textContent,
    attachment
  });

  return { ...result, identity };
}

module.exports = {
  DEFAULT_SENDER_EMAIL,
  resolveAssociationEmailIdentity,
  sendBrevoTransactionalEmail,
  sendEmailForAssociation
};
