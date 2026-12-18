/**
 * Bandeaux d'assistance contextuelle pour la page de connexion (Login.jsx).
 * Regroupe le bandeau d'aide WebView (WhatsApp, Instagram, Gmail) et l'encart
 * d'assistance intelligente zéro-friction (mot de passe oublié / première visite).
 */

import React from 'react';
import { useTranslation } from '../LanguageContext';

/**
 * Bandeau affiché lorsque la page est ouverte dans un navigateur intégré (WhatsApp, Instagram, etc.).
 * Rappelle aux membres existants de se connecter ou d'ouvrir dans Chrome/Safari pour retrouver leur session.
 */
export function InAppBrowserHelpBanner({ onDismiss }) {
  const { t } = useTranslation();
  return (
    <div className="p-3 mb-5 bg-[var(--cordel-paper,#fef3c7)] border-[var(--theme-border-width,2px)] border-[var(--theme-border-style,solid)] border-[var(--color-cordel-ocre,#c05621)] rounded-[var(--theme-border-radius,6px)] text-left text-xs text-[var(--cordel-text,#181716)] shadow-[2px_2px_0px_0px_var(--theme-shadow-color,#181716)] relative animate-fadeIn">
      <button
        type="button"
        onClick={onDismiss}
        className="absolute top-1.5 right-2 opacity-60 hover:opacity-100 text-sm font-bold cursor-pointer"
        aria-label={t('lot9Ui.authCloseNotifAria')}
      >
        ✕
      </button>
      <div className="flex items-start gap-2.5 pr-4">
        <span className="text-lg select-none">💡</span>
        <div className="space-y-1">
          <p className="font-extrabold text-[11px] uppercase tracking-wide">
            {t('lot9Ui.authInAppTitle')}
          </p>
          <p className="text-[10.5px] font-bold leading-relaxed text-[var(--color-cordel-ocre,#c05621)]">
            {t('lot9Ui.authInAppDesc')}
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Encart d'assistance intelligente en cas d'erreur d'identifiants ou d'adresse déjà enregistrée.
 */
export function AuthAssistanceBannerCard({
  banner,
  password,
  authLoading,
  resetConfirmationEmail,
  resetError = '',
  onClose,
  onQuickActivation,
  onInstantReset,
  onGoogleLogin
}) {
  const { t } = useTranslation();
  if (!banner) return null;

  return (
    <div className="p-3 my-1 bg-[var(--cordel-paper,#fef3c7)] border-[var(--theme-border-width,2px)] border-[var(--theme-border-style,solid)] border-[var(--theme-border-color,#181716)] rounded-[var(--theme-border-radius,6px)] text-left text-xs shadow-[3px_3px_0px_0px_var(--theme-shadow-color,#181716)] relative animate-fadeIn">
      <button
        type="button"
        onClick={onClose}
        className="absolute top-1.5 right-2 opacity-60 hover:opacity-100 font-black text-sm cursor-pointer select-none"
        title={t('lot9Ui.authCloseNotifAria')}
        aria-label={t('common.close')}
      >
        ✕
      </button>

      <div className="flex items-start gap-2.5 pr-4">
        <span className="text-xl select-none">
          {banner.type === 'confirmed_account_wrong_password' ? '🔑' : '💡'}
        </span>
        <div className="space-y-1.5 w-full">
          <p className="font-black text-[11px] uppercase tracking-wide text-[var(--color-cordel-rouge,#8b2a1a)]">
            {banner.type === 'email_already_exists'
              ? t('lot9Ui.authEmailExistsTitle')
              : banner.type === 'confirmed_account_wrong_password'
              ? t('lot9Ui.authAccountExistsTitle')
              : t('lot9Ui.authUnrecognizedTitle')}
          </p>

          <p className="text-[11px] leading-relaxed font-medium opacity-90">
            {banner.type === 'email_already_exists' ? (
              <>
                {t('lot9Ui.authEmailExistsBodyBefore')} <strong>{t('lot9Ui.authContinueGoogle')}</strong>{t('lot9Ui.authEmailExistsBodyAfter')}
              </>
            ) : banner.type === 'confirmed_account_wrong_password' ? (
              <>
                {t('lot9Ui.authWrongPwdBefore')} <strong>{banner.email}</strong>{t('lot9Ui.authWrongPwdAfter')}
              </>
            ) : (
              <>
                {t('lot9Ui.authFirstVisitPrompt')}
              </>
            )}
          </p>

          <div className="flex flex-col gap-2 pt-1.5">
            {banner.type === 'invalid_credentials_or_new_user' && (
              <button
                type="button"
                onClick={() => onQuickActivation(banner.email, password)}
                disabled={authLoading}
                className="w-full py-2 px-2.5 bg-[var(--color-cordel-vert,#2d6a4f)] text-white font-black text-[11px] uppercase tracking-wider rounded border-[var(--theme-border-width,2px)] border-[var(--theme-border-style,solid)] border-[var(--theme-border-color,#181716)] shadow-[2px_2px_0px_0px_var(--theme-shadow-color,#181716)] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>✨</span>
                <span>{t('lot9Ui.authFirstVisitActivateBtn')}</span>
              </button>
            )}

            {resetConfirmationEmail === banner.email ? (
              <div className="p-2.5 bg-[var(--color-cordel-vert,#2d6a4f)]/10 border border-[var(--color-cordel-vert,#2d6a4f)] rounded text-[10.5px] font-bold text-[var(--color-cordel-vert,#2d6a4f)] space-y-1">
                <p>
                  ✓ {t('login.resetEmailNeutralConfirmation') ||
                    "Si un compte ou une adhésion correspond à cette adresse, un e-mail signé O Girador (contact@o-girador.com) vient de vous être envoyé. Pensez à vérifier votre dossier des courriers indésirables (spams) si rien n'apparaît sous 2 minutes."}
                </p>
                <p className="text-[10px] opacity-90 font-semibold">
                  {t('login.resetGoogleReminder') ||
                    "Astuce : si vous aviez créé votre accès avec Google, vous pouvez aussi cliquer directement sur « Continuer avec Google » ci-dessous."}
                </p>
              </div>
            ) : (
              <>
                {resetError && (
                  <div className="p-2 rounded border border-[var(--color-cordel-rouge,#8b2a1a)] bg-[var(--cordel-paper,#fef2f2)] text-[10px] font-bold text-[var(--color-cordel-rouge,#8b2a1a)]">
                    ⚠️ {resetError}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onInstantReset(banner.email)}
                  disabled={authLoading}
                  className="w-full py-2 px-2.5 bg-[var(--color-cordel-rouge,#8b2a1a)] text-white font-extrabold text-[11px] uppercase tracking-wider rounded border-[var(--theme-border-width,2px)] border-[var(--theme-border-style,solid)] border-[var(--theme-border-color,#181716)] shadow-[2px_2px_0px_0px_var(--theme-shadow-color,#181716)] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>🔑</span>
                  <span>{t('login.sendResetLinkBannerBtn') || "M'envoyer un e-mail de réinitialisation de mot de passe"}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onGoogleLogin}
              disabled={authLoading}
              className="w-full py-2 px-2.5 bg-[var(--cordel-bg,#f4ecd8)] font-extrabold text-[11px] uppercase tracking-wider rounded border-[var(--theme-border-width,2px)] border-[var(--theme-border-style,solid)] border-[var(--theme-border-color,#181716)] shadow-[2px_2px_0px_0px_var(--theme-shadow-color,#181716)] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>🌐</span>
              <span>{t('lot9Ui.authContinueGoogle')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

