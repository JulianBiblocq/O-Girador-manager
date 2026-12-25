import React from 'react';
import EcosystemAppLauncher from './EcosystemAppLauncher';
import HeaderBrandTitle from '../common/HeaderBrandTitle';
import OnlineStatusWidget from '../OnlineStatusWidget';
import NotificationCenter from '../notifications/NotificationCenter';
import LanguageToggle from '../common/LanguageToggle';
import InteractiveManualButton from '../guide-manual/InteractiveManualButton';

/**
 * Barre d'en-tête Desktop épurée de l'Accueil (`LayoutShell`, Mode Cliquet).
 * Intègre le lanceur d'applications, la recherche rapide `Ctrl+K`, le sceau central,
 * le bouton Manuel Interactif, la présence, les notifications et la bascule de langue.
 */
export default function AccueilDesktopHeaderBar({
  urls,
  associationData,
  currentGroupId,
  currentPole,
  currentTab,
  setIsCommandPaletteOpen,
  isDefisAuthorized,
  activeLobbyRoom,
  setActiveGameRoomId,
  onlineMembers,
  onlineCount,
  isPresenceEnabled,
  currentUserId,
  currentProfile,
  profileData,
  onStartDirectChat,
  handleCreateGameRoom,
  handleJoinGameRoom,
  onNotificationNavigate,
  unreadPrivateMessagesCount,
  t
}) {
  return (
    <div className="hidden lg:grid lg:grid-cols-3 items-center w-full border-b-2 border-dashed border-cordel-master-dark/25 pb-3 mb-2 pt-1 select-none shrink-0">
      <div className="flex items-center justify-start gap-2">
        <EcosystemAppLauncher urls={urls} associationData={associationData} currentGroupId={currentGroupId} />
        <button
          type="button"
          onClick={() => setIsCommandPaletteOpen(true)}
          className="px-2.5 py-1 min-h-[34px] border-2 border-encre-noire bg-cordel-bg-light hover:bg-white text-encre-noire rounded-[6px_9px_7px_8px] shadow-[1.5px_1.5px_0px_0px_#181716] hover:scale-[1.03] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer flex items-center gap-1.5 transition-all text-xs font-black select-none"
          title={t('menu.quickSearchBtn')}
          aria-label={t('shellUi.commandPaletteAria')}
        >
          <span>🔍</span>
          <span className="text-[11px] font-bold opacity-80">{t('shellUi.searchTriggerLabel')}</span>
          <span className="text-[9.5px] font-mono opacity-60 bg-encre-noire/10 px-1 py-0.5 rounded hidden xl:inline">
            {t('lot9Ui.shortcutCtrlK')}
          </span>
        </button>
      </div>

      <div className="flex justify-center items-center">
        <HeaderBrandTitle titleSize="text-2xl xl:text-3xl" />
      </div>

      <div className="flex items-center justify-end gap-2">
        {isDefisAuthorized && activeLobbyRoom && (
          <button
            type="button"
            onClick={() => setActiveGameRoomId(activeLobbyRoom.id)}
            className="animate-bounce inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[34px] bg-[var(--color-cordel-vert)] text-white border-2 border-encre-noire rounded-[6px_9px_7px_8px] shadow-[1.5px_1.5px_0px_0px_#181716] text-[10px] font-black uppercase tracking-wider cursor-pointer select-none hover:scale-105 active:scale-95 transition-all"
            title={t('shellUi.openChallengeTooltip')}
          >
            <span className="text-xs">🏆</span>
            <span>{t('shellUi.openChallengeBadge')}</span>
            <span className="bg-white/20 text-white text-[9px] px-1.5 py-0.2 rounded-full font-mono">
              {Object.keys(activeLobbyRoom.players || {}).length}/4
            </span>
          </button>
        )}

        <InteractiveManualButton currentPole={currentPole} currentTab={currentTab} />

        <OnlineStatusWidget
          onlineMembers={onlineMembers}
          onlineCount={onlineCount}
          isPresenceEnabled={isPresenceEnabled}
          currentUserId={currentUserId}
          currentUserProfile={currentProfile}
          onStartDirectChat={onStartDirectChat}
          activeLobbyRoom={activeLobbyRoom}
          onOpenLobby={(roomId) => setActiveGameRoomId(roomId)}
          onCreateRoom={handleCreateGameRoom}
          onJoinRoom={handleJoinGameRoom}
          isDefisAuthorized={isDefisAuthorized}
        />

        <NotificationCenter
          currentUser={profileData || currentProfile}
          groupId={currentGroupId}
          onNavigateToUrl={onNotificationNavigate}
          unreadPrivateMessagesCount={unreadPrivateMessagesCount}
        />

        <LanguageToggle className="min-h-[34px] px-2.5 border-2 border-encre-noire bg-cordel-bg-light hover:bg-white rounded-[6px_9px_7px_8px] shadow-[1.5px_1.5px_0px_0px_#181716]" />
      </div>
    </div>
  );
}
