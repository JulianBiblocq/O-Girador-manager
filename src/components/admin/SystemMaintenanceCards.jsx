/**
 * Cartes de maintenance système (Purge cache PWA & Dédoublonnage HelloAsso)
 * extraites de `SystemAdminPanel.jsx` conformément à la loi des lignes utiles.
 */

import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import Tooltip from '../Tooltip';

export default function SystemMaintenanceCards({
  t,
  onForceUpdate,
  onCleanHelloAssoDuplicates,
  cleaningDuplicates
}) {
  return (
    <>
      {/* Carte Maintenance & Cache PWA */}
      <CordelCard variant="ocre" useExtremeBorder={false} className="p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
        <div className="flex flex-col gap-1">
          <h4 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1.5">
            <span>{t('pwa.maintenanceTitle')}</span>
            <Tooltip text={t('adminMembersUi.pwaMaintenanceTooltip')} />
          </h4>
          <p className="text-[10px] opacity-75 font-semibold leading-relaxed">
            {t('pwa.maintenanceDesc')}
          </p>
        </div>
        <CordelButton
          type="button"
          variant="default"
          onClick={onForceUpdate}
          useExtremeBorder={true}
          className="py-2.5 px-4 text-xs font-black uppercase tracking-wider shrink-0 !bg-cordel-wood !text-cordel-bg-light"
        >
          ⚡ {t('pwa.forceUpdateBtn')}
        </CordelButton>
      </CordelCard>

      {/* Carte Dédoublonnage HelloAsso & Purge du Journal */}
      <CordelCard variant="ocre" useExtremeBorder={false} className="p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
        <div className="flex flex-col gap-1">
          <h4 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1.5">
            <span>🧹 {t('adminMembersUi.helloAssoDeduplicateTitle')}</span>
            <Tooltip text={t('adminMembersUi.helloAssoDeduplicateTooltip')} />
          </h4>
          <p className="text-[10px] opacity-75 font-semibold leading-relaxed">
            {t('adminMembersUi.helloAssoDeduplicateDesc')}
          </p>
        </div>
        <CordelButton
          type="button"
          variant="default"
          onClick={onCleanHelloAssoDuplicates}
          disabled={cleaningDuplicates}
          useExtremeBorder={true}
          className="py-2.5 px-4 text-xs font-black uppercase tracking-wider shrink-0 !bg-cordel-wood !text-cordel-bg-light"
        >
          {cleaningDuplicates ? t('adminMembersUi.cleaningInProgress') : `🧹 ${t('adminMembersUi.cleanJournalBtn')}`}
        </CordelButton>
      </CordelCard>
    </>
  );
}
