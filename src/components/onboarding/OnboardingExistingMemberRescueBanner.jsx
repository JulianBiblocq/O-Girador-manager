/**
 * Bandeau de secours ultra-visible en haut de l'écran Onboarding (Nouveau Profil).
 * Permet à un membre existant projeté par erreur sur l'écran d'inscription (ex. nouvel appareil,
 * cache vierge ou mauvais compte Google/e-mail) de :
 * 1. Forcer le rechargement serveur de son profil (`getDocFromServer(doc(db, 'users', user.uid))`)
 * 2. Se déconnecter proprement (`signOut(auth)`) pour revenir sur `Login.jsx` en mode « Se connecter »
 */

import React, { useState } from 'react';
import { doc, getDocFromServer, getDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { auth, db } from '../../firebase';
import { reconcilePreExistingMember } from '../../services/memberService';
import { useTranslation } from '../LanguageContext';

export default function OnboardingExistingMemberRescueBanner({
  user,
  groupId,
  onProfileRecovered,
  onSignOut
}) {
  const { t } = useTranslation();
  const [reloading, setReloading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Relance la lecture serveur du profil Firestore (et la réconciliation par e-mail)
  const handleReloadProfile = async () => {
    if (!user?.uid || reloading) return;
    setReloading(true);
    setFeedbackMsg('');

    try {
      const userRef = doc(db, 'users', user.uid);
      let snap = null;
      try {
        snap = await getDocFromServer(userRef);
      } catch {
        snap = await getDoc(userRef);
      }

      if (snap && snap.exists()) {
        const data = { uid: snap.id, id: snap.id, ...snap.data() };
        if (onProfileRecovered) {
          onProfileRecovered(data);
        }
        return;
      }

      // Tentative de réconciliation par adresse e-mail si une fiche existe sous un autre ID
      if (user.email) {
        const reconciled = await reconcilePreExistingMember(user, groupId);
        if (reconciled) {
          if (onProfileRecovered) {
            onProfileRecovered(reconciled);
          }
          return;
        }
      }

      setFeedbackMsg(
        t('onboardingUi.rescueNoProfileFound', { email: user.email || t('onboardingUi.rescueThisAccount') })
      );
    } catch (err) {
      console.warn('OnboardingRescueBanner - Erreur rechargement serveur :', err);
      setFeedbackMsg(t('onboardingUi.rescueNetworkError'));
    } finally {
      setReloading(false);
    }
  };

  // Déconnecte proprement la session et renvoie sur Login.jsx en mode « Se connecter »
  const handleSwitchAccount = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      if (onSignOut) {
        await onSignOut();
      } else {
        await signOut(auth);
      }
      if (typeof window !== 'undefined') {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.pathname = '/login';
        cleanUrl.searchParams.delete('mode');
        cleanUrl.searchParams.delete('signup');
        cleanUrl.searchParams.delete('inscription');
        window.history.pushState({}, '', cleanUrl.pathname + cleanUrl.search);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    } catch (err) {
      console.error('OnboardingRescueBanner - Erreur déconnexion :', err);
      setSigningOut(false);
    }
  };

  return (
    <div className="mb-4 px-3 py-2 bg-[var(--cordel-paper,#fef3c7)]/70 border border-dashed border-[var(--theme-border-color,#181716)]/45 rounded-[var(--theme-border-radius,8px)] text-left flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        <p className="text-[11px] font-black uppercase tracking-wider text-[var(--color-cordel-rouge,#8b2a1a)] flex items-center gap-1.5">
          <span>🔑</span>
          <span>{t('onboardingUi.rescueTitle')}</span>
        </p>
        {user?.email && (
          <p className="text-[10px] font-semibold text-[var(--cordel-text,#181716)]/75 truncate max-w-full">
            {t('onboardingUi.rescueCurrentSession')} <span className="underline">{user.email}</span>
          </p>
        )}
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={handleReloadProfile}
          disabled={reloading || signingOut}
          className="py-1 px-2.5 bg-[var(--color-cordel-vert,#2d6a4f)] text-white font-black text-[10px] uppercase tracking-wider rounded border border-[var(--theme-border-color,#181716)] cursor-pointer flex items-center gap-1 disabled:opacity-60"
        >
          <span>🔄</span>
          <span>{reloading ? t('onboardingUi.rescueChecking') : t('onboardingUi.rescueReloadProfile')}</span>
        </button>
        <button
          type="button"
          onClick={handleSwitchAccount}
          disabled={reloading || signingOut}
          className="py-1 px-2.5 bg-white/90 hover:bg-white text-[var(--color-cordel-rouge,#8b2a1a)] font-black text-[10px] uppercase tracking-wider rounded border border-[var(--color-cordel-rouge,#8b2a1a)]/50 cursor-pointer flex items-center gap-1 disabled:opacity-60"
        >
          <span>🚪</span>
          <span>{signingOut ? t('onboardingUi.rescueSigningOut') : t('onboardingUi.rescueSwitchAccount')}</span>
        </button>
      </div>
      {feedbackMsg && (
        <p className="mt-1 p-1.5 rounded bg-[var(--cordel-bg,#f4ecd8)] border border-[var(--color-cordel-ocre,#c05621)] text-[10px] font-bold text-[var(--color-cordel-rouge,#8b2a1a)] leading-snug">
          ⚠️ {feedbackMsg}
        </p>
      )}
    </div>
  );
}

