import React, { useState, useCallback } from 'react';
import { useTerminologie } from '../hooks/useTerminologie';
import { useTerminologyContext } from './TerminologyContext';
import { useTranslation } from './LanguageContext';
import { useInstrumentColor } from '../hooks/useInstrumentColor';
import useHardwareBack from '../hooks/useHardwareBack';
import { useAgendaToast } from '../hooks/useAgendaToast';
import AgendaToastBanner from './agenda/AgendaToastBanner';
import TrombinoscopeSectionsGrid from './trombinoscope/TrombinoscopeSectionsGrid';
import TrombinoscopeFilterBar from './trombinoscope/TrombinoscopeFilterBar';
import MemberDetailModal from './trombinoscope/MemberDetailModal';
import {
  TrombinoscopeHeader,
  TrombinoscopeLoadingSkeleton,
  TrombinoscopeMissingPhotoBanner,
  TrombinoscopeStateBanner,
  TrombinoscopeAuxModals
} from './trombinoscope/TrombinoscopeStatusBlocks';
import { useTrombinoscopeMembers } from './trombinoscope/useTrombinoscopeMembers';
import { useTrombinoscopeStudio } from './trombinoscope/useTrombinoscopeStudio';
import { useTrombinoscopeFilters } from './trombinoscope/useTrombinoscopeFilters';

/**
 * Vue principale du Trombinoscope : grille par pupitre, filtres multi-critères,
 * fiche membre détaillée et édition de portrait.
 */
export default function Trombinoscope({ user, profileData, groupId: propGroupId, onBack, onContactUser }) {
  const { t, locale } = useTranslation();
  const { tRole, majoriteFeminine } = useTerminologie();
  const { toast, showToast, clearToast } = useAgendaToast();
  const { hasDanceSection, universeId } = useTerminologyContext();

  const memberState = useTrombinoscopeMembers({ user, profileData, propGroupId, universeId, majoriteFeminine, t });
  const {
    currentGroupId,
    members,
    tagsDisponibles,
    instrumentsDisponibles,
    linkedInstruments,
    fieldsConfig,
    loading,
    error,
    effectiveUid,
    effectivePhotoURL,
    effectiveNoTrombiPhoto,
    effectiveUser,
    canSeePushStatus,
    getPupitreName,
    availableFilterTags
  } = memberState;

  const { getColorForInstrument } = useInstrumentColor(currentGroupId);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [selectedMember, setSelectedMember] = useState(null);

  const studio = useTrombinoscopeStudio({
    memberState,
    profileData,
    showToast,
    t
  });
  const { photoActions } = studio;

  const {
    filterInstrument,
    pupitreSections,
    regularByPupitre,
    renfortsList,
    totalFilteredCount,
    hasRenforts,
    filterBarProps
  } = useTrombinoscopeFilters(members, {
    hasDanceSection,
    universeId,
    instrumentsDisponibles,
    linkedInstruments,
    studioMode: studio.studioMode,
    onlyMissingPhotos: studio.onlyMissingPhotos
  });

  useHardwareBack(photoActions.showEditor, photoActions.closeEditor);
  useHardwareBack(!!lightboxPhoto, () => setLightboxPhoto(null));
  useHardwareBack(!!selectedMember, () => setSelectedMember(null));
  const handleContactUser = useCallback((memberId) => onContactUser?.(memberId), [onContactUser]);
  const liveSelectedMember = selectedMember
    ? (members.find((m) => m.id === selectedMember.id) || selectedMember)
    : null;

  return (
    <div className="flex flex-col gap-6">
      <AgendaToastBanner toast={toast} onClose={clearToast} floating={true} />
      <TrombinoscopeHeader currentGroupId={currentGroupId} onBack={onBack} t={t} />

      {effectiveUid && !effectivePhotoURL && (
        <TrombinoscopeMissingPhotoBanner
          isCompressing={photoActions.isCompressing}
          noTrombiPhoto={effectiveNoTrombiPhoto}
          onPickPhoto={() => photoActions.openFileImportForMember({ id: effectiveUid })}
          t={t}
        />
      )}

      {!loading && !error && (
        <TrombinoscopeFilterBar
          {...filterBarProps}
          availableFilterTags={availableFilterTags}
          studio={studio}
          t={t}
        />
      )}

      {loading ? (
        <TrombinoscopeLoadingSkeleton />
      ) : error ? (
        <TrombinoscopeStateBanner variant="error" message={error} onBack={onBack} t={t} />
      ) : (
        <div className="flex flex-col gap-4">
          {!currentGroupId && (
            <TrombinoscopeStateBanner variant="no-group" message={t('trombinoscope.noGroupWarning')} t={t} />
          )}
          {totalFilteredCount === 0 ? (
            <TrombinoscopeStateBanner variant="empty" message={t('trombinoscope.noMembers')} t={t} />
          ) : (
            <TrombinoscopeSectionsGrid
              regularByPupitre={regularByPupitre}
              renfortsList={renfortsList}
              hasRenforts={hasRenforts}
              filterInstrument={filterInstrument}
              pupitreSections={pupitreSections}
              user={effectiveUser}
              canSeePushStatus={canSeePushStatus}
              getColorForInstrument={getColorForInstrument}
              studio={studio}
              onSelectMember={(m) => setSelectedMember(m)}
              onEditPhoto={photoActions.handleEditPhoto}
              t={t}
              locale={locale}
            />
          )}
        </div>
      )}

      <TrombinoscopeAuxModals
        photoActions={photoActions}
        locale={locale}
        onComplete={studio.handleConfirmCroppedImage}
        lightboxPhoto={lightboxPhoto}
        onCloseLightbox={() => setLightboxPhoto(null)}
        t={t}
      />
      <MemberDetailModal
        member={liveSelectedMember}
        isOpen={Boolean(liveSelectedMember)}
        onClose={() => setSelectedMember(null)}
        isOnline={liveSelectedMember?.isOnline === true}
        isCurrentUser={Boolean(effectiveUid && liveSelectedMember?.id === effectiveUid)}
        fieldsConfig={fieldsConfig}
        tagsDisponibles={tagsDisponibles}
        majoriteFeminine={majoriteFeminine}
        getPupitreName={getPupitreName}
        studio={studio}
        onContactUser={handleContactUser}
        t={t}
        tRole={tRole}
        locale={locale}
        getColorForInstrument={getColorForInstrument}
      />
    </div>
  );
}
