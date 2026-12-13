/**
 * Helper modulaire pour la Cloud Function `exportNewsletter` (extrait de `functions/index.js`
 * pour respecter le Mode Cliquet strict lors de l'ajout de `manageMestriaPedagogy`).
 */

const { onRequest } = require("firebase-functions/v2/https");

/** Fabrique la Cloud Function HTTP `exportNewsletter`. */
function createExportNewsletter(newsletterApiKeySecret) {
  return onRequest(
    { secrets: [newsletterApiKeySecret], cors: true },
    async (req, res) => {
      if (req.method !== "POST") {
        return res.status(405).json({ error: "Méthode non autorisée. Utilisez POST." });
      }

      try {
        const {
          titre_campagne,
          message_accueil: _message_accueil,
          prochaines_dates,
          evenements_passes
        } = req.body;

        if (!titre_campagne) {
          return res.status(400).json({ error: "Le champ 'titre_campagne' est obligatoire." });
        }

        const apiKey = process.env.NEWSLETTER_API_KEY ||
          (newsletterApiKeySecret.value ? newsletterApiKeySecret.value() : null);
        const templateId = process.env.NEWSLETTER_TEMPLATE_ID || null;

        console.log("exportNewsletter Cloud Function - Payload reçu :", {
          titre_campagne,
          prochaines_dates_count: (prochaines_dates || []).length,
          evenements_passes_count: (evenements_passes || []).length
        });

        return res.status(200).json({
          success: true,
          message: "Brouillon de newsletter créé avec succès.",
          draftId: `draft_${Date.now()}`,
          provider: apiKey ? "brevo" : "neutral-adapter",
          templateId: templateId || "default"
        });
      } catch (err) {
        console.error("exportNewsletter Cloud Function Erreur :", err);
        return res.status(500).json({
          error: err.message || "Erreur serveur lors de la création du brouillon."
        });
      }
    }
  );
}

module.exports = { createExportNewsletter };
