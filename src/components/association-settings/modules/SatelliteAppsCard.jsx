import React from 'react';
import { useTranslation } from '../../LanguageContext';
import CordelCard from '../../CordelCard';
import { DEFAULT_ECOSYSTEM_ACCESS, DEFAULT_ENABLED_MODULES } from '../../../hooks/useAssociationSettings';

const APPS_CONFIG = [
  { key: 'sequenciador', name: 'Sequenciador', icon: '🎛️', descKey: 'settings.modules.satelliteApps.sequenciadorDesc', desc: 'Studio rythmique & métronome interactif', enabled: true },
  { key: 'dancador', name: 'Dançador', icon: '💃', descKey: 'settings.modules.satelliteApps.dancadorDesc', desc: 'Simulateur de chorégraphies & pas de danse', enabled: true },
  { key: 'cantador', name: 'Cantador', icon: '🎤', descKey: 'settings.modules.satelliteApps.cantadorDesc', desc: 'Carnet de chants & prompteur de toadas', enabled: true },
  { key: 'afinador', name: 'Afinador', icon: '🎚️', descKey: 'settings.modules.satelliteApps.afinadorDesc', desc: 'Accordeur acoustique multi-univers', enabled: true },
  { key: 'vitrine', name: 'Mostrador', icon: '🌐', descKey: 'settings.modules.satelliteApps.vitrineDesc', desc: "Site vitrine public de l'association", enabled: true }
].filter((app) => app.enabled !== false);

/**
 * Carte des Applications Satellites de l'Écosystème O Girador et options transversales.
 * Synchronise `satelliteApps`, `ecosystemAccess` et `enabledModules.vitrine` sans contradiction.
 */
export default function SatelliteAppsCard({ formData = {}, handleChange, saving }) {
  const { t } = useTranslation();
  const baseAccess = {
    ...DEFAULT_ECOSYSTEM_ACCESS,
    ...(formData.ecosystemAccess || {}),
    ...(formData.satelliteApps || {})
  };
  const enabledModules = formData.enabledModules || DEFAULT_ENABLED_MODULES;

  const isAppActive = (appKey) => {
    if (appKey === 'vitrine') {
      return baseAccess.vitrine !== false && enabledModules.vitrine !== false;
    }
    return baseAccess[appKey] !== false;
  };

  const handleToggleEcosystem = (key, isChecked) => {
    const nextApps = { ...baseAccess, [key]: isChecked };
    handleChange('ecosystemAccess', nextApps);
    handleChange('satelliteApps', nextApps);
    if (key === 'vitrine') {
      const nextModules = { ...enabledModules, vitrine: isChecked };
      delete nextModules.monParcoursAtelier;
      handleChange('enabledModules', nextModules);
    }
  };

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="p-4 mb-4">
      <div className="mb-3 pb-2 border-b border-dashed border-cordel-master-dark/20 text-left">
        <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1.5">
          🚀 {t('settings.modules.modulesSwitchesTable.ecosystemApps')}
        </h3>
        <p className="text-[10px] text-cordel-master-dark/70 font-semibold mt-0.5">
          {t('settings.modules.satelliteApps.cardSubtitle')}
        </p>
      </div>

      {/* Grille des applications satellites */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5 text-left mb-3">
        {APPS_CONFIG.map((app) => {
          const isEnabled = isAppActive(app.key);
          return (
            <div
              key={app.key}
              className={`p-2.5 rounded border transition-all flex items-center justify-between gap-2 w-full ${
                isEnabled ? 'bg-white border-encre-noire/30 shadow-2xs' : 'bg-stone-100 border-stone-200 opacity-60'
              }`}
            >
              <div className="flex items-center gap-2 pr-1 flex-1 min-w-0">
                <span className="text-lg shrink-0">{app.icon}</span>
                <div className="flex flex-col flex-1 min-w-0 break-words">
                  <span className="text-[11px] font-black text-encre-noire">{app.name}</span>
                  <span className="text-[8px] text-stone-500 font-medium leading-tight">
                    {t(app.descKey) || app.desc}
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isEnabled}
                onChange={(e) => handleToggleEcosystem(app.key, e.target.checked)}
                disabled={saving}
                className="w-4 h-4 cursor-pointer accent-[var(--color-cordel-vert,#2d6a4f)] shrink-0"
              />
            </div>
          );
        })}
      </div>

      {/* Option transversale : Statut de présence en ligne */}
      <div className="pt-2 border-t border-dashed border-cordel-master-dark/15 text-left">
        <label className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 w-full p-2 rounded bg-white border border-stone-200 cursor-pointer">
          <div className="flex items-center gap-2 flex-1 min-w-0 break-words">
            <span className="shrink-0">🟢</span>
            <span className="text-[10.5px] font-bold text-stone-700">
              {t('settings.modules.modulesSwitchesTable.pastillesDeStatutEnLigne') || 'Pastilles de statut en ligne (visibilité des membres connectés)'}
            </span>
          </div>
          <input
            type="checkbox"
            checked={formData.activerPresenceEnLigne !== false}
            onChange={(e) => handleChange('activerPresenceEnLigne', e.target.checked)}
            disabled={saving}
            className="w-4 h-4 cursor-pointer accent-[var(--color-cordel-vert,#2d6a4f)] shrink-0"
          />
        </label>
      </div>
    </CordelCard>
  );
}
