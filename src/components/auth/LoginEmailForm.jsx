import React from 'react';
import CordelButton from '../CordelButton';
import { AuthAssistanceBannerCard } from './LoginAssistanceBanners';
import { LoginQrCodeActionButton } from './LoginModeHeaderAndActions';

/**
 * Formulaire classique de connexion par e-mail et mot de passe de l'écran Login.
 */
export default function LoginEmailForm({
  t,
  email,
  password,
  showPassword,
  authLoading,
  authAssistanceBanner,
  resetConfirmationEmail,
  resetError,
  onEmailChange,
  onPasswordChange,
  onToggleShowPassword,
  onOpenResetMode,
  onCloseAssistanceBanner,
  onQuickActivation,
  onInstantReset,
  onGoogleLogin,
  onOpenQrLogin,
  onSubmit
}) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 text-left">
      <div className="flex flex-col gap-1">
        <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
          {t('login.email')} <span className="text-red-600">*</span>
        </label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          disabled={authLoading}
          className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light"
          placeholder="nom@exemple.com"
          autoComplete="email"
        />
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex justify-between items-center">
          <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
            {t('login.password')} <span className="text-red-600">*</span>
          </label>
          <button
            type="button"
            onClick={onOpenResetMode}
            className="text-[9px] font-bold text-cordel-master-dark/70 hover:text-cordel-wood hover:underline cursor-pointer"
          >
            {t('login.forgotPassword') || 'Mot de passe oublié ?'}
          </button>
        </div>
        <div className="relative flex items-center">
          <input
            type={showPassword ? 'text' : 'password'}
            required
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            disabled={authLoading}
            className="theme-input text-xs font-bold py-1.5 pr-10 bg-cordel-bg-light w-full"
            placeholder="******"
            autoComplete="current-password"
          />
          <button
            type="button"
            onClick={onToggleShowPassword}
            className="absolute right-2 text-stone-600 hover:text-black p-1 cursor-pointer select-none text-sm transition-transform active:scale-90"
            title={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            aria-label="Afficher ou masquer le mot de passe"
          >
            {showPassword ? '🙈' : '👁️'}
          </button>
        </div>
      </div>

      <AuthAssistanceBannerCard
        banner={authAssistanceBanner}
        password={password}
        authLoading={authLoading}
        resetConfirmationEmail={resetConfirmationEmail}
        resetError={resetError}
        onClose={onCloseAssistanceBanner}
        onQuickActivation={onQuickActivation}
        onInstantReset={onInstantReset}
        onGoogleLogin={onGoogleLogin}
      />

      <CordelButton
        variant="default"
        useExtremeBorder={true}
        disabled={authLoading || !email.trim() || !password.trim()}
        className="w-full py-3 mt-2 font-black uppercase text-xs tracking-wider shadow-sm"
      >
        {authLoading
          ? (t('common.loading') || 'Chargement...')
          : (t('login.loginBtn') || '🔑 SE CONNECTER')}
      </CordelButton>

      <LoginQrCodeActionButton onOpenQrLogin={onOpenQrLogin} />
    </form>
  );
}
