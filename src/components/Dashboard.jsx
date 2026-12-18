import React, { useState, useMemo, useCallback } from 'react';
import WidgetValidations from './dashboard/WidgetValidations';
import DashboardWidgetsGrid from './dashboard/DashboardWidgetsGrid';
import DashboardAgendaFocusView from './dashboard/DashboardAgendaFocusView';
import { shouldShowInstrumentReminderBanner } from './dashboard/dashboardWidgetVisibilityUtils';
import { useDashboardWidgetsData } from '../hooks/useDashboardWidgetsData';
import { useTranslation } from './LanguageContext';
import { useTerminologie } from '../hooks/useTerminologie';
import InstrumentReminderBanner from './dashboard/InstrumentReminderBanner';
import NotificationBanner from './dashboard/NotificationBanner';
import DashboardProfileHeader from './dashboard/DashboardProfileHeader';
import AdminSetupHomeCard from './setup-guide/AdminSetupHomeCard';
import PushActivationModal from './dashboard/PushActivationModal';
import PushTutorialModal from './dashboard/PushTutorialModal';
import { usePresenceContext } from '../context/PresenceContext';
import { canPublishAnnonces } from '../utils/permissionUtils';
import { resolveEffectiveUserTags } from '../utils/tagUtils';
import HeaderBrandTitle from './common/HeaderBrandTitle';
import { useViewSimulator } from '../context/ViewSimulatorContext';

/**
 * Tableau de bord d'accueil de l'espace membre Organizador.
 * Orchestre l'en-tête profil, les bannières contextuelles, le mode focus Agenda
 * et la grille dynamique des cartes configurées pour l'association.
 */
export default function Dashboard({
  user,
  profileData,
  onNavigateToTrombi: _onNavigateToTrombi,
  onNavigateToView,
  onNotificationNavigate = null,
  onNavigateToPole = null,
  onSignOut: _onSignOut,
  installPromptAvailable,
  onTriggerInstall,
  permissionsMatrice: _permissionsMatrice,
  breakGlassActive = false,
  tagsDisponibles = [],
  hasAccessConfig = false,
  associationData = null
}) {
  const { tRole } = useTerminologie();
  const { t } = useTranslation();
  const { isPresenceEnabled } = usePresenceContext();

  const { isSimulating, effectiveProfile, effectiveUserTags: simTags } = useViewSimulator();
  const currentProfile = isSimulating && effectiveProfile ? effectiveProfile : profileData;

  const isSystemOrSuperAdminOrMestre = Boolean(
    !isSimulating &&
      (currentProfile?.isSystemAdmin ||
        currentProfile?.role === 'super-admin' ||
        currentProfile?.role === 'mestre')
  );

  const effectiveUserTags = useMemo(() => {
    if (isSimulating && simTags && simTags.length > 0) return simTags;
    return resolveEffectiveUserTags(currentProfile?.tags || [], tagsDisponibles);
  }, [isSimulating, simTags, currentProfile?.tags, tagsDisponibles]);

  const canUserPublishAnnonces = useMemo(
    () => canPublishAnnonces(currentProfile, _permissionsMatrice, effectiveUserTags, breakGlassActive),
    [currentProfile, _permissionsMatrice, effectiveUserTags, breakGlassActive]
  );

  const [agendaFocusMode, setAgendaFocusMode] = useState(false);
  const [selectedEventForAgenda, setSelectedEventForAgenda] = useState(null);

  const handleAgendaFocusModeChange = useCallback((isFocused) => {
    setAgendaFocusMode(isFocused);
    if (!isFocused) setSelectedEventForAgenda(null);
  }, []);

  const handleOpenEvent = useCallback((event) => {
    setAgendaFocusMode(true);
    setSelectedEventForAgenda(event);
  }, []);

  const widgetsData = useDashboardWidgetsData({
    user,
    profileData,
    currentProfile,
    effectiveUserTags,
    canUserPublishAnnonces,
    isSystemOrSuperAdminOrMestre
  });

  if (agendaFocusMode) {
    return (
      <DashboardAgendaFocusView
        user={user}
        profileData={profileData}
        onFocusModeChange={handleAgendaFocusModeChange}
        onNavigateToView={onNavigateToView}
        selectedEvent={selectedEventForAgenda}
        setSelectedEvent={setSelectedEventForAgenda}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 w-full max-w-full pt-1.5 md:pt-0">
      {/* En-tête mobile (sur grand écran, fusionné dans l'en-tête de LayoutShell) */}
      <div className="lg:hidden flex justify-center items-center py-2 border-b-2 border-dashed border-cordel-master-dark/30 select-none">
        <HeaderBrandTitle titleSize="text-2xl sm:text-3xl" />
      </div>

      <NotificationBanner user={user} profileData={currentProfile} />

      <DashboardProfileHeader
        user={user}
        profileData={profileData}
        t={t}
        tRole={tRole}
        isPresenceEnabled={isPresenceEnabled}
        onNavigateToView={onNavigateToView}
      />

      <AdminSetupHomeCard
        hasAccessConfig={hasAccessConfig}
        groupId={currentProfile?.groupId || profileData?.groupId}
        uid={user?.uid || profileData?.uid}
        associationData={associationData || widgetsData.associationDocData}
      />

      {shouldShowInstrumentReminderBanner(profileData) && (
        <InstrumentReminderBanner onNavigateToView={onNavigateToView} />
      )}

      {installPromptAvailable && (
        <div className="flex flex-col gap-2 -mt-2 mb-1">
          <button
            type="button"
            onClick={onTriggerInstall}
            className="w-full py-2.5 font-extrabold flex items-center justify-center gap-2 bg-[var(--color-cordel-vert)] text-white border-2 border-encre-noire rounded-[8px_12px_9px_11px] shadow-[2px_2px_0px_0px_var(--color-encre-noire)] hover:scale-[1.01] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-105 transition-all text-xs"
          >
            📱 {t('dashboard.installApp')}
          </button>
        </div>
      )}

      <WidgetValidations
        groupId={profileData?.groupId}
        user={user}
        profileData={currentProfile || profileData}
        associationData={associationData || widgetsData.associationDocData}
        tagsDisponibles={tagsDisponibles}
        onOpenEvent={handleOpenEvent}
        onNavigateToView={onNavigateToView}
      />

      <DashboardWidgetsGrid
        {...widgetsData}
        user={user}
        profileData={profileData}
        currentProfile={currentProfile}
        effectiveUserTags={effectiveUserTags}
        canUserPublishAnnonces={canUserPublishAnnonces}
        isSystemOrSuperAdminOrMestre={isSystemOrSuperAdminOrMestre}
        permissionsMatrice={_permissionsMatrice}
        breakGlassActive={breakGlassActive}
        tagsDisponibles={tagsDisponibles}
        installPromptAvailable={installPromptAvailable}
        onTriggerInstall={onTriggerInstall}
        onNavigateToView={onNavigateToView}
        onNotificationNavigate={onNotificationNavigate}
        onNavigateToPole={onNavigateToPole}
        handleAgendaFocusModeChange={handleAgendaFocusModeChange}
        selectedEventForAgenda={selectedEventForAgenda}
        setSelectedEventForAgenda={setSelectedEventForAgenda}
      />

      <PushActivationModal user={user} profileData={profileData} />
      <PushTutorialModal />
    </div>
  );
}
