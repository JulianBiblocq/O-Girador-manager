import React from 'react';
import { lazyWithRetry } from '../../utils/pwaUtils';
import WidgetMotMestre from '../WidgetMotMestre';
import WidgetAnnonces from '../WidgetAnnonces';
import WidgetForum from '../WidgetForum';
import DashboardBirthdaysOrdersDuo from './DashboardBirthdaysOrdersDuo';
import WidgetVideoALaUne from './WidgetVideoALaUne';
import DashboardWidgetSkeleton from './DashboardWidgetSkeleton';

const WidgetAgenda = lazyWithRetry(() => import('../WidgetAgenda'));
const WidgetDocuments = lazyWithRetry(() => import('../WidgetDocuments'));
const WidgetTreasury = lazyWithRetry(() => import('../WidgetTreasury'));

/**
 * Rendu unitaire d'un bloc de la grille d'accueil selon son identifiant.
 */
export default function DashboardWidgetCard({ widgetId, ctx }) {
  const {
    layout,
    user,
    profileData,
    currentProfile,
    effectiveUserTags,
    canUserPublishAnnonces,
    isSystemOrSuperAdminOrMestre,
    videoALaUne,
    hasOpenCampaign,
    permissionsMatrice,
    breakGlassActive,
    tagsDisponibles,
    installPromptAvailable,
    onTriggerInstall,
    onNavigateToView,
    onNotificationNavigate,
    onNavigateToPole,
    handleAgendaFocusModeChange,
    selectedEventForAgenda,
    setSelectedEventForAgenda
  } = ctx;

  switch (widgetId) {
    case 'motMestre':
      return (
        <WidgetMotMestre
          role={profileData?.role}
          isSystemAdmin={profileData?.isSystemAdmin}
          groupId={profileData?.groupId}
          profileData={profileData}
          onNavigateToView={onNavigateToView}
        />
      );
    case 'annonces':
      return (
        <WidgetAnnonces
          groupId={profileData?.groupId}
          profileData={currentProfile}
          role={currentProfile?.role}
          isSystemAdmin={currentProfile?.isSystemAdmin}
          user={user}
          onNavigateToView={onNavigateToView}
          onNotificationNavigate={onNotificationNavigate}
          onNavigateToPole={onNavigateToPole}
          permissionsMatrice={permissionsMatrice}
          canPublish={canUserPublishAnnonces}
          breakGlassActive={breakGlassActive}
          userTags={effectiveUserTags}
          installPromptAvailable={installPromptAvailable}
          onTriggerInstall={onTriggerInstall}
        />
      );
    case 'agenda':
      return (
        <React.Suspense fallback={<DashboardWidgetSkeleton minHeightClass="min-h-[380px]" showCards={true} />}>
          <WidgetAgenda
            role={currentProfile?.role}
            isSystemAdmin={currentProfile?.isSystemAdmin}
            groupId={currentProfile?.groupId}
            user={user}
            profileData={currentProfile}
            isDashboard={true}
            onFocusModeChange={handleAgendaFocusModeChange}
            onNavigateToView={onNavigateToView}
            selectedEvent={selectedEventForAgenda}
            setSelectedEvent={setSelectedEventForAgenda}
          />
        </React.Suspense>
      );
    case 'videoALaUne':
      return (
        <WidgetVideoALaUne
          videoALaUne={videoALaUne}
          groupId={currentProfile?.groupId}
          isAuthorized={isSystemOrSuperAdminOrMestre}
        />
      );
    case 'commandes':
      return (
        <DashboardBirthdaysOrdersDuo
          groupId={profileData?.groupId}
          user={user}
          profileData={profileData}
          currentProfile={currentProfile}
          hasOpenCampaign={hasOpenCampaign}
          showBirthdaysInLayout={false}
          showOrdersInLayout={true}
          onNavigateToView={onNavigateToView}
        />
      );
    case 'forum':
      return (
        <WidgetForum
          groupId={currentProfile?.groupId}
          profileData={currentProfile}
          breakGlassActive={breakGlassActive}
          tagsDisponibles={tagsDisponibles}
          onOpen={(target) => {
            if (target && typeof target === 'object') {
              onNavigateToView('forum', target);
            } else {
              onNavigateToView('forum', target ? { threadId: target } : null);
            }
          }}
        />
      );
    case 'documents':
      return (
        <React.Suspense fallback={<DashboardWidgetSkeleton minHeightClass="min-h-[160px]" />}>
          <WidgetDocuments
            role={currentProfile?.role}
            isSystemAdmin={currentProfile?.isSystemAdmin}
            groupId={currentProfile?.groupId}
            user={user}
            profileData={currentProfile}
          />
        </React.Suspense>
      );
    case 'tresorerie':
      return (
        <React.Suspense fallback={<DashboardWidgetSkeleton minHeightClass="min-h-[120px]" />}>
          <WidgetTreasury
            groupId={currentProfile?.groupId}
            profileData={currentProfile}
            user={user}
          />
        </React.Suspense>
      );
    case 'anniversaires':
      return (
        <DashboardBirthdaysOrdersDuo
          groupId={profileData?.groupId}
          user={user}
          profileData={profileData}
          currentProfile={currentProfile}
          hasOpenCampaign={hasOpenCampaign}
          showBirthdaysInLayout={true}
          showOrdersInLayout={layout.includes('commandes')}
          onNavigateToView={onNavigateToView}
        />
      );
    default:
      return null;
  }
}
