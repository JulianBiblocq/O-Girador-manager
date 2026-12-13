/**
 * Champs légaux, administratifs et bancaires de l'association (devis, factures, contrats PDF).
 *
 * Centralise la lecture du document `/associations/{groupId}` vers le formulaire de réglages
 * et la construction du sous-objet persisté, avec les alias historiques conservés
 * (`siret`/`rna`, `ribIban`/`iban`, `email`/`emailOfficiel`, etc.).
 */

/**
 * Normalise une saisie optionnelle : chaîne vide si absente, sans espaces superflus.
 *
 * @param {*} value Valeur brute
 * @returns {string} Texte nettoyé
 */
function cleanOptionalText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Convertit le document Firestore de l'association en champs du formulaire de réglages.
 *
 * @param {Object} data Données brutes du document association
 * @returns {Object} Champs légaux et bancaires initialisés pour `formData`
 */
export function mapLegalSettingsFromDoc(data = {}) {
  return {
    nom: data.nom || '',
    shortName: data.shortName || '',
    associationRules: data.associationRules || '',
    structureJuridique: data.structureJuridique || '',
    siret: data.siret || data.rna || '',
    adresseSiegeSocial: data.adresseSiegeSocial || data.adresse || '',
    emailOfficiel: data.emailOfficiel || data.email || '',
    telephone: data.telephone || data.phone || '',
    clauseSpecifique: data.clauseSpecifique || data.legalClause || '',
    signaturePresidentUrl: data.signaturePresidentUrl || '',
    signatureTresorierUrl: data.signatureTresorierUrl || '',
    ribIban: data.ribIban || data.iban || '',
    mentionTVA: data.mentionTVA || '',
    titulaireCompte: data.titulaireCompte || '',
    bic: data.bic || '',
    licenceSpectacle: data.licenceSpectacle || '',
    representantLegalNom: data.representantLegalNom || '',
    representantLegalFonction: data.representantLegalFonction || ''
  };
}

/**
 * Construit le sous-objet légal et bancaire à persister dans `/associations/{groupId}`.
 *
 * @param {Object} formData État du formulaire de réglages
 * @param {Object} [signatureUrls={}] URLs finales des signatures numérisées (`signaturePresidentUrl`, `signatureTresorierUrl`)
 * @returns {Object} Champs prêts pour `setDoc` (alias historiques inclus)
 */
export function buildLegalSettingsPayload(formData = {}, signatureUrls = {}) {
  const adresse = formData.adresseSiegeSocial || formData.adresse || '';
  const email = formData.email || formData.emailOfficiel || formData.publicContactEmail || '';
  const telephone = formData.telephone || formData.phone || '';
  const iban = formData.ribIban || formData.iban || '';
  const clause = formData.clauseSpecifique || formData.legalClause || '';

  return {
    nom: formData.nom || '',
    shortName: formData.shortName || '',
    associationRules: formData.associationRules || '',
    structureJuridique: formData.structureJuridique || '',
    siret: formData.siret || formData.rna || '',
    rna: formData.rna || formData.siret || '',
    adresseSiegeSocial: adresse,
    adresse,
    mentionTVA: formData.mentionTVA || '',
    ribIban: iban,
    iban,
    titulaireCompte: cleanOptionalText(formData.titulaireCompte),
    bic: cleanOptionalText(formData.bic),
    email,
    emailOfficiel: email,
    telephone,
    phone: telephone,
    clauseSpecifique: clause,
    legalClause: clause,
    licenceSpectacle: cleanOptionalText(formData.licenceSpectacle),
    representantLegalNom: cleanOptionalText(formData.representantLegalNom),
    representantLegalFonction: cleanOptionalText(formData.representantLegalFonction),
    signaturePresidentUrl: signatureUrls.signaturePresidentUrl ?? (formData.signaturePresidentUrl || ''),
    signatureTresorierUrl: signatureUrls.signatureTresorierUrl ?? (formData.signatureTresorierUrl || '')
  };
}
