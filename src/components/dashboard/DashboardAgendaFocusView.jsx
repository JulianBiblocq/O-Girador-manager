import React from 'react';
import { lazyWithRetry } from '../../utils/pwaUtils';
import { useTranslation } from '../LanguageContext';

const WidgetAgenda = lazyWithRetry(() => import('../WidgetAgenda'));

/**
 * Vue plein écran du bloc Agenda lorsque l'utilisateur ouvre un événement
 * depuis l'accueil en mode focus.
 */
export default function DashboardAgendaFocusView({
  user,
  profileData,
  onFocusModeChange,
  onNavigateToView,
  selectedEvent,
  setSelectedEvent
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4 text-left max-w-4xl mx-auto w-full select-none min-h-screen justify-center items-stretch py-4 px-1">
      <React.Suspense
        fallback={
          <div className="flex-1 flex flex-col justify-center items-center py-12">
            <div className="animate-spin text-4xl mb-4 select-none">⏳</div>
            <span className="font-bold text-xs uppercase tracking-widest text-cordel-master-dark opacity-75">
              {t('lot9Ui.loadingAgenda')}
            </span>
          </div>
        }
      >
        <WidgetAgenda
          role={profileData?.role}
          isSystemAdmin={profileData?.isSystemAdmin}
          groupId={profileData?.groupId}
          user={user}
          profileData={profileData}
          isDashboard={true}
          onFocusModeChange={onFocusModeChange}
          onNavigateToView={onNavigateToView}
          selectedEvent={selectedEvent}
          setSelectedEvent={setSelectedEvent}
        />
      </React.Suspense>
    </div>
  );
}
