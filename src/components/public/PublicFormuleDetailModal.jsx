import React from 'react';
import PublicRichText from './PublicRichText';
import { useTranslation } from '../LanguageContext';
import { resolvePublicFormuleTarifLabel } from '../../utils/vitrineUniverseDefaults';
import { resolveLocalizedField } from '../../utils/publicLocalizedTextHelper';

/**
 * Modale détaillée « En savoir plus » d'une formule d'adhésion sur `Mostrador`.
 * Extrait de `PublicRecruitmentSection.jsx` (mode cliquet & accès 100 % anonyme).
 */
export default function PublicFormuleDetailModal({
  formule,
  configuredLink = '',
  contactEmail = '',
  activerHelloAssoRecrutement = true,
  currency = 'EUR',
  onClose
}) {
  const { t, locale } = useTranslation();

  if (!formule) return null;

  const fTitle = resolveLocalizedField(formule, 'titre', locale);
  const fDesc = resolveLocalizedField(formule, 'description', locale);
  const fDetailedDesc = resolveLocalizedField(formule, 'descriptionDetaillee', locale);
  const fAvantages = resolveLocalizedField(formule, 'avantages', locale);
  const formattedTarif = resolvePublicFormuleTarifLabel(resolveLocalizedField(formule, 'tarif', locale), { currency, locale });
  const modalImg = formule.modalImageUrl || formule.backgroundImageUrl || formule.imageUrl;
  const formulaLink = formule.lienHelloAsso?.trim() || formule.lien?.trim() || configuredLink;
  const formulaIsHelloAsso = formulaLink.toLowerCase().includes('helloasso');
  const canShowLink = Boolean(formulaLink && (!formulaIsHelloAsso || activerHelloAssoRecrutement));
  const modalBtnLabel = formulaIsHelloAsso
    ? t('vitrine.public.recruitmentHelloAssoCta')
    : t('vitrine.public.recruitmentOnlineSignupCta');
  const mailSubject = encodeURIComponent(`${t('vitrine.public.recruitmentMailSubjectPrefix')} - ${fTitle || ''}`);

  return (
    <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-fade-in select-none">
      <div
        className="w-full max-w-2xl bg-[#FAF6EE] text-stone-900 border-2 border-stone-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden relative"
        style={{ fontFamily: 'var(--public-font-body, sans-serif)' }}
      >
        {/* En-tête de la modale */}
        <div className="p-5 sm:p-6 bg-white border-b-2 border-stone-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{formule.icone || '🥁'}</span>
            <div className="flex flex-col text-left">
              <h3
                className="text-xl sm:text-2xl font-black uppercase tracking-tight text-stone-900"
                style={{ fontFamily: 'var(--public-font-heading, sans-serif)' }}
              >
                {fTitle}
              </h3>
              {formattedTarif && (
                <span className="text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-300 shrink-0 w-fit">
                  {formattedTarif}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="w-9 h-9 rounded-full bg-stone-200 hover:bg-stone-300 text-stone-800 font-black text-base flex items-center justify-center transition-all cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Corps défilant */}
        <div className="p-5 sm:p-7 flex flex-col gap-6 overflow-y-auto text-left">
          {modalImg && (
            <div className="relative w-full max-h-72 rounded-xl overflow-hidden border-2 border-stone-300 shadow-md bg-stone-900">
              <img src={modalImg} alt={fTitle} className="w-full h-full object-cover max-h-72" />
            </div>
          )}

          {fDesc && (
            <div className="flex flex-col gap-1.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                {t('vitrine.public.formuleOverviewTitle')}
              </h4>
              <PublicRichText
                content={fDesc}
                className="text-sm sm:text-base font-semibold leading-relaxed text-stone-800"
              />
            </div>
          )}

          {fDetailedDesc && (
            <div className="flex flex-col gap-1.5 p-4 bg-white border border-stone-300 rounded-xl shadow-xs">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 border-b border-dashed border-stone-200 pb-1 flex items-center gap-1.5">
                <span>📑 {t('vitrine.public.formuleDetailsTitle')}</span>
              </h4>
              <PublicRichText
                content={fDetailedDesc}
                className="text-xs sm:text-sm text-stone-700 leading-relaxed pt-1"
              />
            </div>
          )}

          {Array.isArray(fAvantages) && fAvantages.length > 0 && (
            <div className="flex flex-col gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                {t('vitrine.public.formuleIncludedTitle')}
              </h4>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {fAvantages.map((av, aIdx) => (
                  <li key={aIdx} className="text-xs sm:text-sm font-medium text-stone-800 flex items-start gap-2 bg-white p-2.5 rounded-lg border border-stone-200 shadow-2xs">
                    <span className="text-emerald-700 font-black text-sm">✓</span>
                    <span>{av}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Pied de modale */}
        <div className="p-4 sm:p-5 bg-white border-t-2 border-stone-800 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-stone-700 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-lg transition-all cursor-pointer"
          >
            {t('common.close')}
          </button>

          {canShowLink ? (
            <a
              href={formulaLink}
              target={formulaLink.startsWith('http') ? '_blank' : '_self'}
              rel={formulaLink.startsWith('http') ? 'noopener noreferrer' : undefined}
              className="px-6 py-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
            >
              <span>{modalBtnLabel}</span>
              <span>↗</span>
            </a>
          ) : (
            <a
              href={contactEmail ? `mailto:${contactEmail}?subject=${mailSubject}` : '#recrutement'}
              onClick={() => {
                if (!contactEmail) onClose();
              }}
              className="px-6 py-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-white bg-amber-800 hover:bg-amber-900 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
            >
              <span>
                {contactEmail
                  ? t('vitrine.public.recruitmentTrialContactCta')
                  : t('vitrine.public.recruitmentCloseContactCta')}
              </span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
