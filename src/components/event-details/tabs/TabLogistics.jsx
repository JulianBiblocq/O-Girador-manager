import React from 'react';
import CordelCard from '../../CordelCard';
import EventCarpoolSection from '../EventCarpoolSection';
import EventRSVPSection from '../EventRSVPSection';
import EventWardrobeSummaryCard from '../EventWardrobeSummaryCard';
import WorkshopAttendanceBreakdownBar from '../WorkshopAttendanceBreakdownBar';
import { isEventStrictlyPassed } from '../../../utils/dateUtils';
import { useTranslation } from '../../LanguageContext';
import useManageEventLogistics from '../../../hooks/useManageEventLogistics';

/**
 * Onglet 2 : Convoi, Véhicules & Présences (TabLogistics)
 * Regroupe la gestion du covoiturage et le tableau nominatif de présence par pupitre.
 */
export default function TabLogistics({
  event, user, profileData, isAuthorized, currentConfig, canManageEventCarpool, canManageEventWardrobe, onToast,
  enableCarpoolReimbursement, indemniteKilometrique, convoiDrivers, individualDrivers,
  submittingCovoit, joiningVoitureId, setJoiningVoitureId, joinForm, setJoinForm,
  demandeRemboursementKm, handleToggleRemboursement, handleRetirerVoiture,
  handleQuitterVoiture, handleConfirmJoin, handleChercherPlace, handleAnnulerCherchePlace,
  showProposerForm, setShowProposerForm, voitureForm, setVoitureForm, handleProposerVoiture,
  reimbursementRule, handleAssignPassenger, handleRemovePassenger, handleSendCarMessage,
  status, saving, isPrestationRestricted, isMusicLevelRestricted, isDanceLevelRestricted,
  existingResponse, instrumentChoisi, setInstrumentChoisi, isInstrumentLocked, transport,
  handleStatusChange, handleSave, getMemberInstrumentOptions, getPupitreName,
  presentsByInstrument, allUsers, unansweredUsers = [], handleValidatePending,
  handleUpdateMemberInstrument, isManualRegisterOpen, setIsManualRegisterOpen,
  unregisteredUsers, selectedManualUserId, setSelectedManualUserId,
  selectedManualInstrument, setSelectedManualInstrument, savingManualRegistration,
  handleManualRegister, handleManualUnregister, handleUpdateStatus,
  handleRequestRegistrationChange, handleCancelRegistrationChangeRequest,
  handleProcessRegistrationChangeRequest, handleLateCancellation, handleLateRegistration,
  handleCancelLateRegistration, isRegistrationDeadlinePassed, t,
  handleAddInviteExterne, handleRemoveInviteExterne, instrumentsDisponibles,
  besoinTransportInstrument, setBesoinTransportInstrument, dependents, familyMembers,
  familyResponses, handleToggleFamilyMemberSelection, handleFamilyMemberStatusChange,
  handleFamilyMemberInstrumentChange, handleFamilySave, handleAddToGoogleCalendar, handleDownloadIcs,
  pupitresList = [], linkedInstruments = []
}) {
  const { t: contextT } = useTranslation();
  const tr = typeof t === 'function' ? t : contextT;
  const { pendingAction, runLogisticsAction } = useManageEventLogistics({ eventId: event.id, groupId: event.groupId, onToast });
  const activatingCarpool = pendingAction === 'toggle_carpool';

  const presentsCount = ((event.inscriptions || []).filter((ins) => ins.status === 'present').length) + ((event.invitesExternes || []).length);
  const pendingCount = (event.inscriptions || []).filter((ins) => ins.status === 'pending' || ins.status === 'en_attente_tardive').length;
  const isEventPassed = isEventStrictlyPassed(event);
  const hasCostumes = Boolean(
    event.tenueRequise || event.dressCodePercussion || event.dressCodeDanse || event.costumeId || ['prestation', 'concert', 'sortie'].includes(event.type)
  );

  return (
    <div className="flex flex-col gap-4 text-left">
      {isEventPassed && hasCostumes && (
        <EventWardrobeSummaryCard event={event} user={user} profileData={profileData} isAuthorized={canManageEventWardrobe} />
      )}

      {currentConfig?.agendaEnableCarpool && event.enableCarpool !== false ? (
        <div>
          <EventCarpoolSection
            event={event} user={user} profileData={profileData} isAuthorized={isAuthorized}
            universeId={event?.universeId || event?.universe || currentConfig?.universe || 'maracatu'}
            enableCarpoolReimbursement={enableCarpoolReimbursement} indemniteKilometrique={indemniteKilometrique}
            convoiDrivers={convoiDrivers} individualDrivers={individualDrivers} submittingCovoit={submittingCovoit}
            joiningVoitureId={joiningVoitureId} setJoiningVoitureId={setJoiningVoitureId} joinForm={joinForm} setJoinForm={setJoinForm}
            demandeRemboursementKm={demandeRemboursementKm} handleToggleRemboursement={handleToggleRemboursement}
            handleRetirerVoiture={handleRetirerVoiture} handleQuitterVoiture={handleQuitterVoiture}
            handleConfirmJoin={handleConfirmJoin} handleChercherPlace={handleChercherPlace}
            handleAnnulerCherchePlace={handleAnnulerCherchePlace} showProposerForm={showProposerForm}
            setShowProposerForm={setShowProposerForm} voitureForm={voitureForm} setVoitureForm={setVoitureForm}
            handleProposerVoiture={handleProposerVoiture} reimbursementRule={reimbursementRule}
            handleAssignPassenger={handleAssignPassenger} handleRemovePassenger={handleRemovePassenger}
            handleSendCarMessage={handleSendCarMessage}
          />
        </div>
      ) : currentConfig?.agendaEnableCarpool && (
        <CordelCard variant="default" useExtremeBorder={false} className="py-4 px-5 text-center flex flex-col items-center gap-2">
          <span className="text-2xl">🚗</span>
          <p className="text-xs font-semibold text-stone-600">{tr('eventDetailsUi.carpoolDisabledNotice')}</p>
          {canManageEventCarpool && (
            <button
              type="button" onClick={() => runLogisticsAction('toggle_carpool', { enableCarpool: true })} disabled={activatingCarpool}
              className="mt-1 text-xs font-black uppercase tracking-wider px-3.5 py-1.5 rounded bg-emerald-700 text-white hover:bg-emerald-800 transition-colors shadow-xs cursor-pointer"
            >
              {activatingCarpool ? tr('eventDetailsUi.activatingBtn') : tr('eventDetailsUi.enableCarpoolBtn')}
            </button>
          )}
        </CordelCard>
      )}

      {currentConfig?.agendaEnableInscriptions !== false && (
        <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-dashed border-cordel-master-dark/20 pb-2 mb-3 gap-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
              <span>👥</span>
              <span>{tr('agenda.attendancePuzzleTitle') || 'Tableau de présence / Casse-tête'} ({presentsCount} {tr('agenda.statusRegistered') || 'inscrit'}{presentsCount > 1 ? 's' : ''})</span>
            </h4>
            <div className="flex items-center gap-2">
              {pendingCount > 0 && (
                <span className="theme-stamp-badge theme-stamp-badge-ocre text-[9px] font-bold uppercase tracking-wider" title={tr('agenda.awaitingValidation') || 'En attente de validation'}>
                  ⏳ {pendingCount} {tr('agenda.waitingCount') || 'Attente'}
                </span>
              )}
              <span className="text-[10px] font-semibold text-encre-noire/70">
                {tr('eventDetailsUi.pupitresBreakdownLabel')}
              </span>
            </div>
          </div>

          <div className="mb-3">
            <WorkshopAttendanceBreakdownBar event={event} allUsers={allUsers} pupitresList={pupitresList} linkedInstruments={linkedInstruments} />
          </div>

          <EventRSVPSection
            event={event} user={user} profileData={profileData} status={status} saving={saving}
            isPrestationRestricted={isPrestationRestricted} isMusicLevelRestricted={isMusicLevelRestricted}
            isDanceLevelRestricted={isDanceLevelRestricted} existingResponse={existingResponse}
            instrumentChoisi={instrumentChoisi} setInstrumentChoisi={setInstrumentChoisi}
            isInstrumentLocked={isInstrumentLocked} transport={transport} demandeRemboursementKm={demandeRemboursementKm}
            handleStatusChange={handleStatusChange} handleSave={handleSave}
            getMemberInstrumentOptions={getMemberInstrumentOptions} getPupitreName={getPupitreName}
            presentsByInstrument={presentsByInstrument} allUsers={allUsers} unansweredUsers={unansweredUsers}
            isAuthorized={isAuthorized} handleValidatePending={handleValidatePending}
            handleUpdateMemberInstrument={handleUpdateMemberInstrument} isManualRegisterOpen={isManualRegisterOpen}
            setIsManualRegisterOpen={setIsManualRegisterOpen} unregisteredUsers={unregisteredUsers}
            selectedManualUserId={selectedManualUserId} setSelectedManualUserId={setSelectedManualUserId}
            selectedManualInstrument={selectedManualInstrument} setSelectedManualInstrument={setSelectedManualInstrument}
            savingManualRegistration={savingManualRegistration} handleManualRegister={handleManualRegister}
            handleManualUnregister={handleManualUnregister} handleUpdateStatus={handleUpdateStatus}
            handleRequestRegistrationChange={handleRequestRegistrationChange}
            handleCancelRegistrationChangeRequest={handleCancelRegistrationChangeRequest}
            handleProcessRegistrationChangeRequest={handleProcessRegistrationChangeRequest}
            handleLateCancellation={handleLateCancellation} handleLateRegistration={handleLateRegistration}
            handleCancelLateRegistration={handleCancelLateRegistration}
            isRegistrationDeadlinePassed={isRegistrationDeadlinePassed} t={t}
            agendaRequireInstrument={currentConfig?.agendaRequireInstrument}
            agendaEnableMaybeStatus={currentConfig?.agendaEnableMaybeStatus}
            handleAddInviteExterne={handleAddInviteExterne} handleRemoveInviteExterne={handleRemoveInviteExterne}
            instrumentsDisponibles={instrumentsDisponibles} besoinTransportInstrument={besoinTransportInstrument}
            setBesoinTransportInstrument={setBesoinTransportInstrument} enableCarpool={event.enableCarpool !== false}
            dependents={dependents} familyMembers={familyMembers} familyResponses={familyResponses}
            handleToggleFamilyMemberSelection={handleToggleFamilyMemberSelection}
            handleFamilyMemberStatusChange={handleFamilyMemberStatusChange}
            handleFamilyMemberInstrumentChange={handleFamilyMemberInstrumentChange}
            handleFamilySave={handleFamilySave} handleAddToGoogleCalendar={handleAddToGoogleCalendar}
            handleDownloadIcs={handleDownloadIcs} mode="attendance"
            universeId={event?.universeId || event?.universe || currentConfig?.universe || 'maracatu'}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-3 border-t border-dashed border-cordel-master-dark/20">
            {event.enableRoadbook !== false && (
              <button
                type="button" onClick={() => window.print()}
                className="theme-btn text-[10px] font-black uppercase tracking-wider py-1.5 px-3 rounded-[4px_6px_3px_5px] flex items-center gap-1.5 bg-cordel-bg-light hover:bg-stone-200 cursor-pointer text-encre-noire border border-encre-noire/20"
                title={tr('agenda.printRoadbookBtn') || 'Imprimer la feuille de route'}
              >
                <span>📄</span> <span>{tr('agenda.printRoadbookBtn') || 'Imprimer la feuille de route'}</span>
              </button>
            )}
            {event.includesPercussion !== false && (
              <span className="text-[10px] font-bold text-cordel-wood flex items-center gap-1.5">
                <span>🛠️</span> <span>{tr('agenda.restaurantInstruments') || 'Gestion des instruments du resto'}</span>
              </span>
            )}
          </div>
        </CordelCard>
      )}
    </div>
  );
}
