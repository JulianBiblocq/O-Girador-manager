import React, { useState, useMemo, useEffect } from 'react';
import { signInWithPopup, signInWithRedirect, getRedirectResult, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth, db, googleProvider } from '../firebase';
import LayoutShell from './LayoutShell';
import CordelCard from './CordelCard';
import { useTranslation } from './LanguageContext';
import { XiloCaixa } from './XiloIcons';
import QrCodeLogin from './auth/QrCodeLogin';
import useGroupContext, { setStoredGroupId } from '../hooks/useGroupContext';
import { canonicalizeGroupId, resolveCanonicalGroupFromFirestore } from '../utils/tenantUtils';
import GroupSelectorStep from './auth/GroupSelectorStep';
import LoginActiveTenantBadge from './auth/LoginActiveTenantBadge';
import RegisterForm from './auth/RegisterForm';
import PasswordResetPanel from './auth/PasswordResetPanel';
import { InAppBrowserHelpBanner } from './auth/LoginAssistanceBanners';
import { LoginModeToggleTabs, LoginGoogleSection, LoginQrCodeActionButton } from './auth/LoginModeHeaderAndActions';
import { formatFirebaseAuthError } from '../utils/authErrorUtils';
import { requestPasswordResetViaBrevo } from '../services/memberAccessService';
import { buildLoginBrandingStyle, LoginErrorBanner } from './auth/LoginErrorBanner';
import LoginEmailForm from './auth/LoginEmailForm';

