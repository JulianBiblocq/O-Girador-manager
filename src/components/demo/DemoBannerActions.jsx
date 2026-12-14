import React from 'react';
import CordelButton from '../CordelButton';
import { getEcosystemUrl } from '../../constants/ecosystemUrls';

/**
 * Groupe d'actions globales du bandeau Mode Démo (`DemoTopBanner`) :
 * bascule Mostrador ↔ Organizador, CTA viral « Équiper mon groupe » vers Orquestrador,
 * réinitialisation (compacte icône seule sur mobile `< sm` pour 0 débordement à `390px`) et sortie.
 */
export default function DemoBannerActions({
  currentIsVitrine,
  resetting,
  onToggleView,
  onReset,
  onExit,
  t
}) {
  const equipUrl = getEcosystemUrl('orquestrador', '/?utm_source=demo&utm_medium=banner');

  return (
    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 flex-wrap justify-end">
      <CordelButton
        variant="vert"
        size="small"
        onClick={onToggleView}
        className="text-[10px] py-0.5 px-2 font-bold uppercase tracking-wider cursor-pointer shadow-xs"
        title={currentIsVitrine ? t('demoBanner.btnManagerTitle') : t('demoBanner.btnVitrineTitle')}
      >
        {currentIsVitrine ? `🛠️ ${t('demoBanner.btnManager')}` : `🌍 ${t('demoBanner.btnVitrine')}`}
      </CordelButton>

      <a
        href={equipUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={t('demoBanner.btnEquipGroupTitle')}
        className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded border-2 border-encre-noire bg-amber-400 hover:bg-amber-300 text-stone-950 shadow-[1.5px_1.5px_0px_0px_#181716] transition-all cursor-pointer whitespace-nowrap"
      >
        <span>✨</span>
        <span className="sm:hidden">{t('demoBanner.btnEquipGroupShort')}</span>
        <span className="hidden sm:inline">{t('demoBanner.btnEquipGroup')}</span>
      </a>

      <CordelButton
        variant="ocre"
        size="small"
        onClick={onReset}
        disabled={resetting}
        className="text-[10px] py-0.5 px-1.5 sm:px-2 font-bold uppercase tracking-wider cursor-pointer"
        title={t('demoBanner.btnResetTitle')}
        aria-label={t('demoBanner.btnReset')}
      >
        <span>🔄</span>
        <span className="hidden sm:inline ml-1">
          {resetting ? t('demoBanner.btnResetting') : t('demoBanner.btnReset')}
        </span>
      </CordelButton>

      <CordelButton
        variant="rouge"
        size="small"
        onClick={onExit}
        className="text-[10px] py-0.5 px-2 font-bold uppercase tracking-wider cursor-pointer"
        title={t('demoBanner.btnExitTitle')}
      >
        🚪 {t('demoBanner.btnExit')}
      </CordelButton>
    </div>
  );
}
