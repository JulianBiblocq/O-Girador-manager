import React from 'react';
import CordelCard from '../../CordelCard';
import EventRSVPSection from '../EventRSVPSection';
import EventReportSection from '../EventReportSection';
import WorkshopAttendanceBreakdownBar from '../WorkshopAttendanceBreakdownBar';
import WorkshopSanctuaryMestreCard from '../WorkshopSanctuaryMestreCard';
import EventRsvpSetlistStrip from '../EventRsvpSetlistStrip';
import { useTranslation } from '../../LanguageContext';
import {
  resolveReunionPrivacyConfig,
  canUserParticipateInReunion,
  canUserSeeReunionReportAndAgenda,
  getTargetGroupDisplayName
} from '../../../utils/reunionPrivacyUtils';

/**
 * Onglet 1 : Mon RSVP & Consignes (TabRsvp)
 * Présente le vote individuel de présence du membre, la synthèse par pupitre cible
 * et les outils de sanctuarisation Mestre pour les ateliers.
 */
export default function TabRsvp({
  event, user, profileData, status, saving,
  isPrestationRestricted, isMusicLevelRestricted, isDanceLevelRestricted,
  existingResponse, instrumentChoisi, setInstrumentChoisi, isInstrumentLocked,
  transport, demandeRemboursementKm, handleStatusChange, handleSave,
  getMemberInstrumentOptions, getPupitreName, presentsByInstrument,
  allUsers, unansweredUsers = [], isAuthorized, handleValidatePending,
  handleUpdateMemberInstrument, isManualRegisterOpen, setIsManualRegisterOpen,
  unregisteredUsers, selectedManualUserId, setSelectedManualUserId,
  selectedManualInstrument, setSelectedManualInstrument, savingManualRegistration,
  handleManualRegister, handleManualUnregister, handleUpdateStatus,
  handleRequestRegistrationChange, handleCancelRegistrationChangeRequest,
  handleProcessRegistrationChangeRequest, handleLateCancellation,
  handleLateRegistration, handleCancelLateRegistration, isRegistrationDeadlinePassed,
  t, currentConfig, handleAddInviteExterne, handleRemoveInviteExterne,
  instrumentsDisponibles, besoinTransportInstrument, setBesoinTransportInstrument,
  dependents, familyMembers, familyResponses, handleToggleFamilyMemberSelection,
  handleFamilyMemberStatusChange, handleFamilyMemberInstrumentChange, handleFamilySave,
  handleAddToGoogleCalendar, handleDownloadIcs, onOpenQrCodeModal, hasQrCode,
  effectiveUserTags = [], tagsDisponibles = [],
  pupitresList = [], linkedInstruments = [], workshopPollOtherPupitresPolicy = 'reconfirm', onToast,
  setlist = [], groupId = '', onOpenProgramTab = null, onCloseEventDetails = null
}) {
  const { t: contextT } = useTranslation();
  const tr = typeof t === 'function' ? t : contextT;

  const isReunion = event?.type === 'reunion';
  const privacyCfg = isReunion ? resolveReunionPrivacyConfig(event) : null;
  const canParticipateReunion = isReunion ? canUserParticipateInReunion(event, profileData, effectiveUserTags) : true;
  const canSeeReunionReport = isReunion ? canUserSeeReunionReportAndAgenda(event, profileData, effectiveUserTags) : true;
  const targetGroupLabel = isReunion ? getTargetGroupDisplayName(privacyCfg?.targetGroup, tagsDisponibles, true) : '';

  if (isReunion && !canSeeReunionReport) {
    return (
      <CordelCard variant="default" useExtremeBorder={true} className="py-5 px-5 bg-amber-50/80 border-dashed text-center">
        <p className="text-xs font-bold text-amber-950 leading-relaxed">
          🔒 L&apos;ordre du jour et le compte-rendu de cette réunion sont réservés aux membres du {targetGroupLabel}.
        </p>
      </CordelCard>
    );
  }

  return (
    <div className="flex flex-col gap-4 text-left">
      {/* Encart Mestre de rattrapage immédiat si des hors-pupitre issus d'un sondage sont encore en Présent */}
      {isAuthorized && (
        <WorkshopSanctuaryMestreCard
          event={event}
          allUsers={allUsers}
          pupitresList={pupitresList}
          linkedInstruments={linkedInstruments}
          defaultPolicy={workshopPollOtherPupitresPolicy}
          onlyWhenDirty={true}
          onCompleted={onToast}
        />
      )}

      {/* Sous-totaux distincts Titulaires du pupitre / Autres pupitres / Attente de re-confirmation */}
      <WorkshopAttendanceBreakdownBar
        event={event}
        allUsers={allUsers}
        pupitresList={pupitresList}
        linkedInstruments={linkedInstruments}
      />

      {/* 1. Vote Individuel de Présence & Inscription (masqué si sondage actif) */}
      {currentConfig?.agendaEnableInscriptions !== false && event?.status !== 'sondage' && !event?.isPoll && (
        isReunion && !canParticipateReunion ? (
          <CordelCard variant="default" useExtremeBorder={true} className="py-3.5 px-5 bg-amber-50/75 border-dashed">
            <p className="text-xs font-bold text-amber-950">
              👁️ Réunion transparente : tous les adhérents peuvent consulter l&apos;ordre du jour et le compte-rendu ci-dessous, mais seuls les membres du <strong>{targetGroupLabel}</strong> peuvent émarger.
            </p>
          </CordelCard>
        ) : (
          <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
            <div className="flex items-center justify-between border-b border-dashed border-cordel-master-dark/20 pb-2 mb-3">
              <h4 className="font-bold text-xs uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
                <span>🎟️</span>
                <span>{tr('agenda.myRsvp') || 'Votre présence & Inscription'}</span>
              </h4>
              {existingResponse && (
                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border ${
                  existingResponse.status === 'present'
                    ? 'bg-green-100 border-green-400 text-green-800'
                    : existingResponse.status === 'absent'
                    ? 'bg-red-100 border-red-400 text-red-800'
                    : existingResponse.status === 'busy' || existingResponse.status === 'occupe'
                    ? 'bg-orange-100 border-orange-400 text-orange-800'
                    : 'bg-amber-100 border-amber-400 text-amber-800'
                }`}>
                  {existingResponse.status === 'present'
                    ? `✅ ${tr('agenda.present')}`
                    : existingResponse.status === 'absent'
                    ? `❌ ${tr('agenda.absent')}`
                    : existingResponse.status === 'pending_reconfirm'
                    ? '🥁 À re-confirmer'
                    : (existingResponse.status === 'busy' || existingResponse.status === 'occupe')
                    ? `⛔ ${tr('agenda.statusBusy') || 'Occupé'}`
                    : `⏳ ${tr('agenda.confirm')}`}
                </span>
              )}
            </div>

            <EventRSVPSection
              event={event} user={user} profileData={profileData} status={status} saving={saving}
              isPrestationRestricted={isPrestationRestricted} isMusicLevelRestricted={isMusicLevelRestricted}
              isDanceLevelRestricted={isDanceLevelRestricted} existingResponse={existingResponse}
              instrumentChoisi={instrumentChoisi} setInstrumentChoisi={setInstrumentChoisi}
              isInstrumentLocked={isInstrumentLocked} transport={transport}
              demandeRemboursementKm={demandeRemboursementKm} handleStatusChange={handleStatusChange}
              handleSave={handleSave} getMemberInstrumentOptions={getMemberInstrumentOptions}
              getPupitreName={getPupitreName} presentsByInstrument={presentsByInstrument}
              allUsers={allUsers} unansweredUsers={unansweredUsers} isAuthorized={isAuthorized}
              handleValidatePending={handleValidatePending} handleUpdateMemberInstrument={handleUpdateMemberInstrument}
              isManualRegisterOpen={isManualRegisterOpen} setIsManualRegisterOpen={setIsManualRegisterOpen}
              unregisteredUsers={unregisteredUsers} selectedManualUserId={selectedManualUserId}
              setSelectedManualUserId={setSelectedManualUserId} selectedManualInstrument={selectedManualInstrument}
              setSelectedManualInstrument={setSelectedManualInstrument} savingManualRegistration={savingManualRegistration}
              handleManualRegister={handleManualRegister} handleManualUnregister={handleManualUnregister}
              handleUpdateStatus={handleUpdateStatus} handleRequestRegistrationChange={handleRequestRegistrationChange}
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
              handleDownloadIcs={handleDownloadIcs} mode="rsvp"
            />
          </CordelCard>
        )
      )}

      <EventRsvpSetlistStrip
        event={event}
        setlist={setlist}
        groupId={groupId}
        onOpenProgramTab={onOpenProgramTab}
        onCloseEventDetails={onCloseEventDetails}
      />

      {isReunion && canSeeReunionReport && (
        <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
          <EventReportSection key={event.id} event={event} user={user} profileData={profileData} />
        </CordelCard>
      )}

      {event.description && (
        <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
          <h4 className="font-bold text-xs uppercase tracking-wider text-cordel-wood border-b border-dashed border-cordel-master-dark/20 pb-1.5 mb-2.5 flex items-center gap-1.5">
            <span>📝</span>
            <span>{tr('agenda.practicalInfoTitle') || 'Consignes & Informations pratiques'}</span>
          </h4>
          <div className="whitespace-pre-line text-xs font-medium text-encre-noire/90 leading-relaxed bg-cordel-bg-light/60 p-3 rounded-[6px] border border-dashed border-cordel-master-dark/15">
            {event.description}
          </div>
        </CordelCard>
      )}

      {hasQrCode && onOpenQrCodeModal && (
        <CordelCard variant="default" useExtremeBorder={true} className="py-3.5 px-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-xl">📸</span>
              <div className="flex flex-col text-left">
                <span className="font-black text-xs uppercase tracking-wide text-cordel-wood">Boîte à Souvenirs & Vidéos</span>
                <span className="text-[11px] text-encre-noire/70">
                  {tr('agenda.mediaBoxDesc') || 'Partagez vos photos de la prestation ou faites flasher le QR Code aux spectateurs !'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenQrCodeModal}
              className="text-[10px] font-black uppercase bg-amber-300 hover:bg-amber-200 text-encre-noire border border-encre-noire px-3 py-1.5 rounded shadow-[1.5px_1.5px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer flex items-center gap-1 shrink-0 select-none"
              title="Afficher le QR Code de dépôt de médias"
            >
              <span>📱</span> <span>{tr('agenda.btnViewQrCode') || 'Voir le QR Code'}</span>
            </button>
          </div>
        </CordelCard>
      )}
    </div>
  );
}
