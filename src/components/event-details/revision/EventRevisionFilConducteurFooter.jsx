import React, { useState } from 'react';
import CordelButton from '../../CordelButton';
import { launchCrossApp } from '../../../utils/crossAppAuth';
import { useTranslation } from '../../LanguageContext';
import { extractPieceDisplayTitle } from '../../../utils/repertoirePreviewHelpers';

/**
 * Pied de page de l'onglet Fil Conducteur : rythmes Sequenciador associés (repli historique) et formulaire d'ajout Admin.
 */
export default function EventRevisionFilConducteurFooter({
  hasSetlist = false,
  linkedSequencerRhythms = [],
  assocSequenceurUrl,
  isEventDanse = false,
  isAuthorized = false,
  updatingSetlist = false,
  loadingRepertoire = false,
  activeRepertoirePieces = [],
  newMorceauTitre = '',
  setNewMorceauTitre,
  newMorceauNotes = '',
  setNewMorceauNotes,
  handleAddMorceau,
  handleAddRepertoirePiece
}) {
  const { t } = useTranslation();
  const [selectedRepertoirePieceId, setSelectedRepertoirePieceId] = useState('');

  return (
    <>
      {!hasSetlist && linkedSequencerRhythms.length > 0 && (
        <div className="mt-5 pt-4 border-t-2 border-dashed border-cordel-master-dark/15 flex flex-col gap-2.5">
          <h5 className="font-black text-xs uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            <span>🎛️</span>
            <span>{t('eventAgendaExtraUi.sequencerLinkedHeading', { count: linkedSequencerRhythms.length })}</span>
          </h5>
          {linkedSequencerRhythms.map((rhythm) => {
            const baseUrl = assocSequenceurUrl || 'https://sequenciador.o-girador.com';
            const paramKey = rhythm._collection === 'sections' ? 'sectionId' : 'presetId';
            const modeParam = isEventDanse ? '&mode=danse' : '';
            const targetUrl = baseUrl.includes('?') ? `${baseUrl}&${paramKey}=${rhythm.id}${modeParam}` : `${baseUrl}?${paramKey}=${rhythm.id}${modeParam}`;

            return (
              <div key={rhythm.id} className="text-xs p-3 rounded theme-inner-panel flex flex-col gap-2 border border-cordel-master-dark/20 bg-white">
                <div className="flex flex-col">
                  <span className="font-bold text-encre-noire text-sm flex items-center gap-1.5">
                    🎛️ {rhythm.title || rhythm.titre || rhythm.name || t('eventAgendaExtraUi.untitledLabel')}
                  </span>
                  <span className="text-[9px] font-black uppercase tracking-wider text-cordel-master-dark/60">
                    {rhythm._collection === 'sections'
                      ? t('eventAgendaExtraUi.typeSection')
                      : rhythm._collection === 'presets'
                        ? t('eventAgendaExtraUi.typePresetFull')
                        : t('eventAgendaExtraUi.typeRhythm')}
                  </span>
                </div>
                {rhythm.audioUrl && <audio controls src={rhythm.audioUrl} className="w-full h-8 mt-1" />}
                <button
                  type="button"
                  onClick={() => launchCrossApp(targetUrl, { appLabel: 'Sequenciador', mode: isEventDanse ? 'danse' : undefined })}
                  className="theme-btn theme-bg-ocre text-encre-noire px-3 py-1.5 text-[10px] font-black rounded-[4px_6px_3px_5px] shadow-[1px_1px_0px_0px_rgba(0,0,0,0.15)] inline-flex items-center justify-center gap-1.5 hover:brightness-105 w-full text-center mt-1 cursor-pointer"
                >
                  🎧 {isEventDanse ? t('eventAgendaExtraUi.danceConsoleBtn') : t('eventAgendaExtraUi.openInSequenciadorBtn')}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {isAuthorized && (
        <div className="mt-4 pt-4 border-t border-dashed border-cordel-master-dark/15">
          <h5 className="font-bold text-[10px] uppercase tracking-widest text-cordel-wood mb-2.5 flex items-center gap-1.5">
            <span>➕</span><span>{t('agenda.programAddPiece')}</span>
          </h5>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const piece = activeRepertoirePieces.find((p) => p.id === selectedRepertoirePieceId);
              if (piece) {
                if (handleAddRepertoirePiece) handleAddRepertoirePiece(piece, newMorceauNotes);
                setSelectedRepertoirePieceId('');
                setNewMorceauTitre('');
                setNewMorceauNotes('');
              } else if (newMorceauTitre.trim()) {
                handleAddMorceau(e);
              }
            }}
            className="flex flex-col gap-2.5"
          >
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
                {t('agenda.chooseFromRepertoire')}
              </label>
              <select
                value={selectedRepertoirePieceId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedRepertoirePieceId(id);
                  const found = activeRepertoirePieces.find((p) => p.id === id);
                  if (found) {
                    setNewMorceauTitre(extractPieceDisplayTitle(found, ''));
                    if (found.notes) setNewMorceauNotes(found.notes);
                  }
                }}
                disabled={updatingSetlist || loadingRepertoire}
                className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full cursor-pointer"
              >
                <option value="">
                  {loadingRepertoire
                    ? t('eventAgendaExtraUi.repertoireLoadingOption')
                    : activeRepertoirePieces.length === 0
                      ? t('eventAgendaExtraUi.repertoireEmptyOption')
                      : t('agenda.programSelectFromRepertoire')}
                </option>
                {activeRepertoirePieces.map((p) => {
                  const title = extractPieceDisplayTitle(p, t('repertoire.untitledPiece'));
                  return (
                    <option key={p.id} value={p.id}>
                      {p.statutSaison === 'chantier' ? '🔨' : '📜'} {title}{p.statutSaison === 'chantier' ? ` (${t('agenda.pieceInPreparation')})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
                {t('agenda.pieceOrIntentionTitle')}
              </label>
              <input
                type="text"
                placeholder={t('agenda.programCustomTitlePlaceholder')}
                value={newMorceauTitre}
                onChange={(e) => setNewMorceauTitre(e.target.value)}
                disabled={updatingSetlist}
                required
                className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
              />
            </div>
            <div className="flex flex-col gap-1 text-left">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
                🎯 {t('agenda.intentNotesFocus')}
              </label>
              <input
                type="text"
                placeholder={t('agenda.programMestreNotesPlaceholder')}
                value={newMorceauNotes}
                onChange={(e) => setNewMorceauNotes(e.target.value)}
                disabled={updatingSetlist}
                className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
              />
            </div>
            <CordelButton variant="ocre" useExtremeBorder={true} disabled={updatingSetlist || (!newMorceauTitre.trim() && !selectedRepertoirePieceId)} className="w-full py-2 text-[10px] font-black uppercase tracking-widest">
              {updatingSetlist ? t('eventAgendaExtraUi.savingBtn') : t('agenda.programBtnSaveSet')}
            </CordelButton>
          </form>
        </div>
      )}
    </>
  );
}
