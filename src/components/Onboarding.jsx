import React, { useState, useEffect, useMemo, useRef } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import LayoutShell from './LayoutShell';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { useTranslation } from './LanguageContext';
import { useAssociationCurrency } from '../hooks/useAssociationCurrency';
import OnboardingPublicBlock from './onboarding/OnboardingPublicBlock';
import OnboardingVisibilityBlock from './onboarding/OnboardingVisibilityBlock';
import OnboardingPrivateBlock from './onboarding/OnboardingPrivateBlock';
import OnboardingMissingFieldsAlert from './onboarding/OnboardingMissingFieldsAlert';
import OnboardingExistingMemberRescueBanner from './onboarding/OnboardingExistingMemberRescueBanner';
import GroupSelectorStep from './auth/GroupSelectorStep';
import WelcomeTourModal from './guided-tour/WelcomeTourModal';
import { notifyMembersByTag } from '../utils/inAppNotificationService';
import { reconcilePreExistingMember } from '../services/memberService';
import { useOnboardingGroupGuard } from '../hooks/useOnboardingGroupGuard';
import { fetchScopedPendingPayment, hasVerifiedDirectEmailPendingPayment } from '../utils/helloAssoUtils';
import { buildOnboardingUserPayload } from '../utils/onboardingPayloadUtils';
import {
  DEFAULT_ONBOARDING_FIELDS_CONFIG,
  buildInitialOnboardingFormData,
  collectOnboardingMissingFields
} from '../utils/onboardingValidationUtils';
import { clearKnownCompletedProfile } from './auth/ProfileNetworkRetryScreen';

