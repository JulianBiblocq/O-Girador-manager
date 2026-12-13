import React, { useState, useMemo } from 'react';
import CordelCard from '../CordelCard';
import { launchDancador } from '../../utils/dancadorLauncher';
import { resolvePieceLiveTechnicalData } from '../../utils/repertoireMatcher';
import { findMatchingRepertoirePiece } from '../../utils/setlistItemNormalizer';
import { useTranslation } from '../LanguageContext';
import { useTerminologyContext } from '../TerminologyContext';
import { useEventRevisionData } from './revision/useEventRevisionData';
import EventRevisionSetlistItem from './revision/EventRevisionSetlistItem';
import EventRevisionFilConducteurFooter from './revision/EventRevisionFilConducteurFooter';
import EventRevisionDanceTab from './revision/EventRevisionDanceTab';

/**
 * Programme de révision d'un événement : Fil conducteur épuré & Onglet Danse.
 * Résout chaque morceau en direct depuis le Répertoire et redirige vers le Pupitre complet au clic.
 */
export default function EventRevisionProgram({
  event = null, setlist = [], isAuthorized, updatingSetlist, handleRemoveMorceau,
  handleMoveMorceau, assocSequenceurUrl, handleAddMorceau, handleAddRepertoirePiece,
  newMorceauTitre, setNewMorceauTitre, newMorceauNotes, setNewMorceauNotes, groupId,
  dancadorChoreoIds = [], handleAddDancadorChoreo, handleRemoveDancadorChoreo,
  linkedPatterns = [], onCloseEventDetails = null
}) {
  const { t } = useTranslation();
  const { hasDanceSection } = useTerminologyContext();
  const [activeTab, setActiveTab] = useState('filConducteur');

  const {
    isEventDanse, repertoirePieces, activeRepertoirePieces, loadingRepertoire,
    allSequencerRhythms, allChoreographies, loadingChoreos, allSteps,
    loadingSteps, resolutionDicts
  } = useEventRevisionData({ event, groupId });

  // Résolution 100 % vivante de chaque élément en conservant la note d'intention propre à la séance
  const resolvedSetlistEntries = useMemo(() => {
    return (setlist || []).map((morceau) => {
      const matchedRepPiece = findMatchingRepertoirePiece(morceau, repertoirePieces);
      const liveSource = matchedRepPiece ? { ...matchedRepPiece, notes: morceau.notes ?? '' } : morceau;
      const resolved = resolvePieceLiveTechnicalData(liveSource, resolutionDicts) || liveSource;
      return { morceau, matchedRepPiece, resolved };
    });
  }, [setlist, repertoirePieces, resolutionDicts]);

  // Repli historique uniquement lorsqu'un vieil événement n'a aucune setlist mais possède des linkedPatterns
  const linkedSequencerRhythms = useMemo(() => {
    if ((setlist || []).length > 0) return [];
    const representedSeqIds = new Set(
      resolvedSetlistEntries.flatMap(({ morceau, resolved }) => [
        morceau.sequenceurId, morceau.pieceId, morceau.id, morceau.jsonUrl,
        resolved?.sequenceurId, resolved?.preset?.id, resolved?.sequenceurFileUrl
      ]).filter(Boolean)
    );
    return (allSequencerRhythms || []).filter(
      (r) => (linkedPatterns || []).includes(r.id) && !representedSeqIds.has(r.id)
    );
  }, [allSequencerRhythms, linkedPatterns, setlist, resolvedSetlistEntries]);

  const eventChoreographies = allChoreographies.filter((c) => dancadorChoreoIds.includes(c.id));

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="py-0 px-0 overflow-hidden">
      <div className="flex border-b-2 border-dashed border-cordel-master-dark/15 bg-cordel-bg-light">
        <button
          type="button"
          onClick={() => setActiveTab('filConducteur')}
          className={`flex-1 py-3 text-xs font-black tracking-widest uppercase transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'filConducteur' ? 'text-cordel-wood border-b-4 border-cordel-wood bg-white' : 'text-cordel-master-dark/50 hover:text-cordel-wood/70'
          }`}
        >
          <span>🧭</span><span>{t('agenda.filConducteurTitle') || 'Fil conducteur'}</span>
          {setlist.length > 0 && <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-cordel-wood/10 text-cordel-wood font-black">{setlist.length}</span>}
        </button>
        {hasDanceSection && (
        <button
          type="button"
          onClick={() => setActiveTab('danse')}
          className={`flex-1 py-3 text-xs font-black tracking-widest uppercase transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'danse' ? 'text-cordel-wood border-b-4 border-cordel-wood bg-white' : 'text-cordel-master-dark/50 hover:text-cordel-wood/70'
          }`}
        >
          <span>💃</span><span>{t('agenda.danceTrackTitle') || 'Danse'}</span>
          {eventChoreographies.length > 0 && <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-cordel-wood/10 text-cordel-wood font-black">{eventChoreographies.length}</span>}
        </button>
        )}
      </div>

      <div className="p-4 sm:p-5">
        {activeTab === 'filConducteur' && (
          <div className="animate-fadeIn">
            <div className="p-3 mb-4 rounded bg-[var(--cordel-bg-light)] border border-dashed border-[var(--color-cordel-ocre,#c05621)]/50 text-[11px] font-bold text-[var(--encre-noire)]/80 italic flex items-start gap-2 shadow-xs">
              <span className="text-base shrink-0 select-none">🧭</span>
              <span className="leading-snug">{t('agenda.filConducteurNotice') || "Ce fil conducteur donne les intentions de travail de la séance. Il s'adapte en direct selon les forces en présence et les ajustements du moment."}</span>
            </div>

            {setlist.length === 0 && linkedSequencerRhythms.length === 0 ? (
              <p className="text-[11px] italic opacity-60 mb-4">{t('agenda.programEmpty') || "Le programme de cet événement n'a pas encore été défini."}</p>
            ) : (
              <div className="flex flex-col gap-2.5 mb-4">
                {resolvedSetlistEntries.map(({ morceau, matchedRepPiece, resolved }, index) => (
                  <EventRevisionSetlistItem
                    key={`${morceau.id || morceau.pieceId || 'piece'}_${index}`}
                    index={index}
                    total={resolvedSetlistEntries.length}
                    morceau={morceau}
                    resolved={resolved}
                    matchedRepPiece={matchedRepPiece}
                    isAuthorized={isAuthorized}
                    updatingSetlist={updatingSetlist}
                    handleMoveMorceau={handleMoveMorceau}
                    handleRemoveMorceau={handleRemoveMorceau}
                    onCloseEventDetails={onCloseEventDetails}
                  />
                ))}
              </div>
            )}

            <EventRevisionFilConducteurFooter
              hasSetlist={setlist.length > 0}
              linkedSequencerRhythms={linkedSequencerRhythms}
              assocSequenceurUrl={assocSequenceurUrl}
              isEventDanse={isEventDanse}
              isAuthorized={isAuthorized}
              updatingSetlist={updatingSetlist}
              loadingRepertoire={loadingRepertoire}
              activeRepertoirePieces={activeRepertoirePieces}
              newMorceauTitre={newMorceauTitre}
              setNewMorceauTitre={setNewMorceauTitre}
              newMorceauNotes={newMorceauNotes}
              setNewMorceauNotes={setNewMorceauNotes}
              handleAddMorceau={handleAddMorceau}
              handleAddRepertoirePiece={handleAddRepertoirePiece}
            />
          </div>
        )}

        {activeTab === 'danse' && (
          <EventRevisionDanceTab
            loadingChoreos={loadingChoreos}
            loadingSteps={loadingSteps}
            eventChoreographies={eventChoreographies}
            allChoreographies={allChoreographies}
            allSteps={allSteps}
            dancadorChoreoIds={dancadorChoreoIds}
            repertoirePieces={repertoirePieces}
            isAuthorized={isAuthorized}
            updatingSetlist={updatingSetlist}
            handleAddDancadorChoreo={handleAddDancadorChoreo}
            handleRemoveDancadorChoreo={handleRemoveDancadorChoreo}
            assocSequenceurUrl={assocSequenceurUrl}
            groupId={groupId}
            onOpenDancador={launchDancador}
          />
        )}
      </div>
    </CordelCard>
  );
}
