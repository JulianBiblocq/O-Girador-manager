/**
 * Helper adaptatif pour les libellés et exemples légaux de l'association selon son contexte
 * géographique / monétaire (`FR / EUR` : SIRET, RNA, Loi 1901 vs `PT-BR / BRL` : CNPJ, Estatuto).
 */

import { resolveCurrencyCode } from './treasuryMathUtils.js';

/** Détermine si le contexte légal actif relève du Brésil (`BRL` ou langue `pt`). */
export function isBrazilLegalContext(formData = {}, locale = 'fr') {
  const currency = resolveCurrencyCode(formData);
  const lang = String(formData?.defaultLanguage || locale || '').trim().toLowerCase();
  return currency === 'BRL' || lang.startsWith('pt');
}

/** Retourne les libellés et placeholders adaptés au contexte légal (`FR/EUR` vs `PT-BR/BRL`). */
export function resolveAdaptiveLegalLabels(formData = {}, locale = 'fr', t = (k, f) => f || k) {
  const isBr = isBrazilLegalContext(formData, locale);

  return {
    isBr,
    defaultStructure: isBr
      ? t('settings.identity.legalAdaptive.brDefaultStructure', 'Associação Cultural / Estatuto')
      : t('settings.identity.legalAdaptive.frDefaultStructure', 'Association Loi 1901'),
    missingTaxId: isBr
      ? t('settings.identity.legalAdaptive.brMissingTaxId', 'CNPJ não informado')
      : t('settings.identity.legalAdaptive.frMissingTaxId', 'SIRET non renseigné'),
    missingAddress: isBr
      ? t('settings.identity.legalAdaptive.brMissingAddress', 'Sede não informada')
      : t('settings.identity.legalAdaptive.frMissingAddress', 'Siège non renseigné'),
    structurePlaceholder: isBr
      ? t('settings.identity.legalAdaptive.brStructurePlaceholder', 'ex: Associação Cultural sem fins lucrativos (Estatuto)')
      : t('settings.identity.legalInfoAccordion.exAssociationLoi1901'),
    taxIdLabel: isBr
      ? t('settings.identity.legalAdaptive.brTaxIdLabel', 'CNPJ / Registro Estatutário')
      : t('settings.identity.legalInfoAccordion.numeroSiretNRna'),
    taxIdPlaceholder: isBr
      ? t('settings.identity.legalAdaptive.brTaxIdPlaceholder', 'ex: 12.345.678/0001-99')
      : t('settings.identity.legalInfoAccordion.ex84912345600012'),
    addressPlaceholder: isBr
      ? t('settings.identity.legalAdaptive.brAddressPlaceholder', 'ex: Rua das Flores, 120 — Recife / PE')
      : t('settings.identity.legalInfoAccordion.ex12RueDeLa'),
    emailPlaceholder: isBr
      ? t('settings.identity.legalAdaptive.brEmailPlaceholder', 'ex: contato@sua-associacao.org.br')
      : t('settings.identity.legalInfoAccordion.exContactVotreAssociationFr'),
    phonePlaceholder: isBr
      ? t('settings.identity.legalAdaptive.brPhonePlaceholder', 'ex: (81) 99999-0000')
      : t('settings.identity.legalInfoAccordion.ex06123456'),
    licenceLabel: isBr
      ? t('settings.identity.legalAdaptive.brLicenceLabel', 'Registro Cultural / Inscrição Municipal (Opcional)')
      : t('vitrine.admin.general.legalInfoBlock.licenceSpectacle', "Licence d'entrepreneur de spectacles (Optionnel)"),
    licencePlaceholder: isBr
      ? t('settings.identity.legalAdaptive.brLicencePlaceholder', 'ex: Registro Municipal / Ponto de Cultura')
      : t('vitrine.admin.general.legalInfoBlock.exLicenceSpectacle', 'ex: PLATESV-R-2024-001234')
  };
}
