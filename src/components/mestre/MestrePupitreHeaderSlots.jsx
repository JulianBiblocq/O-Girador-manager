// Slots d'en-tête Mestre du pupitre Répertoire : badges de diagnostic vivants et barre d'actions.
import React from 'react';
import RepertoirePieceStatusSelector from './RepertoirePieceStatusSelector';
import { useTranslation } from '../LanguageContext';

const BADGE_BASE =
  'inline-flex items-center gap-1 px-2 py-0.5 text-[9.5px] font-black uppercase rounded border bg-cordel-bg text-encre-noire';
const ACTION_BTN =
  'px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded border-2 transition-all cursor-pointer inline-flex items-center gap-1 shadow-[1.5px_1.5px_0px_0px_var(--cordel-shadow-color)] active:translate-y-0.5 disabled:opacity-50 select-none';

/**
 * Badges compacts de diagnostic des liaisons vivantes (slot `pupitreMetaBadgesSlot`).
 */
export function MestrePupitreMetaBadges({ piece }) {
  const { t } = useTranslation();
  if (!piece) return null;

  const isPreset = piece.preset?._collection === 'presets' || piece.sequenceurType === 'presets';
  const isSection = piece.sequenceurType === 'sections';
  const seqLabel = isPreset
    ? t('mestre.repertoire.presetLiveBadge')
    : isSection
      ? t('mestre.repertoire.sequenceBadge')
      : t('mestre.repertoire.sequencerBadge');
  const audioOrigin = piece.preset?.audioUrl
    ? t('mestre.repertoire.directSequencer')
    : piece.activeToada?.audioUrl
      ? t('mestre.repertoire.directToada')
      : '';
  const hasAnySignal =
    Array.isArray(piece.activeSinaisDoMestre) && piece.activeSinaisDoMestre.length > 0;
  const isAutonomous =
    !piece.hasSequencer &&
    !piece.hasAudio &&
    !piece.hasTablature &&
    !piece.hasToada &&
    !piece.hasChoreography &&
    !piece.hasCulture &&
    !hasAnySignal;

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {piece.hasSequencer && (
        <span className={`${BADGE_BASE} border-[var(--color-cordel-ocre)]/60`}>
          <span>🥁</span>
          <span>{seqLabel}</span>
        </span>
      )}

      {piece.hasAudio && (
        <span className={`${BADGE_BASE} border-cordel-wood/50`}>
          <span>🎵</span>
          <span>{t('mestre.repertoire.badgeAudio')}</span>
          {audioOrigin && <span className="normal-case font-bold opacity-75">({audioOrigin})</span>}
        </span>
      )}

      {piece.hasTablature && (
        <span className={`${BADGE_BASE} border-encre-noire/30`}>
          <span>📄</span>
          <span>{t('mestre.repertoire.tablatureVivante')}</span>
        </span>
      )}

      {isAutonomous && (
        <span className="text-[10px] italic font-bold text-encre-noire/65">
          {t('mestre.repertoire.autonomousBadge')}
        </span>
      )}
    </div>
  );
}

/**
 * Barre d'actions Mestre dans l'en-tête du pupitre (slot `pupitreHeaderActionsSlot`).
 */
export function MestrePupitreHeaderActions({
  piece,
  groupId,
  syncingPieceId = null,
  onStatusToast,
  onSyncSequencer,
  onProgramPiece,
  onEditPiece,
  onDeletePiece
}) {
  const { t } = useTranslation();
  if (!piece) return null;

  const isSyncing = syncingPieceId === piece.id;

  return (
    <div className="flex flex-col items-start sm:items-end gap-2">
      <RepertoirePieceStatusSelector
        piece={piece}
        groupId={groupId}
        onStatusChange={onStatusToast}
      />

      <div className="flex items-center gap-1.5 flex-wrap sm:justify-end">
        <button
          type="button"
          disabled={isSyncing}
          onClick={() => onSyncSequencer && onSyncSequencer(piece)}
          title={
            piece.sequenceurId
              ? t('mestre.repertoire.tooltipSyncSequencer')
              : t('mestre.repertoire.tooltipLinkSequencer')
          }
          className={`${ACTION_BTN} bg-cordel-bg-light hover:bg-cordel-hover text-encre-noire border-encre-noire/35`}
        >
          <span className={isSyncing ? 'animate-spin inline-block' : ''}>🔄</span>
          <span>
            {isSyncing
              ? t('common.saving')
              : piece.sequenceurId
                ? t('mestre.btnSynchronize')
                : t('mestre.btnLinkSequenceur')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onProgramPiece && onProgramPiece(piece)}
          title={t('mestre.repertoire.addToProgramTitle')}
          className={`${ACTION_BTN} bg-cordel-bg-light hover:bg-cordel-hover text-encre-noire border-[var(--color-cordel-ocre)]`}
        >
          <span>📅</span>
          <span>{t('mestre.repertoire.btnProgramShort')}</span>
        </button>

        <button
          type="button"
          onClick={() => onEditPiece && onEditPiece(piece)}
          title={t('mestre.repertoire.editPieceInfoTitle')}
          className={`${ACTION_BTN} bg-cordel-bg-light hover:bg-cordel-hover text-encre-noire border-encre-noire/45`}
        >
          <span>✏️</span>
          <span>{t('mestre.repertoire.btnEditShort')}</span>
        </button>

        <button
          type="button"
          onClick={() => onDeletePiece && onDeletePiece(piece)}
          title={t('repertoire.btnDeletePiece')}
          className={`${ACTION_BTN} bg-cordel-bg-light hover:bg-[var(--color-cordel-rouge)] hover:text-[var(--theme-bg)] text-[var(--color-cordel-rouge)] border-[var(--color-cordel-rouge)]/75`}
        >
          <span>🗑️</span>
          <span className="hidden sm:inline">{t('mestre.repertoire.btnDeleteShort')}</span>
        </button>
      </div>
    </div>
  );
}
