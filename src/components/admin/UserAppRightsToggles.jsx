import React from 'react';
import { useTranslation } from '../LanguageContext';
import {
  APP_RIGHT_DESCRIPTORS,
  computeAppRightsQuotaFlags,
  resolveMemberActiveAppRights
} from '../../utils/systemAdminAppRightsHelper';

/**
 * Sous-composant pour les cases à cocher des droits d'écriture sur les applications satellites
 * (Sequenciador, Dançador, Cantador, Afinador, Orquestrador) dans la gestion des utilisateurs.
 */
export default function UserAppRightsToggles({
  userId,
  userItem = null,
  draftUserAppRights = {},
  savingId,
  activeAppRights = null,
  quotas = {},
  appRightsUsage = {},
  quotaFlags = null,
  onToggle
}) {
  const { t } = useTranslation();
  const resolvedRights = activeAppRights || resolveMemberActiveAppRights(userItem || {}, draftUserAppRights);
  const resolvedFlags = quotaFlags || computeAppRightsQuotaFlags(quotas, appRightsUsage);

  const getQuotaTitle = (isZero, isReached, hasRight) => {
    if (isZero && !hasRight) return t('adminMembersUi.quotaZeroTooltip');
    if (isReached && !hasRight) return t('adminMembersUi.quotaReachedTooltip');
    return undefined;
  };

  return (
    <div className="flex flex-col gap-1.5 border-t border-dashed border-cordel-master-dark/10 pt-3">
      <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
        {t('adminMembersUi.otherAppsWriteAccessLabel')}
      </label>
      <div className="flex flex-wrap gap-x-4 gap-y-2 mt-0.5">
        {APP_RIGHT_DESCRIPTORS.map((desc) => {
          const isChecked = Boolean(resolvedRights[desc.key]);
          const flags = resolvedFlags[desc.key] || { isZero: false, isReached: false };
          const blocked = (flags.isReached || flags.isZero) && !isChecked;
          const quotaValue = quotas[desc.key];
          const usedValue = appRightsUsage[desc.key] ?? 0;
          const title = getQuotaTitle(flags.isZero, flags.isReached, isChecked);

          return (
            <label
              key={desc.key}
              title={title}
              className={`flex items-center gap-1.5 cursor-pointer text-[9px] font-bold select-none hover:opacity-80 ${blocked ? 'opacity-50 grayscale cursor-not-allowed' : ''}`}
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={(e) => onToggle(userId, desc.key, e.target.checked)}
                disabled={savingId === userId || blocked}
                title={title}
                className="w-3 h-3 cursor-pointer"
              />
              <span>
                {t(desc.labelKey)}
                {quotaValue !== undefined && quotaValue !== null && (
                  <span className="text-[7px] text-cordel-master-dark ml-1">
                    ({usedValue}/{quotaValue})
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