export default function Login({ branding, associationName = '', onSuccess, onGroupChange }) {
  const { t, locale } = useTranslation();
  const { groupId: activeGroupId, needsGroupSelection, setManualGroupId, clearGroup } = useGroupContext();
  const [isChangingGroup, setIsChangingGroup] = useState(false);
  const [groupSelectError, setGroupSelectError] = useState('');
  const [resolvingGroup, setResolvingGroup] = useState(false);

  const handleSelectLoginGroup = async (rawCode) => {
    const clean = String(rawCode || '').trim();
    if (!clean) return;
    setResolvingGroup(true);
    setGroupSelectError('');
    try {
      const res = await resolveCanonicalGroupFromFirestore(db, clean);
      if (res.exists && res.canonicalId) {
        setStoredGroupId(res.canonicalId);
        if (setManualGroupId) setManualGroupId(res.canonicalId);
        if (onGroupChange) onGroupChange(res.canonicalId);
        setIsChangingGroup(false);
      } else if (res.networkError) {
        const fallback = canonicalizeGroupId(clean);
        if (setManualGroupId) setManualGroupId(fallback);
        setIsChangingGroup(false);
      } else {
        setGroupSelectError("Aucune association trouvée avec ce code. Vérifiez l'orthographe.");
      }
    } finally {
      setResolvingGroup(false);
    }
  };

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const params = url.searchParams;
    const rawGroup = params.get('groupe') || params.get('group') || params.get('assoc') || params.get('tenant');
    if (rawGroup && rawGroup.trim()) {
      resolveCanonicalGroupFromFirestore(db, rawGroup.trim()).then((res) => {
        const target = res.canonicalId || canonicalizeGroupId(rawGroup.trim());
        setStoredGroupId(target);
        if (setManualGroupId) setManualGroupId(target);
        if (onGroupChange) onGroupChange(target);
      }).catch(() => {});
    }

    // Nettoyage des paramètres d'activation (?email, ?mode, ?signup, ?inscription) tout en conservant ?groupe=...
    const keysToStrip = ['email', 'mode', 'signup', 'inscription'];
    if (keysToStrip.some((k) => params.has(k))) {
      keysToStrip.forEach((k) => params.delete(k));
      const nextSearch = params.toString();
      window.history.replaceState({}, document.title, url.pathname + (nextSearch ? `?${nextSearch}` : '') + url.hash);
    }
  }, [setManualGroupId, onGroupChange]);

  const searchParams = useMemo(() => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams()), []);
  const initialSignUpMode = useMemo(() => {
    const m = searchParams.get('mode'), s = searchParams.get('signup'), i = searchParams.get('inscription');
    return m === 'signup' || m === 'register' || s === '1' || s === 'true' || i === '1' || i === 'true';
  }, [searchParams]);
  const initialEmailParam = useMemo(() => (searchParams.get('email') || '').trim().toLowerCase(), [searchParams]);

  const isInAppBrowser = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const ua = navigator.userAgent || navigator.vendor || window.opera || '';
    return /(WhatsApp|FBAN|FBAV|Instagram|Line|Twitter|MicroMessenger|Snapchat|Pinterest)/i.test(ua)
      || /GSA\/|Gmail/i.test(ua) || (/Android/i.test(ua) && /wv/i.test(ua)) || (/iPhone|iPod|iPad/i.test(ua) && !/Safari/i.test(ua));
  }, []);

  const [email, setEmail] = useState(initialEmailParam);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSignUpMode, setIsSignUpMode] = useState(initialSignUpMode);
  const [isResetPasswordMode, setIsResetPasswordMode] = useState(false);
  const [isQrLoginMode, setIsQrLoginMode] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [inAppDismissed, setInAppDismissed] = useState(false);
  const [googleNotice, setGoogleNotice] = useState(null);
  const [authAssistanceBanner, setAuthAssistanceBanner] = useState(null);
  const [resetConfirmationEmail, setResetConfirmationEmail] = useState(null);
  const [resetError, setResetError] = useState('');
  const [authErrorMessage, setAuthErrorMessage] = useState('');

  // Résolution du retour OAuth après signInWithRedirect (Google)
  useEffect(() => {
    let cancelled = false;
    getRedirectResult(auth)
      .then((result) => {
        if (!cancelled && result?.user && onSuccess) {
          onSuccess();
        }
      })
      .catch((error) => {
        if (cancelled) return;
        console.warn("Login - Erreur retour signInWithRedirect Google :", error?.code, error?.message);
        const msg = formatFirebaseAuthError(error, t, false);
        if (msg) setAuthErrorMessage(msg);
      });
    return () => {
      cancelled = true;
    };
  }, [onSuccess, t]);

  const handleSwitchToLogin = (targetEmail, assistanceData = null) => {
    if (targetEmail) setEmail(targetEmail);
    setIsSignUpMode(false);
    setGoogleNotice(null);
    setResetConfirmationEmail(null);
    setResetError('');
    setAuthErrorMessage('');
    if (assistanceData) setAuthAssistanceBanner(assistanceData);
  };

  const handleInstantPasswordReset = async (targetEmail) => {
    const cleanEmail = (targetEmail || email).trim().toLowerCase();
    if (!cleanEmail) return;

    setAuthLoading(true);
    setResetError('');
    try {
      await requestPasswordResetViaBrevo({
        email: cleanEmail,
        groupId: activeGroupId || '',
        locale: locale || 'fr'
      });
      setResetConfirmationEmail(cleanEmail);
    } catch (err) {
      console.error("Login - Erreur réinitialisation rapide Brevo :", err);
      setResetError(
        t('login.resetRequestError') ||
          "Impossible de contacter le serveur pour le moment. Vérifiez votre connexion et réessayez."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleQuickAccountActivation = async (targetEmail, targetPassword) => {
    const cleanEmail = (targetEmail || email).trim().toLowerCase();
    const currentPassword = targetPassword || password;

    if (!cleanEmail) return;
    if (!currentPassword || currentPassword.length < 6) {
      setIsSignUpMode(true);
      setAuthAssistanceBanner(null);
      return;
    }

    setAuthLoading(true);
    try {
      await createUserWithEmailAndPassword(auth, cleanEmail, currentPassword);
      console.info("Login - Activation rapide réussie pour :", cleanEmail);
      if (onSuccess) onSuccess();
    } catch (createErr) {
      console.warn("Login - Erreur activation rapide :", createErr);
      if (createErr.code === 'auth/email-already-in-use') {
        setAuthAssistanceBanner({
          type: 'confirmed_account_wrong_password',
          email: cleanEmail,
          isGoogleCandidate: cleanEmail.endsWith('@gmail.com') || cleanEmail.endsWith('@googlemail.com')
        });
      } else if (createErr.code === 'auth/weak-password') {
        setIsSignUpMode(true);
        setAuthAssistanceBanner(null);
      } else {
        setAuthErrorMessage(getAuthErrorMessage(createErr));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const getAuthErrorMessage = (error) => formatFirebaseAuthError(error, t, isSignUpMode);

  const handleGoogleRedirectLogin = async () => {
    setAuthLoading(true);
    setAuthErrorMessage('');
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      console.warn("Login - Erreur signInWithRedirect Google :", err);
      setAuthErrorMessage(getAuthErrorMessage(err));
      setAuthLoading(false);
    }
  };

  const handleLogin = async () => {
    setAuthLoading(true);
    setGoogleNotice(null);
    setAuthErrorMessage('');
    try {
      // Connect purely via popup to bypass sessionStorage partitioning on modern mobile browsers/PWAs
      await signInWithPopup(auth, googleProvider);
      if (onSuccess) onSuccess();
    } catch (error) {
      if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
        console.info("Connexion Google : fenêtre refermée ou annulée.");
        setGoogleNotice({
          type: 'info',
          title: t('login.popupClosedTitle') || "Fenêtre Google fermée",
          message: t('login.popupClosedDesc') || "L'authentification Google a été interrompue ou fermée. Vous pouvez réessayer ou créer votre compte avec votre adresse e-mail ci-dessous."
        });
        return;
      }
      if (
        error.code === 'auth/popup-blocked' ||
        error.code === 'auth/unauthorized-domain' ||
        error.code === 'auth/operation-not-supported-in-this-environment' ||
        error.code === 'auth/internal-error'
      ) {
        console.warn("Connexion Google : popup bloquée par le navigateur ou restriction in-app.");
        setGoogleNotice({
          type: 'warning',
          title: "Fenêtre Google bloquée ou restreinte",
          message: "Votre navigateur ou application de messagerie restreint l'ouverture des fenêtres Google. Vous pouvez ouvrir cette page dans Safari ou Chrome (via l'icône de partage ↗ ou les •••), ou utiliser directement le formulaire e-mail / mot de passe ci-dessous sans quitter votre écran."
        });
        return;
      }
      console.error("Erreur de connexion :", error);
      const msg = getAuthErrorMessage(error);
      if (msg) setAuthErrorMessage(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) return;

    setAuthLoading(true);
    setAuthAssistanceBanner(null);
    setResetConfirmationEmail(null);
    setAuthErrorMessage('');

    try {
      if (isSignUpMode) {
        await createUserWithEmailAndPassword(auth, cleanEmail, password);
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
      if (onSuccess) onSuccess();
    } catch (error) {
      console.warn("Erreur d'authentification par e-mail :", error?.code, error?.message);

      const isNotFoundOrInvalid = 
        error?.code === 'auth/user-not-found' || 
        error?.code === 'auth/invalid-credential' || 
        error?.code === 'auth/wrong-password';

      if (!isSignUpMode && isNotFoundOrInvalid) {
        setAuthAssistanceBanner({
          type: 'invalid_credentials_or_new_user',
          code: error.code,
          email: cleanEmail,
          password: password,
          isGoogleCandidate: cleanEmail.endsWith('@gmail.com') || cleanEmail.endsWith('@googlemail.com')
        });
      } else {
        setAuthErrorMessage(getAuthErrorMessage(error));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const brandingStyle = buildLoginBrandingStyle(branding);

  return (
    <div style={brandingStyle} className="min-h-screen flex flex-col w-full force-light-theme">
      <LayoutShell logoUrl={branding?.logoUrl} associationName={associationName} forceLight={true}>
        <div className="flex-1 flex flex-col justify-center items-center py-12">
          <CordelCard variant="default" useExtremeBorder={true} className="w-full text-center py-8">
            {/* Handcrafted circular print logo container */}
            <div className="w-24 h-24 mx-auto mb-6 bg-cordel-wood rounded-full flex items-center justify-center border-4 border-encre-noire shadow-[4px_4px_0px_0px_#181716] overflow-hidden">
              {branding?.logoUrl ? (
                <img 
                  src={branding.logoUrl} 
                  alt="Logo" 
                  className="w-full h-full object-contain p-2 bg-white" 
                />
              ) : (
                <XiloCaixa size={48} className="text-cordel-bg-light" />
              )}
            </div>

            <h2 className="panel-title text-2xl font-bold tracking-wider text-cordel-wood mb-2">
              {isResetPasswordMode ? t('login.resetPasswordTitle') : t('login.title')}
            </h2>
            <p className="text-xs uppercase font-extrabold tracking-widest text-cordel-master-dark/65 mb-3">
              {t('login.gateway')}
            </p>

            {!isChangingGroup && (
              <LoginActiveTenantBadge
                groupId={activeGroupId}
                associationName={associationName}
                onChangeGroup={() => { clearGroup(); setGroupSelectError(''); setIsChangingGroup(true); }}
              />
            )}

            <LoginModeToggleTabs
              isSignUpMode={isSignUpMode}
              isQrLoginMode={isQrLoginMode}
              isResetPasswordMode={isResetPasswordMode}
              onSelectSignIn={() => { setIsSignUpMode(false); setIsQrLoginMode(false); setIsResetPasswordMode(false); setGoogleNotice(null); setAuthAssistanceBanner(null); setResetConfirmationEmail(null); setResetError(''); setAuthErrorMessage(''); }}
              onSelectSignUp={() => { setIsSignUpMode(true); setIsQrLoginMode(false); setIsResetPasswordMode(false); setGoogleNotice(null); setAuthAssistanceBanner(null); setResetConfirmationEmail(null); setResetError(''); setAuthErrorMessage(''); }}
            />

            <LoginErrorBanner message={authErrorMessage} onDismiss={() => setAuthErrorMessage('')} />

            {isResetPasswordMode ? (
              <PasswordResetPanel
                email={email}
                onEmailChange={setEmail}
                groupId={activeGroupId || ''}
                locale={locale || 'fr'}
                onBackToLogin={() => setIsResetPasswordMode(false)}
                onGoogleLogin={handleLogin}
              />
            ) : isQrLoginMode ? (
              <div className="flex flex-col items-center">
                <QrCodeLogin onSuccess={onSuccess} />
                <div className="text-center mt-4">
                  <button
                    type="button"
                    onClick={() => setIsQrLoginMode(false)}
                    className="text-[10px] font-bold text-cordel-wood hover:underline cursor-pointer"
                  >
                    ← {t('login.backToLogin') || "Retour à la connexion classique"}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Bandeau d'aide In-App Browser (WhatsApp, Instagram, Gmail, etc.) */}
                {isInAppBrowser && !inAppDismissed && (
                  <InAppBrowserHelpBanner onDismiss={() => setInAppDismissed(true)} />
                )}

                <p className="text-xs leading-relaxed mb-4 text-cordel-master-dark/80 px-1 text-center">
                  {isSignUpMode 
                    ? "Inscrivez-vous pour rejoindre l'association et compléter votre fiche d'adhérent."
                    : (t('login.welcomeDesc') || "Connectez-vous pour accéder à votre espace membre.")}
                </p>

                {(isChangingGroup || (isSignUpMode && needsGroupSelection)) ? (
                  <>
                    <GroupSelectorStep onSelectGroup={handleSelectLoginGroup} externalError={groupSelectError} loading={resolvingGroup} />
                    <LoginQrCodeActionButton onOpenQrLogin={() => setIsQrLoginMode(true)} />
                  </>
                ) : (
                  <>
                    {/* Connexion / Inscription Google */}
                    <LoginGoogleSection
                      isSignUpMode={isSignUpMode}
                      authLoading={authLoading}
                      googleNotice={googleNotice}
                      onGooglePopupLogin={handleLogin}
                      onGoogleRedirectLogin={handleGoogleRedirectLogin}
                    />

                    {/* Divider */}
                    <div className="flex items-center gap-2 my-4 opacity-40">
                      <div className="flex-1 border-t border-dashed border-encre-noire"></div>
                      <span className="text-[9px] font-bold uppercase tracking-widest text-cordel-master-dark">
                        {t('login.orEmail') || "Ou avec votre e-mail"}
                      </span>
                      <div className="flex-1 border-t border-dashed border-encre-noire"></div>
                    </div>

                    {isSignUpMode ? (
                      /* Formulaire d'inscription garanti : Email + Mot de passe + Confirmation */
                      <>
                        <RegisterForm
                          onSuccess={onSuccess}
                          onSwitchToLogin={handleSwitchToLogin}
                          initialEmail={email}
                          onEmailChange={(val) => setEmail(val)}
                        />
                        <LoginQrCodeActionButton
                          onOpenQrLogin={() => {
                            setIsSignUpMode(false);
                            setIsQrLoginMode(true);
                          }}
                        />
                      </>
                    ) : (
                      <LoginEmailForm
                        t={t}
                        email={email}
                        password={password}
                        showPassword={showPassword}
                        authLoading={authLoading}
                        authAssistanceBanner={authAssistanceBanner}
                        resetConfirmationEmail={resetConfirmationEmail}
                        resetError={resetError}
                        onEmailChange={(val) => {
                          setEmail(val);
                          if (authAssistanceBanner) setAuthAssistanceBanner(null);
                          if (authErrorMessage) setAuthErrorMessage('');
                        }}
                        onPasswordChange={(val) => {
                          setPassword(val);
                          if (authAssistanceBanner) setAuthAssistanceBanner(null);
                          if (authErrorMessage) setAuthErrorMessage('');
                        }}
                        onToggleShowPassword={() => setShowPassword(!showPassword)}
                        onOpenResetMode={() => { setIsResetPasswordMode(true); setResetError(''); setAuthErrorMessage(''); }}
                        onCloseAssistanceBanner={() => setAuthAssistanceBanner(null)}
                        onQuickActivation={handleQuickAccountActivation}
                        onInstantReset={handleInstantPasswordReset}
                        onGoogleLogin={handleLogin}
                        onOpenQrLogin={() => setIsQrLoginMode(true)}
                        onSubmit={handleEmailAuth}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </CordelCard>
        </div>

        {/* Decorative footer stamp */}
        <div className="text-center opacity-40 mt-4">
          <span className="border-2 border-encre-noire px-3 py-1 font-bold text-xs uppercase tracking-widest rounded-[4px_8px_3px_6px]">
            {t('lot9Ui.loginSecurityStamp')}
          </span>
        </div>
      </LayoutShell>
    </div>
  );
}

