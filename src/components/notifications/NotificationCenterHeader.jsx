import React from 'react';

/**
 * En-tête du tiroir du Centre de Notifications internes (`NotificationCenter.jsx`).
 * Regroupe le titre, le compteur de non-lus et les actions globales (tout lire, tout effacer, fermer).
 */
export default function NotificationCenterHeader({
  unreadCount = 0,
  totalCount = 0,
  onMarkAllAsRead,
  onClearAll,
  onClose,
  t
}) {
  return (
    <div className="p-3.5 bg-cordel-bg border-b-2 border-encre-noire flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2">
        <span className="text-base">🔔</span>
        <h3 className="text-xs font-black uppercase tracking-wider text-encre-noire">
          {t('notifications.title')}
        </h3>
        {unreadCount > 0 && (
          <span className="px-1.5 py-0.5 text-[9px] font-black rounded bg-[var(--color-cordel-rouge,#8b2a1a)] text-white">
            {unreadCount > 1
              ? t('notifications.unreadBadgePlural', { count: unreadCount })
              : t('notifications.unreadBadgeSingular', { count: unreadCount })}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllAsRead}
            className="px-2 py-1 text-[9.5px] font-extrabold uppercase tracking-wide bg-white hover:bg-neutral-100 text-encre-noire border border-encre-noire rounded shadow-xs cursor-pointer active:translate-y-0.5 transition-all"
            title={t('notifications.markAllReadTooltip')}
          >
            {t('notifications.markAllRead')}
          </button>
        )}

        {totalCount > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="px-2 py-1 text-[9.5px] font-extrabold uppercase tracking-wide bg-white hover:bg-red-50 text-[var(--color-cordel-rouge,#8b2a1a)] border border-[var(--color-cordel-rouge,#8b2a1a)]/40 hover:border-[var(--color-cordel-rouge,#8b2a1a)] rounded shadow-xs cursor-pointer active:translate-y-0.5 transition-all"
            title={t('notifications.clearAllTooltip')}
          >
            {t('notifications.clearAll')}
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 text-encre-noire/70 hover:text-encre-noire hover:bg-encre-noire/10 rounded cursor-pointer transition-colors"
          title={t('notifications.closePanelTooltip')}
          aria-label={t('common.close')}
        >
          ✕
        </button>
      </div>
    </div>
  );
}
