import React from 'react';
import { useTranslation } from '../../LanguageContext';
import { useTerminologyContext } from '../../TerminologyContext';
import CordelCard from '../../CordelCard';
import EventRevisionProgram from '../EventRevisionProgram';
import EventStageLayoutSection from '../EventStageLayoutSection';
import EventWorkshopProgram from '../EventWorkshopProgram';

/**
 * Onglet Artistique, Scène & Ateliers (TabProgram).
 * 100 % dédié au programme de révision lié au Sequenciador, au plan de scène
 * (gouvernance Piste A `canManageStageLayout`) et au programme de fabrication / lutherie.
 */
export default function TabProgram({
  event, activeEvent, user, profileData, groupId, isAuthorized, canManageStageLayout = false,
  currentConfig, allUsers, t: externalT,
  setlist, updatingSetlist, handleRemoveMorceau, handleMoveMorceau, assocSequenceurUrl,
  handleAddMorceau, handleAddRepertoirePiece, newMorceauTitre, setNewMorceauTitre,
  newMorceauNotes, setNewMorceauNotes,
  dancadorChoreoIds, handleAddDancadorChoreo, handleRemoveDancadorChoreo,
  onGoToStageLayoutEditor, onCloseEventDetails = null, onToast = null
}) {
  const { t: ctxT } = useTranslation();
  const tr = typeof externalT === 'function' ? externalT : ctxT;
  const { leaderLabel } = useTerminologyContext();
  const targetEvent = activeEvent || event;
  const effectiveGroupId = groupId || targetEvent?.groupId || profileData?.groupId || user?.groupId || '';

  const showWorkshop = (event.type === 'atelier' || event.type === 'stage') && event.specialiteAtelier === 'fabrication';
  const showRevision = (event.includesPercussion !== false || (setlist && setlist.length > 0) || (event.linkedPatterns && event.linkedPatterns.length > 0)) && currentConfig?.agendaEnableRevisionProgram !== false;
  const showStageLayout = currentConfig?.agendaEnableStageLayout !== false && (event.isStageLayoutPublished === true || canManageStageLayout);

  if (!showWorkshop && !showRevision && !showStageLayout) {
    return (
      <CordelCard variant="default" useExtremeBorder={true} className="py-8 px-5 text-center">
        <span className="text-3xl block mb-2 opacity-50">🎵</span>
        <h4 className="font-bold text-sm text-cordel-wood mb-1">
          {tr('agenda.noStageProgramTitle')}
        </h4>
        <p className="text-xs text-encre-noire/70 max-w-md mx-auto">
          {tr('agenda.noStageProgramDesc')}
        </p>
      </CordelCard>
    );
  }

  return (
    <div className="flex flex-col gap-4 text-left">
      {showWorkshop && (
        <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
          <h4 className="font-bold text-xs uppercase tracking-wider text-cordel-wood border-b border-dashed border-cordel-master-dark/20 pb-1.5 mb-3 flex items-center gap-1.5">
            <span>🛠️</span><span>{tr('eventDetailsUi.tabProgramWorkshopTitle')}</span>
          </h4>
          <EventWorkshopProgram event={targetEvent} isAuthorized={isAuthorized} profileData={profileData} onToast={onToast} />
        </CordelCard>
      )}

      {showRevision && (
        <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
          <h4 className="font-bold text-xs uppercase tracking-wider text-cordel-wood border-b border-dashed border-cordel-master-dark/20 pb-1.5 mb-3 flex items-center gap-1.5">
            <span>🧭</span><span>{tr('eventDetailsUi.tabProgramConductorTitle')}</span>
          </h4>
          <EventRevisionProgram
            event={targetEvent} setlist={setlist} isAuthorized={isAuthorized}
            updatingSetlist={updatingSetlist} handleRemoveMorceau={handleRemoveMorceau}
            handleMoveMorceau={handleMoveMorceau}
            assocSequenceurUrl={assocSequenceurUrl} handleAddMorceau={handleAddMorceau}
            handleAddRepertoirePiece={handleAddRepertoirePiece}
            newMorceauTitre={newMorceauTitre} setNewMorceauTitre={setNewMorceauTitre}
            newMorceauNotes={newMorceauNotes} setNewMorceauNotes={setNewMorceauNotes}
            groupId={effectiveGroupId} dancadorChoreoIds={dancadorChoreoIds}
            handleAddDancadorChoreo={handleAddDancadorChoreo} handleRemoveDancadorChoreo={handleRemoveDancadorChoreo}
            linkedPatterns={event.linkedPatterns || []}
            onCloseEventDetails={onCloseEventDetails}
          />
        </CordelCard>
      )}

      {showStageLayout && (
        <CordelCard id="event-stage-layout" variant="default" useExtremeBorder={true} className="py-4 px-5">
          <div className="flex items-center justify-between border-b border-dashed border-cordel-master-dark/20 pb-1.5 mb-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
              <span>🎪</span><span>{tr('agenda.stagePlanAndLayout')}</span>
            </h4>
            {!event.isStageLayoutPublished && canManageStageLayout && (
              <span className="text-[9px] font-black uppercase px-2 py-0.5 bg-[var(--cordel-bg)] border border-[var(--color-cordel-ocre)] text-[var(--color-cordel-ocre)] rounded">
                {tr('mestre.stageLayout.leaderDraftBadge', { leader: leaderLabel })}
              </span>
            )}
          </div>
          <EventStageLayoutSection
            event={event}
            user={user}
            profileData={profileData}
            allUsers={allUsers}
            canManageStageLayout={canManageStageLayout}
            t={tr}
            readOnly={true}
            onGoToStageLayoutEditor={onGoToStageLayoutEditor}
          />
        </CordelCard>
      )}
    </div>
  );
}
