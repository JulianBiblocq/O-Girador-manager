import React from 'react';
import { useTranslation } from '../LanguageContext';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import StudioTextToolbar from './StudioTextToolbar';

/**
 * Carte toujours montée d'édition de la légende du Studio Social (`data-tour="studio-social-caption-editor"`).
 * Affiche la barre Unicode/emojis/lexique et la zone de texte dès qu'un événement ou le mode libre est actif,
 * ou un encart d'attente visible afin que la visite guidée résolve toujours la cible DOM.
 */
export default function StudioCaptionEditorCard({
  isEditorUnlocked = false,
  selectedEvent = null,
  textareaRef,
  publicationText = '',
  onChangeText,
  studioLexique = [],
  studioMentions = [],
  studioEquivalences = [],
  onNavigateToLexique,
  copySuccess = false,
  onCopyText
}) {
  const { t } = useTranslation();

  return (
    <CordelCard
      data-tour="studio-social-caption-editor"
      variant="default"
      useExtremeBorder={true}
      className="p-5 flex flex-col gap-2"
    >
      <div className="flex justify-between items-center">
        <span className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
          📝 {t('studio.communication.texteDeLaPublication')}
        </span>
        {isEditorUnlocked && selectedEvent?.statutPublication && (
          <span className="text-[9.5px] font-bold text-cordel-master-dark/70">
            {t('studio.communication.statut')}{' '}
            <strong className="text-encre-noire capitalize">
              {selectedEvent.statutPublication.replace('_', ' ')}
            </strong>
          </span>
        )}
      </div>

      {isEditorUnlocked ? (
        <>
          <StudioTextToolbar
            textareaRef={textareaRef}
            text={publicationText}
            onChange={onChangeText}
            lexique={studioLexique}
            mentions={studioMentions}
            equivalences={studioEquivalences}
            onNavigateToLexique={onNavigateToLexique}
          />

          <textarea
            ref={textareaRef}
            value={publicationText}
            onChange={(e) => onChangeText(e.target.value)}
            rows={7}
            placeholder={t('studio.communication.redigezOuPersonnalisezVotreLegende')}
            className="theme-input w-full font-mono text-xs p-3 leading-relaxed border border-encre-noire bg-cordel-bg-light rounded-b -mt-2"
          />

          <div className="flex justify-end">
            <CordelButton
              variant="ocre"
              onClick={onCopyText}
              className="text-xs px-4 py-2 flex items-center gap-1.5"
            >
              📋 {copySuccess ? (t('studioSocial.copySuccess') || 'Copié !') : (t('studioSocial.copyBtn') || 'Copier le texte')}
            </CordelButton>
          </div>
        </>
      ) : (
        <div className="p-4 border-2 border-dashed border-cordel-master-dark/30 rounded bg-cordel-bg/60 text-xs font-semibold text-cordel-master-dark/80 text-center">
          {t('studio.communication.veuillezSelectionnerUnEvenementPour')}
        </div>
      )}
    </CordelCard>
  );
}
