import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import PostTrialWishesCard from './PostTrialWishesCard';
import { useTranslation } from '../LanguageContext';
import { isDemoMode } from '../../demo/demoManager';
import DemoTopBanner from '../demo/DemoTopBanner';

/**
 * Écran d'attente affiché aux membres nouvellement inscrits dont le compte (isNew === true)
 * n'a pas encore été validé par un administrateur / le bureau de l'association.
 */
export default function PendingValidationScreen({ profileData, branding, onSignOut }) {
  const { t } = useTranslation();
  const logoSrc = branding?.logoUrl || '/og-girador-frame.svg';

  const handleReload = () => {
    window.location.reload();
  };

  return (
    <div className="relative isolate min-h-screen w-full flex flex-col bg-cordel-bg text-encre-noire force-light-theme">
      <div aria-hidden="true" className="organizador-wallpaper-layer" />
      {isDemoMode() && <DemoTopBanner />}
      <div className="relative z-10 flex-1 w-full flex flex-col justify-center items-center p-4">
      <div className="max-w-xl w-full flex flex-col gap-5 text-center items-center">
        {/* Logo de l'association */}
        {logoSrc && (
          <img
            src={logoSrc}
            alt={t('authScreens.pending.logoAlt')}
            className="max-w-xs max-h-32 object-contain w-auto h-auto mb-2 select-none"
          />
        )}

        <CordelCard variant="default" useExtremeBorder={true} className="p-6 flex flex-col gap-4 items-center w-full">
          {/* Badge d'attente Ocre ambré */}
          <div className="w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-950/40 border-2 border-dashed border-amber-600/40 flex items-center justify-center text-3xl mb-1 shadow-xs">
            ⏳
          </div>

          <h2 className="font-black text-base sm:text-lg uppercase tracking-wider text-cordel-wood">
            {t('authScreens.pending.title')}
          </h2>

          <p className="text-xs text-cordel-master-dark font-medium leading-relaxed">
            {t('authScreens.pending.greetingPrefix')}{' '}
            <strong className="text-encre-noire">{profileData?.prenom} {profileData?.nom}</strong>,{' '}
            {t('authScreens.pending.greetingSuffix')}
          </p>

          <div className="p-3.5 bg-amber-50/90 dark:bg-amber-950/20 border-2 border-dashed border-amber-600/30 rounded text-xs text-amber-900 dark:text-amber-300 font-bold leading-relaxed text-left w-full">
            <span>ℹ️</span> {t('authScreens.pending.infoText')}
          </div>

          {/* Boutons d'action : Vérifier / Se Déconnecter */}
          <div className="flex flex-col sm:flex-row gap-2.5 w-full mt-2">
            <CordelButton
              variant="vert"
              useExtremeBorder={true}
              onClick={handleReload}
              className="flex-1 py-2.5 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5"
            >
              🔄 {t('authScreens.pending.checkStatusBtn')}
            </CordelButton>

            <CordelButton
              variant="rouge"
              useExtremeBorder={true}
              onClick={onSignOut}
              className="flex-1 py-2.5 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5"
            >
              🚪 {t('authScreens.pending.signOutBtn')}
            </CordelButton>
          </div>
        </CordelCard>

        {/* 🥁 Encart d'action Cordel : Choix des instruments post-séances d'essai */}
        <div className="w-full">
          <PostTrialWishesCard profileData={profileData} />
        </div>

        <p className="text-[10px] text-cordel-master-dark/60 font-semibold uppercase tracking-widest">
          {t('authScreens.pending.footer')}
        </p>
      </div>
      </div>
    </div>
  );
}
