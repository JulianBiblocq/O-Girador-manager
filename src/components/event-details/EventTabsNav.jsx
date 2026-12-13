import React from 'react';
import { HorizontalRibbonContainer } from '../navigation/HorizontalTabRibbon';
import { useTranslation } from '../LanguageContext';

/**
 * Barre de navigation par onglets pour la fiche détaillée d'un événement (Navigation Hub Cordel).
 * Affiche conditionnellement l'onglet « 🤝 Bénévoles » uniquement lorsque `showVolunteersTab` est actif.
 */
export default function EventTabsNav({
  activeTab,
  setActiveTab,
  canAccessAdminTab,
  attendeesCount = 0,
  _carsCount = 0,
  hasProgram = false,
  showVolunteersTab = false,
  volunteersBadge = null,
  volunteersBadgeTone = 'ocre',
  commentsCount = 0
}) {
  const { t } = useTranslation();
  const tabs = [
    {
      id: 'rsvp',
      label: t('agenda.myRsvp') || 'Mon RSVP',
      icon: '🎟️',
      badge: null
    },
    {
      id: 'logistics',
      label: t('agenda.tabLogisticsLabel') || 'Convoi & Présences',
      icon: '🚗',
      badge: attendeesCount > 0 ? `${attendeesCount}` : null
    },
    ...(showVolunteersTab ? [{
      id: 'volunteers',
      label: t('agenda.tabVolunteers') || 'Bénévoles',
      icon: '🤝',
      badge: volunteersBadge,
      tone: volunteersBadgeTone
    }] : []),
    {
      id: 'program',
      label: t('agenda.programToRevise') || 'Scène & Programme',
      icon: '🎵',
      badge: hasProgram ? '•' : null
    },
    {
      id: 'discussion',
      label: t('agenda.tabDiscussion') || 'Discussion',
      icon: '💬',
      badge: commentsCount > 0 ? `${commentsCount}` : null
    }
  ];

  if (canAccessAdminTab) {
    tabs.push({
      id: 'admin',
      label: t('agenda.tabManagementReport') || 'Gestion & Bilan',
      icon: '⚙️',
      badge: null
    });
  }

  return (
    <div className="w-full border-b-2 border-dashed border-cordel-master-dark/20 pb-2 mb-3 select-none">
      <HorizontalRibbonContainer activeTabId={activeTab} ariaLabel={t('eventDetailsUi.eventNavAriaLabel')}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const inactiveBadgeCls = tab.tone === 'vert'
            ? 'bg-[var(--color-cordel-vert)] text-white border-[var(--theme-border)]'
            : tab.id === 'volunteers'
              ? 'bg-[var(--color-cordel-ocre)] text-white border-[var(--theme-border)]'
              : 'bg-amber-100 text-amber-900 border-amber-300';

          return (
            <button
              key={tab.id}
              type="button"
              data-tab-id={tab.id}
              data-tab-active={isActive ? 'true' : 'false'}
              onClick={() => setActiveTab(tab.id)}
              className={`
                group shrink-0 whitespace-nowrap min-h-[40px] lg:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 lg:px-2.5 lg:py-1 rounded-[6px_8px_5px_7px] text-sm lg:text-xs font-black uppercase tracking-wider lg:tracking-wide transition-all cursor-pointer select-none border-2
                ${isActive
                  ? 'bg-cordel-bg border-encre-noire font-black text-cordel-wood shadow-[2.5px_2.5px_0px_0px_#181716] -translate-y-0.5'
                  : 'bg-cordel-bg-light/70 hover:bg-cordel-bg border-dashed border-encre-noire/30 font-bold text-encre-noire/75 hover:text-encre-noire shadow-xs'
                }
              `}
            >
              <span className="text-base">{tab.icon}</span>
              <span className="tracking-wide">{tab.label}</span>

              {tab.badge && (
                <span className={`ml-1 text-[9px] font-black px-1.5 py-0.2 rounded-full border leading-none ${isActive ? 'bg-cordel-wood text-white border-encre-noire' : inactiveBadgeCls}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </HorizontalRibbonContainer>
    </div>
  );
}
