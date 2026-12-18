/**
 * Panneau dédié de réinitialisation de mot de passe via Brevo.
 * Remplace l'ancien envoi natif Firebase et bannit tout window.alert() au profit
 * de bandeaux Cordel intégrés et d'une confirmation neutre pédagogique (FR | PT-BR).
 */

import React, { useState } from 'react';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { requestPasswordResetViaBrevo } from '../../services/memberAccessService';

export default function PasswordResetPanel({
  email,
  onEmailChange,
  groupId = '',
  locale = 'fr',
  onBackToLogin,
  onGoogleLogin
}) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMessage(t('login.errorInvalidEmail') || 'Adresse e-mail invalide.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    setResetSent(false);
    try {
      await requestPasswordResetViaBrevo({
        email: cleanEmail,
        groupId,
        locale: locale || 'fr'
      });
      setResetSent(true);
    } catch (err) {
      console.error('PasswordResetPanel - Erreur appel Brevo :', err);
      setErrorMessage(
        t('login.resetRequestError') ||
          "Le service d'envoi d'e-mails est temporairement indisponible. Vérifiez votre connexion ou réessayez dans quelques instants."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 text-left">
      <p className="text-sm leading-relaxed text-cordel-master-dark/80 px-2 text-center">
        {t('login.resetPasswordDesc')}
      </p>

      {resetSent ? (
        <div className="p-3.5 bg-[var(--cordel-paper,#fef3c7)] border-[var(--theme-border-width,2px)] border-[var(--theme-border-style,solid)] border-[var(--color-cordel-vert,#2d6a4f)] rounded-[var(--theme-border-radius,6px)] text-xs text-[var(--cordel-text,#181716)] space-y-2.5 my-1 shadow-[3px_3px_0px_0px_var(--theme-shadow-color,#181716)]">
          <p className="font-black text-[var(--color-cordel-vert,#2d6a4f)] leading-relaxed">
            ✓ {t('login.resetEmailNeutralConfirmation') ||
              "Si un compte ou une adhésion correspond à cette adresse, un e-mail signé O Girador (contact@o-girador.com) vient de vous être envoyé. Pensez à vérifier votre dossier des courriers indésirables (spams) si rien n'apparaît sous 2 minutes."}
          </p>
          <p className="text-[11px] font-semibold opacity-90 leading-relaxed">
            {t('login.resetGoogleReminder') ||
              "Astuce : si vous aviez créé votre accès avec Google, vous pouvez aussi cliquer directement sur « Continuer avec Google » ci-dessous."}
          </p>
          {onGoogleLogin && (
            <button
              type="button"
              onClick={onGoogleLogin}
              className="w-full py-2 px-3 bg-[var(--cordel-bg,#f4ecd8)] hover:bg-white font-extrabold text-[11px] uppercase tracking-wider rounded border-[var(--theme-border-width,2px)] border-[var(--theme-border-style,solid)] border-[var(--theme-border-color,#181716)] shadow-[2px_2px_0px_0px_var(--theme-shadow-color,#181716)] cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>🌐</span>
              <span>{t('login.continueWithGoogleBtn') || 'Continuer avec Google'}</span>
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
              {t('login.email')}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                onEmailChange(e.target.value);
                if (errorMessage) setErrorMessage('');
              }}
              disabled={loading}
              className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
              placeholder={t('lot9Ui.authEmailPlaceholder')}
              autoComplete="email"
            />
          </div>

          {errorMessage && (
            <div className="p-2.5 rounded border-[var(--theme-border-width,2px)] border-[var(--color-cordel-rouge,#8b2a1a)] bg-[var(--cordel-paper,#fef2f2)] text-[11px] font-bold text-[var(--color-cordel-rouge,#8b2a1a)]">
              ⚠️ {errorMessage}
            </div>
          )}

          <CordelButton
            variant="ocre"
            useExtremeBorder={true}
            disabled={loading || !String(email || '').trim()}
            className="w-full py-2.5 mt-2 font-bold uppercase text-xs tracking-wider"
          >
            {loading ? t('common.loading') : t('login.sendResetLink')}
          </CordelButton>
        </form>
      )}

      <div className="text-center mt-2">
        <button
          type="button"
          onClick={onBackToLogin}
          className="text-[10px] font-bold text-cordel-wood hover:underline cursor-pointer"
        >
          ← {t('login.backToLogin')}
        </button>
      </div>
    </div>
  );
}
