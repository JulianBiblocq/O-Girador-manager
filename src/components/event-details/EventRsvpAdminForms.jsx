import React from 'react';

/**
 * Formulaires administrateur d'inscription manuelle d'un membre à sa place
 * et d'ajout d'un invité extérieur à la fiche d'événement.
 * Extrait de EventRSVPSection.jsx conformément à la Règle du Boy-Scout.
 */
export default function EventRsvpAdminForms({
  isManualRegisterOpen,
  setIsManualRegisterOpen,
  isInviteFormOpen,
  setIsInviteFormOpen,
  unregisteredUsers,
  selectedManualUserId,
  setSelectedManualUserId,
  selectedManualInstrument,
  setSelectedManualInstrument,
  savingManualRegistration,
  handleManualRegister,
  getMemberInstrumentOptions,
  getPupitreName,
  inviteNom,
  setInviteNom,
  inviteFonction,
  setInviteFonction,
  inviteInstrument,
  setInviteInstrument,
  addingInvite,
  onSubmitInvite,
  effectiveInstruments,
  tr
}) {
  return (
    <div className="mt-4 pt-4 border-t border-dashed border-cordel-master-dark/15 text-left flex flex-col gap-3">
      {!isManualRegisterOpen && !isInviteFormOpen ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setIsManualRegisterOpen(true);
              if (unregisteredUsers.length > 0) {
                const firstUser = unregisteredUsers[0];
                setSelectedManualUserId(firstUser.id);
                setSelectedManualInstrument(firstUser.instrument || 'Autre');
              }
            }}
            className="theme-btn text-[10px] font-black uppercase tracking-wider py-1.5 px-3 rounded-[4px_6px_3px_5px] flex items-center gap-1.5 hover:bg-cordel-hover cursor-pointer"
          >
            ➕ {tr('agenda.btnAddMemberAttendance')}
          </button>
          <button
            type="button"
            onClick={() => setIsInviteFormOpen(true)}
            className="theme-btn text-[10px] font-black uppercase tracking-wider py-1.5 px-3 rounded-[4px_6px_3px_5px] flex items-center gap-1.5 hover:bg-cordel-hover cursor-pointer"
          >
            👤 {tr('agenda.btnAddExternalGuest')}
          </button>
        </div>
      ) : isManualRegisterOpen ? (
        <form onSubmit={handleManualRegister} className="flex flex-col gap-3 bg-white/40 dark:bg-black/20 p-3.5 rounded border border-dashed border-encre-noire/15">
          <div className="flex justify-between items-center border-b border-dashed border-encre-noire/10 pb-1.5">
            <span className="font-bold text-[10px] uppercase tracking-widest text-cordel-wood">
              {tr('eventRsvpUi.manualRegisterTitle')}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsManualRegisterOpen(false);
                setSelectedManualUserId('');
                setSelectedManualInstrument('');
              }}
              className="text-red-600 hover:text-red-800 text-[10px] font-black cursor-pointer"
            >
              {tr('common.cancel')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold uppercase tracking-wider text-cordel-master-dark">
                {tr('eventDetailsUi.memberFallback')}
              </label>
              <select
                value={selectedManualUserId}
                onChange={(e) => {
                  const uid = e.target.value;
                  setSelectedManualUserId(uid);
                  const usr = unregisteredUsers.find((u) => u.id === uid);
                  if (usr) setSelectedManualInstrument(usr.instrument || 'Autre');
                }}
                className="theme-input text-[11px] font-bold py-1.5 px-2 bg-cordel-bg-light"
                required
              >
                <option value="" disabled>{tr('eventRsvpUi.selectMemberPlaceholder')}</option>
                {unregisteredUsers.length === 0 ? (
                  <option disabled>{tr('eventRsvpUi.allMembersAlreadyPresent')}</option>
                ) : (
                  unregisteredUsers.map((u) => {
                    const statusSuffix = u.currentStatus === 'absent'
                      ? ` — [❌ ${tr('agenda.absent')}]`
                      : u.currentStatus === 'confirm'
                        ? ` — [⏳ ${tr('agenda.confirm')}]`
                        : u.currentStatus === 'pending'
                          ? ` — [⏳ ${tr('agenda.waitingResponse')}]`
                          : '';
                    const instSuffix = u.instrument ? ` (🎵 ${u.instrument})` : '';
                    return (
                      <option key={u.id} value={u.id}>
                        {u.displayNameFormatted || `${u.prenom || ''} ${u.nom || ''}`.trim() || u.displayName || u.email}{statusSuffix}{instSuffix}
                      </option>
                    );
                  })
                )}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold uppercase tracking-wider text-cordel-master-dark">
                {tr('eventRsvpUi.instrumentRoleLabel')}
              </label>
              <select
                value={selectedManualInstrument}
                onChange={(e) => setSelectedManualInstrument(e.target.value)}
                className="theme-input text-[11px] font-bold py-1.5 px-2 bg-cordel-bg-light"
                required
              >
                <option value="" disabled>{tr('eventRsvpUi.selectInstrumentRolePlaceholder')}</option>
                {(() => {
                  const targetUser = unregisteredUsers.find((u) => u.id === selectedManualUserId);
                  const opts = getMemberInstrumentOptions(targetUser);
                  return opts.map((inst) => {
                    const pupitreName = getPupitreName(inst);
                    return (
                      <option key={inst} value={inst}>
                        {pupitreName ? `${inst} (${pupitreName})` : inst}
                      </option>
                    );
                  });
                })()}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-1">
            <button
              type="submit"
              disabled={savingManualRegistration || !selectedManualUserId || !selectedManualInstrument}
              className="theme-btn theme-stamp-badge theme-stamp-badge-wood text-[10px] font-black uppercase tracking-wider py-1.5 px-3 cursor-pointer disabled:opacity-50"
            >
              {savingManualRegistration ? tr('common.saving') : tr('eventRsvpUi.validateRegistrationBtn')}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={onSubmitInvite} className="flex flex-col gap-3 bg-white/40 dark:bg-black/20 p-3.5 rounded border border-dashed border-encre-noire/15">
          <div className="flex justify-between items-center border-b border-dashed border-encre-noire/10 pb-1.5">
            <span className="font-bold text-[10px] uppercase tracking-widest text-cordel-wood">
              {tr('eventRsvpUi.addExternalGuestTitle')}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsInviteFormOpen(false);
                setInviteNom('');
                setInviteFonction('');
              }}
              className="text-red-600 hover:text-red-800 text-[10px] font-black cursor-pointer"
            >
              {tr('common.cancel')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold uppercase tracking-wider text-cordel-master-dark">
                {tr('eventRsvpUi.guestNameLabel')}
              </label>
              <input
                type="text"
                value={inviteNom}
                onChange={(e) => setInviteNom(e.target.value)}
                className="theme-input text-[11px] font-bold py-1.5 px-2 bg-cordel-bg-light"
                placeholder={tr('eventRsvpUi.guestNamePlaceholder')}
                required
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-bold uppercase tracking-wider text-cordel-master-dark">
                {tr('eventRsvpUi.guestRoleLabel')}
              </label>
              <input
                type="text"
                value={inviteFonction}
                onChange={(e) => setInviteFonction(e.target.value)}
                className="theme-input text-[11px] font-bold py-1.5 px-2 bg-cordel-bg-light"
                placeholder={tr('eventRsvpUi.guestRolePlaceholder')}
                required
              />
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2">
              <label className="text-[9px] font-bold uppercase tracking-wider text-cordel-master-dark">
                {tr('eventRsvpUi.guestInstrumentLabel')}
              </label>
              <select
                value={inviteInstrument}
                onChange={(e) => setInviteInstrument(e.target.value)}
                className="theme-input text-[11px] font-bold py-1.5 px-2 bg-cordel-bg-light w-full"
                required
              >
                {effectiveInstruments.map((inst) => (
                  <option key={inst} value={inst}>{inst}</option>
                ))}
                <option value="Autre">{tr('common.other')}</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-1">
            <button
              type="submit"
              disabled={addingInvite || !inviteNom.trim() || !inviteFonction.trim()}
              className="theme-btn theme-stamp-badge theme-stamp-badge-wood text-[10px] font-black uppercase tracking-wider py-1.5 px-3 cursor-pointer disabled:opacity-50"
            >
              {addingInvite ? tr('eventRsvpUi.addingBtn') : `+ ${tr('common.add')}`}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
