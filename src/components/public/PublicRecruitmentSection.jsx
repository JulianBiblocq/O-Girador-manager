import React from 'react';
import PublicRichText from './PublicRichText';
import PublicFormuleCard from './PublicFormuleCard';
import PublicFormuleDetailModal from './PublicFormuleDetailModal';
import { XiloMegaphone } from '../XiloIcons';
import { useTranslation } from '../LanguageContext';
import { useTerminologyContext } from '../TerminologyContext';
import { hasAssociationDanceSection } from '../../utils/associationSectionsHelper';
import { getDefaultPublicFormules } from '../../utils/recruitmentFormulesDefaults';
import { DEFAULT_VITRINE_TEXTS } from '../../constants/associationPublicThemeDefaults';
import { resolveVitrineText } from '../../utils/vitrineUniverseDefaults';

/**
 * Composant de la Section Publique de Recrutement & Formules d'Adhésion (`Mostrador`).
 * Fonctionne 100 % en mode anonyme (`auth.currentUser === null`) en lisant directement
 * la devise et l'univers depuis le document public `publicTheme`.
 */
export default function PublicRecruitmentSection({ publicTheme }) {
  const { t } = useTranslation();
  const { hasDanceSection } = useTerminologyContext();
  const showDance = publicTheme?.hasDanceSection !== undefined || publicTheme?.universeId !== undefined
    ? hasAssociationDanceSection(publicTheme)
    : hasDanceSection;
  const [selectedFormuleModal, setSelectedFormuleModal] = React.useState(null);

  if (publicTheme?.afficherRecrutement === false) {
    return null;
  }

  const assocCurrency = publicTheme?.currency || publicTheme?.devise || 'EUR';
  const vitrineTexts = publicTheme?.vitrineTexts || {};
  const badgeRecrutement = resolveVitrineText(
    vitrineTexts.badgeRecrutement,
    DEFAULT_VITRINE_TEXTS.badgeRecrutement,
    t('vitrine.public.defaultBadgeRecrutement')
  );
  const title = resolveVitrineText(
    vitrineTexts.titreRecrutement || publicTheme?.titreRecrutement,
    DEFAULT_VITRINE_TEXTS.titreRecrutement,
    t('vitrine.public.defaultTitreRecrutement')
  );
  const text = resolveVitrineText(
    vitrineTexts.accrocheRecrutement || publicTheme?.texteRecrutement,
    DEFAULT_VITRINE_TEXTS.accrocheRecrutement,
    t('vitrine.public.defaultAccrocheRecrutement')
  );
  const configuredLink = publicTheme?.lienRecrutement?.trim() || '';
  const contactEmail = publicTheme?.publicContactEmail?.trim() || publicTheme?.officialEmail?.trim() || '';
  const showRecrutementCtaIcon = publicTheme?.showRecrutementCtaIcon !== false;
  const activerHelloAssoRecrutement = publicTheme?.activerHelloAssoRecrutement !== false;
  const mailSubject = encodeURIComponent(t('vitrine.public.recruitmentMailSubject'));

  let effectiveLink = configuredLink
    ? configuredLink
    : (contactEmail ? `mailto:${contactEmail}?subject=${mailSubject}` : '#recrutement');

  const isHelloAssoLink = effectiveLink.toLowerCase().includes('helloasso');
  if (!activerHelloAssoRecrutement && isHelloAssoLink) {
    effectiveLink = contactEmail ? `mailto:${contactEmail}?subject=${mailSubject}` : '';
  }

  const rawButtonText = publicTheme?.texteBoutonRecrutement?.trim() || '';
  let buttonText = resolveVitrineText(rawButtonText, "S'inscrire sur HelloAsso", t('vitrine.public.recruitmentHelloAssoCta'));
  if (!rawButtonText || (!activerHelloAssoRecrutement && rawButtonText.toLowerCase().includes('helloasso'))) {
    buttonText = contactEmail
      ? t('vitrine.public.recruitmentContactSignupCta')
      : t('vitrine.public.recruitmentJoinAssocCta');
  }

  const hasConfiguredFormules = Array.isArray(publicTheme?.formulesRecrutement) && publicTheme.formulesRecrutement.length > 0;
  const universeId = publicTheme?.universeId || publicTheme?.universe || '';
  const formules = hasConfiguredFormules ? publicTheme.formulesRecrutement : getDefaultPublicFormules(showDance, t, universeId);

  return (
    <section
      id="recrutement"
      className="py-16 sm:py-20 border-b border-stone-200/60 relative overflow-hidden transition-all duration-300"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--public-primary, #8B2A1A) 5%, var(--public-bg, #F4ECD8) 95%)'
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-8 flex flex-col gap-12 text-left">
        {/* En-tête de section */}
        <div className="flex flex-col items-center text-center gap-4">
          <span
            className="text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full text-white shadow-xs flex items-center gap-2"
            style={{
              backgroundColor: 'var(--public-primary, #8B2A1A)',
              fontFamily: 'var(--public-font-heading, sans-serif)'
            }}
          >
            <span className="bg-[#faf6ee] text-cordel-wood p-0.5 rounded-full flex items-center justify-center shrink-0">
              <XiloMegaphone size={13} className="text-cordel-wood" />
            </span>
            <span>{badgeRecrutement}</span>
          </span>

          <h2
            className="text-3xl sm:text-5xl font-extrabold tracking-tight max-w-3xl leading-tight uppercase"
            style={{
              fontFamily: 'var(--public-font-heading, sans-serif)',
              color: 'var(--public-primary, #8B2A1A)'
            }}
          >
            {title}
          </h2>

          <div
            className="w-20 h-1 rounded-full opacity-80"
            style={{ backgroundColor: 'var(--public-secondary, #15803D)' }}
          />

          {text && (
            <PublicRichText
              content={text}
              className="text-base sm:text-lg text-stone-700 max-w-3xl leading-relaxed font-medium mt-2"
              style={{ fontFamily: 'var(--public-font-body, sans-serif)' }}
            />
          )}
        </div>

        {/* Grille des formules */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {formules.map((formule, idx) => (
            <PublicFormuleCard
              key={formule.id || idx}
              formule={formule}
              currency={assocCurrency}
              onSelect={setSelectedFormuleModal}
            />
          ))}
        </div>

        {/* Bouton d'action principal */}
        {effectiveLink && (
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <a
              href={effectiveLink}
              target={effectiveLink.startsWith('http') ? '_blank' : '_self'}
              rel={effectiveLink.startsWith('http') ? 'noopener noreferrer' : undefined}
              className="inline-flex items-center justify-center gap-3 px-8 py-4 text-base font-bold uppercase tracking-wider text-white rounded-xl shadow-xl hover:brightness-110 active:scale-95 transition-all cursor-pointer border border-white/20"
              style={{
                backgroundColor: 'var(--public-btn-bg, var(--public-primary, #8B2A1A))',
                color: 'var(--public-btn-text, #FFFFFF)',
                fontFamily: 'var(--public-font-heading, sans-serif)'
              }}
            >
              <span>{buttonText}</span>
              {showRecrutementCtaIcon && <span className="text-xl leading-none">↗</span>}
            </a>
          </div>
        )}
      </div>

      <PublicFormuleDetailModal
        formule={selectedFormuleModal}
        configuredLink={configuredLink}
        contactEmail={contactEmail}
        activerHelloAssoRecrutement={activerHelloAssoRecrutement}
        currency={assocCurrency}
        onClose={() => setSelectedFormuleModal(null)}
      />
    </section>
  );
}
