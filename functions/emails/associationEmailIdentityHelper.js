/**
 * Résolution de l'identité d'expéditeur e-mail SaaS par association
 * (`associations/{groupId}` et `private_settings/credentials`) et hygiène des clés Brevo.
 */

const DEFAULT_SENDER_EMAIL = "contact@o-girador.com";

/**
 * Nettoie une clé API Brevo (suppression des espaces et retours à la ligne).
 *
 * @param {string} rawKey Clé brute issue d'un secret ou de Firestore
 * @returns {string} Clé trimmée
 */
function normalizeBrevoApiKey(rawKey) {
  return String(rawKey || "").trim();
}

/**
 * Détecte une clé de relais SMTP Brevo (`xsmtpsib-`) configurée par erreur
 * à la place d'une clé API REST v3 (`xkeysib-`).
 *
 * @param {string} apiKey Clé nettoyée
 * @returns {boolean} true si la clé est une clé SMTP incompatible REST v3
 */
function isSmtpRelayKey(apiKey) {
  return /^xsmtpsib-/i.test(normalizeBrevoApiKey(apiKey));
}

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
        smtpPassword = String(credsData.smtpPassword || "").trim();
        emailProviderApiKey = normalizeBrevoApiKey(credsData.emailProviderApiKey);
        if (isSmtpRelayKey(emailProviderApiKey)) {
          console.warn(
            `resolveAssociationEmailIdentity - Clé SMTP (xsmtpsib-) détectée dans emailProviderApiKey pour "${groupId}" au lieu d'une clé API REST v3 (xkeysib-).`
          );
        }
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

module.exports = {
  DEFAULT_SENDER_EMAIL,
  normalizeBrevoApiKey,
  isSmtpRelayKey,
  resolveAssociationEmailIdentity
};