export default function Onboarding({ user, branding, onComplete, profileData, onProfileRecovered, onSignOut }) {
  const { t } = useTranslation();
  const [formData, setFormData] = useState(() => buildInitialOnboardingFormData(user, profileData));

  const [submitting, setSubmitting] = useState(false);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [pendingPaymentInfo, setPendingPaymentInfo] = useState(null);
  const [hasVerifiedPendingPayment, setHasVerifiedPendingPayment] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const errorTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) {
        clearTimeout(errorTimerRef.current);
      }
    };
  }, []);

  const showSubmitError = (msg) => {
    setSubmitError(msg);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => setSubmitError(''), 12000);
    setTimeout(() => {
      const el = document.getElementById('onboarding-submit-error');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const {
    verifiedGroupId,
    assocExists,
    assocOwnerUid,
    isResolvingGroup,
    groupError,
    selectManualGroup,
    fieldsConfig,
    nomAssociation,
    instrumentsDisponibles,
    linkedInstruments,
    droitImageDocUrl,
    aptitudeMedicaleDocUrl,
    demanderDroitImage,
    demanderAttestationSante,
    hasDanceSection
  } = useOnboardingGroupGuard({ profileData, branding, defaultFieldsConfig: DEFAULT_ONBOARDING_FIELDS_CONFIG });
  const targetGroupId = verifiedGroupId;
  const { formatAmount } = useAssociationCurrency(targetGroupId);

  // Détection visuelle préalable du statut de paiement dans le sas HelloAsso (pending_payments).
  // Affichage purement informatif : aucune écriture cliente de paymentStatus ou de drapeau de trésorerie.
  useEffect(() => {
    let isMounted = true;
    const checkPendingPayment = async () => {
      const cleanEmail = (user?.email || '').trim().toLowerCase();
      if (!cleanEmail) return;

      try {
        const [data, directRuleMatch] = await Promise.all([
          fetchScopedPendingPayment(db, { groupId: targetGroupId, email: cleanEmail }),
          hasVerifiedDirectEmailPendingPayment(db, { groupId: targetGroupId, email: cleanEmail })
        ]);
        if (!isMounted) return;
        setHasVerifiedPendingPayment(Boolean(directRuleMatch));
        if (data && !data.reconciled) {
          setPendingPaymentInfo({
            detected: true,
            amountEuros: data.amountEuros || 0,
            formule: data.formule || t('onboardingUi.helloAssoDefaultPlan'),
            paymentDate: data.paymentDate,
            pratiqueDanse: Boolean(data.pratiqueDanse),
            pratiquePercussion: Boolean(data.pratiquePercussion)
          });
          setFormData((prev) => ({
            ...prev,
            pratiqueDanse: prev.pratiqueDanse || Boolean(data.pratiqueDanse),
            pratiquePercussion: prev.pratiquePercussion || Boolean(data.pratiquePercussion)
          }));
        }
      } catch (err) {
        if (isMounted) setHasVerifiedPendingPayment(false);
        console.info('Onboarding - Information sas pending_payments non accessible ou absente :', err?.message);
      }
    };

    checkPendingPayment();
    return () => {
      isMounted = false;
    };
  }, [user?.email, targetGroupId, t]);

  // Callback de clôture de la visite guidée et passage au flux applicatif suivant
  const handleFinishTour = () => {
    setShowWelcomeModal(false);
    if (onComplete) {
      onComplete();
    }
  };

  // Vérification de réconciliation automatique uniquement lorsque le groupe canonique est validé
  useEffect(() => {
    if (user?.email && verifiedGroupId) {
      reconcilePreExistingMember(user, verifiedGroupId).then((reconciled) => {
        if (reconciled && onComplete) onComplete();
      }).catch((err) => {
        console.warn('Onboarding - Avertissement réconciliation automatique :', err);
      });
    }
  }, [user?.email, verifiedGroupId, onComplete]);

  const [missingFieldsList, setMissingFieldsList] = useState([]);

  // Ensemble des clés manquantes pour un affichage réactif dans les sous-blocs
  const missingFields = useMemo(() => {
    return new Set(missingFieldsList.map((item) => item.key));
  }, [missingFieldsList]);

  const isFieldVisible = (key) => {
    if (!fieldsConfig) return true;
    const cfg = fieldsConfig[key];
    return cfg ? (cfg.enabled && cfg.filledBy === 'member') : true;
  };

  const isFieldRequired = (key) => {
    if (!fieldsConfig) return false;
    const cfg = fieldsConfig[key];
    return cfg ? (cfg.enabled && cfg.filledBy === 'member' && Boolean(cfg.isRequired)) : false;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (missingFieldsList.length > 0) {
      setMissingFieldsList((prevList) => prevList.filter((item) => {
        if (item.key === name) {
          return type === 'checkbox' ? !checked : !value?.trim();
        }
        return true;
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    const isPercussion = hasDanceSection ? Boolean(formData.pratiquePercussion) : true;
    const declaredPupitre = isPercussion && formData.hasDeclaredPupitre ? String(formData.instrumentDeclare || '').trim() : '';
    const cleanVoeux = isPercussion && Array.isArray(formData.voeuxInstruments) ? formData.voeuxInstruments.filter(Boolean) : [];
    const champsManquants = collectOnboardingMissingFields({ formData, fieldsConfig, isFieldRequired, demanderDroitImage, demanderAttestationSante, hasDanceSection, t });

    if (champsManquants.length > 0) {
      setMissingFieldsList(champsManquants);

      const firstTargetId = champsManquants[0]?.anchorId;
      if (firstTargetId) {
        const el = document.getElementById(firstTargetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const inputEl = el.matches('input, select, textarea') ? el : el.querySelector('input, select, textarea');
          if (inputEl) {
            setTimeout(() => inputEl.focus(), 300);
          }
        }
      }
      return;
    }

    if (!verifiedGroupId) {
      showSubmitError(t('onboarding.groupRequiredError'));
      return;
    }

    setSubmitting(true);

    try {
      if (!user?.uid) {
        throw new Error(t('onboardingUi.missingUserIdError'));
      }

      const userRef = doc(db, 'users', user.uid);
      const isAssociationOwner = Boolean(assocOwnerUid && user.uid === assocOwnerUid);
      const isNewAssociation = !assocExists;

      const sanitizedUserDoc = buildOnboardingUserPayload({
        formData, user, verifiedGroupId, profileData, pendingPaymentInfo, hasVerifiedPendingPayment,
        isAssociationOwner, isNewAssociation, isFieldVisible, demanderDroitImage, demanderAttestationSante, hasDanceSection
      });

      // Verrou défensif explicite côté client avant setDoc (audit sécurité HelloAsso)
      delete sanitizedUserDoc.paymentStatus;
      delete sanitizedUserDoc.isSystemAdmin;

      await setDoc(userRef, sanitizedUserDoc, { merge: true });

      // Notification non bloquante aux responsables/Mestres (pupitre déclaré à confirmer ou vœux)
      if (declaredPupitre || cleanVoeux.length > 0) {
        try {
          const userName = `${formData.firstName || ''} ${formData.lastName || ''}`.trim() || user?.displayName || t('onboardingUi.defaultMemberName');
          const notifTitle = declaredPupitre
            ? t('onboarding.notifDeclaredPupitreTitle')
            : t('onboardingUi.notifWishesUpdatedTitle');
          const notifMessage = declaredPupitre
            ? t('onboardingUi.notifDeclaredPupitreBody', { name: userName, pupitre: declaredPupitre })
            : t('onboardingUi.notifWishesUpdatedBody', { name: userName });
          const notifTags = declaredPupitre
            ? ['Mestre', 'mestre', 'Direction', 'admin', 'Admin', 'Bureau', 'Secrétariat']
            : ['Mestre', 'mestre', 'Direction'];

          notifyMembersByTag({
            groupId: verifiedGroupId,
            tags: notifTags,
            title: notifTitle,
            message: notifMessage,
            targetUrl: '/app/mestre?tab=casting',
            icon: '🥁'
          }).catch((err) => console.warn('Onboarding - Notification mestre ignorée (non-bloquante) :', err?.message));
        } catch (notifErr) {
          console.warn('Onboarding - Erreur notification mestre (non-bloquante) :', notifErr?.message);
        }
      }

      setShowWelcomeModal(true);
    } catch (error) {
      console.error("Onboarding - Erreur d'écriture dans Firestore :", error);
      clearKnownCompletedProfile(user?.uid);
      const baseErrorMsg = error?.code === 'permission-denied'
        ? t('onboarding.errorSavePermission')
        : t('onboarding.errorSave');
      showSubmitError(error?.message ? `${baseErrorMsg} (${error.message})` : baseErrorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="force-light-theme w-full flex flex-col min-h-screen">
      <LayoutShell logoUrl={branding?.logoUrl} forceLight={true}>
        <div className="text-center py-4 border-b-2 border-dashed border-cordel-master-dark/30 max-w-2xl mx-auto w-full">
          <h1 className="panel-title text-2xl font-extrabold tracking-wider text-cordel-wood">
            {t('onboarding.title')}
          </h1>
          <p className="text-[10px] font-bold tracking-widest text-cordel-master-dark opacity-75 mt-1">
            {t('onboarding.step')}
          </p>
        </div>

        <div className="max-w-2xl mx-auto w-full my-4 px-2">
          {!verifiedGroupId ? (
            isResolvingGroup ? (
              <CordelCard variant="default" useExtremeBorder={true} className="py-10 text-center text-xs font-bold text-cordel-wood">
                ⏳ {t('onboardingUi.checkingAssociation')}
              </CordelCard>
            ) : (
              <GroupSelectorStep onSelectGroup={selectManualGroup} externalError={groupError} loading={isResolvingGroup} />
            )
          ) : (
            <CordelCard variant="default" useExtremeBorder={true}>
              {/* Bandeau de secours en 1 clic pour les membres existants sur nouvel appareil */}
              <OnboardingExistingMemberRescueBanner
                user={user}
                groupId={targetGroupId}
                onProfileRecovered={(recoveredData) => {
                  if (onProfileRecovered) {
                    onProfileRecovered(recoveredData);
                  } else if (onComplete) {
                    onComplete();
                  }
                }}
                onSignOut={onSignOut}
              />

              <h2 className="panel-title text-lg font-bold mb-1">
                {t('onboarding.welcome')}
              </h2>
              <p className="text-xs leading-relaxed opacity-80 mb-5">
                {t('onboarding.welcomeDesc')}
              </p>

              <form onSubmit={handleSubmit} className="flex flex-col gap-6 text-left">
                {/* Encart informatif Cordel : Détection d'un paiement HelloAsso préalable (affichage visuel uniquement) */}
                {pendingPaymentInfo?.detected && (
                  <div
                    className="p-3.5 rounded-[var(--theme-border-radius,6px)] border-[var(--theme-border-width,2px)] border-[var(--color-cordel-vert,#2d6a4f)] bg-emerald-50/90 text-stone-900 flex items-start gap-3 shadow-sm"
                    role="status"
                    aria-live="polite"
                  >
                    <div className="text-2xl select-none" aria-hidden="true">
                      💳
                    </div>
                    <div className="flex-1 text-xs">
                      <div className="font-extrabold uppercase tracking-wider text-[var(--color-cordel-vert,#2d6a4f)] flex items-center gap-1.5 flex-wrap">
                        <span>{t('onboarding.paymentDetectedTitle')}</span>
                        <span className="text-[10px] bg-[var(--color-cordel-vert,#2d6a4f)] text-white px-2 py-0.5 rounded-full font-bold">
                          {t('onboarding.paidBadge')}
                        </span>
                      </div>
                      <p className="mt-1 leading-relaxed opacity-90">
                        {t('onboarding.paymentDetectedDesc')}
                        {pendingPaymentInfo.formule
                          ? ` (${pendingPaymentInfo.formule}${pendingPaymentInfo.amountEuros ? ` • ${formatAmount(pendingPaymentInfo.amountEuros)}` : ''})`
                          : ''}.
                        {' '}{t('onboarding.paymentDetectedReconciliation')}
                      </p>
                    </div>
                  </div>
                )}

                {/* Bannière d'erreur Cordel non bloquante */}
                {submitError && (
                  <div
                    id="onboarding-submit-error"
                    role="alert"
                    aria-live="assertive"
                    className="p-3.5 rounded-[var(--theme-border-radius,6px)] border-2 border-dashed border-[#8b2a1a] bg-[#fff5f3] text-[#8b2a1a] shadow-xs flex items-start justify-between gap-3 text-xs font-bold"
                  >
                    <div className="flex items-start gap-2">
                      <span className="text-base shrink-0" aria-hidden="true">⚠️</span>
                      <span className="leading-snug">{submitError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubmitError('')}
                      aria-label={t('onboarding.dismissError')}
                      className="shrink-0 px-1.5 py-0.5 rounded bg-white/80 hover:bg-red-100 border border-[#8b2a1a]/30 text-[11px] font-black cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {/* Alerte Cordel interactive listant les champs requis manquants */}
                <OnboardingMissingFieldsAlert missingFieldsList={missingFieldsList} />

                {/* Bloc 1 : Profil Public (Trombinoscope) */}
                <OnboardingPublicBlock
                  formData={formData}
                  setFormData={setFormData}
                  handleChange={handleChange}
                  submitting={submitting}
                  isFieldVisible={isFieldVisible}
                  isFieldRequired={isFieldRequired}
                  instrumentsDisponibles={instrumentsDisponibles}
                  linkedInstruments={linkedInstruments}
                  nomAssociation={nomAssociation}
                  missingFields={missingFields}
                  hasDanceSection={hasDanceSection}
                  t={t}
                />

                {/* Bloc 2 : Visibilité & Partage (Trombinoscope) */}
                <OnboardingVisibilityBlock
                  formData={formData}
                  setFormData={setFormData}
                  handleChange={handleChange}
                  submitting={submitting}
                  isFieldVisible={isFieldVisible}
                  isFieldRequired={isFieldRequired}
                  missingFields={missingFields}
                  t={t}
                />

                {/* Bloc 3 : Informations Confidentielles (Réservé au Bureau) */}
                <OnboardingPrivateBlock
                  formData={formData}
                  handleChange={handleChange}
                  submitting={submitting}
                  isFieldVisible={isFieldVisible}
                  isFieldRequired={isFieldRequired}
                  demanderDroitImage={demanderDroitImage}
                  demanderAttestationSante={demanderAttestationSante}
                  droitImageDocUrl={droitImageDocUrl}
                  aptitudeMedicaleDocUrl={aptitudeMedicaleDocUrl}
                  missingFields={missingFields}
                  t={t}
                />

                {missingFieldsList.length > 0 && (
                  <OnboardingMissingFieldsAlert missingFieldsList={missingFieldsList} />
                )}

                <CordelButton
                  variant="ocre"
                  useExtremeBorder={true}
                  className="w-full mt-2 py-3 text-xs font-bold uppercase tracking-wider opacity-100 disabled:opacity-50"
                  disabled={submitting}
                >
                  {submitting ? t('onboarding.saving') : t('onboarding.nextStep')}
                </CordelButton>
              </form>
            </CordelCard>
          )}
        </div>

        {/* Modale de bienvenue & visite guidée interactive post-inscription */}
        {showWelcomeModal && (
          <WelcomeTourModal
            isOpen={showWelcomeModal}
            nomAssociation={nomAssociation}
            userId={user?.uid}
            onClose={handleFinishTour}
            onComplete={handleFinishTour}
          />
        )}
      </LayoutShell>
    </div>
  );
}
