import React from 'react';
import { useTranslation } from '../LanguageContext';
import { DEFAULT_VITRINE_TEXTS } from '../../constants/associationPublicThemeDefaults';
import { resolveVitrineText } from '../../utils/vitrineUniverseDefaults';

/**
 * Composant de l'Espace Pro & Organisateurs sur la Vitrine Publique (`Mostrador`).
 * Affiche jusqu'à 4 boutons de téléchargement (Dossier, Fiche Technique, Plan de Scène, Kit Presse).
 */
export default function PublicProDocsSection({ publicTheme }) {
  const { t } = useTranslation();

  if (!publicTheme || publicTheme.afficherEspacePro === false) return null;

  const dossierPresentationUrl = publicTheme.dossierPresentationUrl || publicTheme.dossierProPdfUrl || '';
  const ficheTechniqueUrl = publicTheme.ficheTechniqueUrl || '';
  const planSceneUrl = publicTheme.planSceneUrl || '';
  const kitPresseUrl = publicTheme.kitPresseUrl || '';

  if (!dossierPresentationUrl && !ficheTechniqueUrl && !planSceneUrl && !kitPresseUrl) {
    return null;
  }

  const vitrineTexts = publicTheme.vitrineTexts || {};
  const titreProDocs = resolveVitrineText(
    vitrineTexts.titreProDocs,
    DEFAULT_VITRINE_TEXTS.titreProDocs,
    t('vitrine.public.defaultTitreProDocs')
  );
  const accrocheProDocs = resolveVitrineText(
    vitrineTexts.accrocheProDocs,
    DEFAULT_VITRINE_TEXTS.accrocheProDocs,
    t('vitrine.public.defaultAccrocheProDocs')
  );

  const buttonsConfig = [
    {
      url: dossierPresentationUrl,
      label: `📥 ${resolveVitrineText(vitrineTexts.labelDossierPresentation, DEFAULT_VITRINE_TEXTS.labelDossierPresentation, t('vitrine.public.defaultLabelDossierPresentation'))}`,
      title: t('vitrine.public.proDocsPresentationTitle')
    },
    {
      url: ficheTechniqueUrl,
      label: `📥 ${resolveVitrineText(vitrineTexts.labelFicheTechnique, DEFAULT_VITRINE_TEXTS.labelFicheTechnique, t('vitrine.public.defaultLabelFicheTechnique'))}`,
      title: t('vitrine.public.proDocsTechSheetTitle')
    },
    {
      url: planSceneUrl,
      label: `📥 ${resolveVitrineText(vitrineTexts.labelPlanScene, DEFAULT_VITRINE_TEXTS.labelPlanScene, t('vitrine.public.defaultLabelPlanScene'))}`,
      title: t('vitrine.public.proDocsStagePlotTitle')
    },
    {
      url: kitPresseUrl,
      label: `📥 ${resolveVitrineText(vitrineTexts.labelKitPresse, DEFAULT_VITRINE_TEXTS.labelKitPresse, t('vitrine.public.defaultLabelKitPresse'))}`,
      title: t('vitrine.public.proDocsPressKitTitle')
    }
  ];

  return (
    <div className="bg-stone-50/90 rounded-2xl border-2 border-stone-200/90 p-6 sm:p-8 shadow-sm flex flex-col gap-6 w-full">
      <div className="flex flex-col gap-1 border-b border-stone-200 pb-3">
        <h4
          className="text-lg sm:text-xl font-extrabold uppercase tracking-tight flex items-center gap-2"
          style={{
            fontFamily: 'var(--public-font-heading, sans-serif)',
            color: 'var(--public-primary, #8B2A1A)'
          }}
        >
          <span>📂 {titreProDocs}</span>
        </h4>
        <p
          className="text-xs sm:text-sm text-stone-600 font-medium"
          style={{ fontFamily: 'var(--public-font-body, sans-serif)' }}
        >
          {accrocheProDocs}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {buttonsConfig.map((btn, index) => {
          if (!btn.url) return null;

          return (
            <a
              key={index}
              href={btn.url}
              target="_blank"
              rel="noopener noreferrer"
              title={btn.title}
              className="w-full py-3.5 px-4 text-xs sm:text-sm font-bold uppercase tracking-wider rounded-xl border-2 border-stone-800 text-stone-900 bg-white hover:bg-stone-100 transition-all text-center flex items-center justify-center gap-2 shadow-xs hover:shadow-md active:scale-95 cursor-pointer"
              style={{ fontFamily: 'var(--public-font-heading, sans-serif)' }}
            >
              <span>{btn.label}</span>
              <span className="text-stone-400 font-normal">↗</span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
