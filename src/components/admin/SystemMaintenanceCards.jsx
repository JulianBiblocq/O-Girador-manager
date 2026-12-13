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
  translate,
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
            <span>{translate('pwa.maintenanceTitle', 'Maintenance & Cache')}</span>
            <Tooltip text="Recharge l'application et force le vidage des caches navigateurs pour appliquer les dernières mises à jour pour tous les utilisateurs." />
          </h4>
          <p className="text-[10px] opacity-75 font-semibold leading-relaxed">
            {translate('pwa.maintenanceDesc', 'Si des utilisateurs rencontrent des difficultés suite à une mise à jour, forcez la purge du cache local.')}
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
            <span>🧹 {translate('systemAdmin.helloAssoDeduplicateTitle', 'Dédoublonnage HelloAsso & Purge du Journal')}</span>
            <Tooltip text="Purge l'intégralité des écritures corrompues et reconstruit un Journal des Opérations unitaire et dédupliqué." />
          </h4>
          <p className="text-[10px] opacity-75 font-semibold leading-relaxed">
            {translate(
              'systemAdmin.helloAssoDeduplicateDesc',
              "Supprime les écritures HelloAsso éclatées ou dupliquées et reconstruit une écriture unique par paiement réel (Catégorie Cotisations, Marie 100 €, Yann 145 €, Hélène 145 € + Don 5 €)."
            )}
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
          {cleaningDuplicates ? 'Assainissement...' : '🧹 Purger & Assainir le Journal'}
        </CordelButton>
      </CordelCard>
    </>
  );
}
