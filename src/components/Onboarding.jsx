import React, { useState, useEffect, useMemo, useRef } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import LayoutShell from './LayoutShell';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { useTranslation } from './LanguageContext';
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
import { DEFAULT_ONBOARDING_FIELDS_CONFIG, collectOnboardingMissingFields } from '../utils/onboardingValidationUtils';
import { clearKnownCompletedProfile } from './auth/ProfileNetworkRetryScreen';

export default function Onboarding({ user, branding, onComplete, profileData, onProfileRecovered, onSignOut }) {
  const { t } = useTranslation();
  // Séparation du nom d'affichage en prénom et nom de famille
  const nameParts = user?.displayName ? user.displayName.split(' ') : [];
  const initialFirstName = profileData?.prenom || nameParts[0] || '';
  const initialLastName = profileData?.nom || nameParts.slice(1).join(' ') || '';

  const [formData, setFormData] = useState({
    firstName: initialFirstName,
    lastName: initialLastName,
    phone: profileData?.telephone || '',
    adresseRue: profileData?.adresseRue || '',
    adresseCP: profileData?.adresseCP || '',
    adresseVille: profileData?.adresseVille || '',
    surnom: profileData?.surnom || '',
    tailleTshirt: profileData?.tailleTshirt || 'M',
    taillePantalon: profileData?.taillePantalon || 'M',
    droitImage: Boolean(profileData?.droitImage),
    aptitudeMedicale: Boolean(profileData?.aptitudeMedicale),
    lateralite: profileData?.lateralite || 'droitier',
    dateNaissance: profileData?.dateNaissance || '',
    instrument: profileData?.instrument || '',
    instrumentSecondaire: profileData?.instrumentSecondaire || '',
    voeuPrincipal: profileData?.voeuPrincipal || '',
    voeuSecondaire: profileData?.voeuSecondaire || '',
    instrumentsJoues: Array.isArray(profileData?.instrumentsJoues) ? profileData.instrumentsJoues : [],
    voeuxInstruments: Array.isArray(profileData?.voeuxInstruments) ? profileData.voeuxInstruments : [],
    pratiqueDanse: Boolean(profileData?.pratiqueDanse),
    pratiquePercussion: Boolean(profileData?.pratiquePercussion),
    estAncienMembre: Boolean(profileData?.estAncienMembre),
    souhaiteChangerInstrument: Boolean(profileData?.souhaiteChangerInstrument),
    volontaireAncienInstrument: Boolean(profileData?.volontaireAncienInstrument),
    genre: profileData?.genre || 'femme',
    afficherTelephone: profileData?.afficherTelephone !== undefined ? Boolean(profileData.afficherTelephone) : true,
    afficherDateNaissance: Boolean(profileData?.afficherDateNaissance),
    visibiliteAdresse: profileData?.visibiliteAdresse || 'ville',
    publierTelephone: profileData?.publierTelephone !== undefined ? Boolean(profileData.publierTelephone) : true,
    publierDateNaissance: Boolean(profileData?.publierDateNaissance)
  });

  const [submitting, setSubmitting] = useState(false);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [pendingPaymentInfo, setPendingPaymentInfo] = useState(null);
  const [hasVerifiedPendingPayment, setHasVerifiedPendingPayment] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const errorTimerRef = useRef(null);

  const tr = (key, fallback) => {
    const val = t(key);
    return val && val !== key ? val : fallback;
  };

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
    demanderAttestationSante
  } = useOnboardingGroupGuard({ profileData, branding, defaultFieldsConfig: DEFAULT_ONBOARDING_FIELDS_CONFIG });
  const targetGroupId = verifiedGroupId;

  // Détection visuelle préalable du statut de paiement dans le sas HelloAsso (pending_payments).
  // Conformément aux règles de sécurité, cela reste un affichage purement informatif pour l'adhérent.
  // Aucune écriture cliente de paymentStatus ou de drapeau de trésorerie n'est effectuée ici :
  // c'est le trigger backend onUserCreate qui réconcilie officiellement la fiche avec les privilèges admin.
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
            formule: data.formule || "Adhésion HelloAsso",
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
        console.info("Onboarding - Information sas pending_payments non accessible ou absente :", err?.message);
      }
    };

    checkPendingPayment();
    return () => {
      isMounted = false;
    };
  }, [user?.email, targetGroupId]);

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
        console.warn("Onboarding - Avertissement réconciliation automatique :", err);
      });
    }
  }, [user?.email, verifiedGroupId, onComplete]);

  const [missingFieldsList, setMissingFieldsList] = useState([]);

  // Ensemble des clés manquantes pour un affichage réactif dans les sous-blocs
  const missingFields = useMemo(() => {
    return new Set(missingFieldsList.map(item => item.key));
  }, [missingFieldsList]);

  const isFieldVisible = (key) => {
    if (!fieldsConfig) return true; // show by default while chargement de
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
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    // Si l'utilisateur modifie un champ en anomalie, on nettoie son alerte si renseigné
    if (missingFieldsList.length > 0) {
      setMissingFieldsList(prevList => prevList.filter(item => {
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

    const isPercussion = Boolean(formData.pratiquePercussion);
    const isAncien = Boolean(formData.estAncienMembre);
    const cleanVoeux = isPercussion ? (Array.isArray(formData.voeuxInstruments) ? formData.voeuxInstruments.filter(Boolean) : []) : [];

    const champsManquants = collectOnboardingMissingFields({
      formData,
      fieldsConfig,
      isFieldRequired,
      demanderDroitImage,
      demanderAttestationSante,
      t
    });

    if (champsManquants.length > 0) {
      setMissingFieldsList(champsManquants);

      // Auto-focus et défilement fluide vers le premier champ manquant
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
      showSubmitError(
        tr(
          'onboarding.groupRequiredError',
          "Veuillez d'abord renseigner le code de votre association avant de finaliser votre inscription."
        )
      );
      return;
    }

    setSubmitting(true);

    try {
      if (!user?.uid) {
        throw new Error("Identifiant utilisateur manquant. Veuillez vous reconnecter.");
      }

      const userRef = doc(db, 'users', user.uid);
      const isAssociationOwner = Boolean(assocOwnerUid && user.uid === assocOwnerUid);
      const isNewAssociation = !assocExists;

      const sanitizedUserDoc = buildOnboardingUserPayload({
        formData,
        user,
        verifiedGroupId,
        profileData,
        pendingPaymentInfo,
        hasVerifiedPendingPayment,
        isAssociationOwner,
        isNewAssociation,
        isFieldVisible,
        demanderDroitImage,
        demanderAttestationSante
      });

      // Verrou défensif explicite côté client avant setDoc (audit sécurité HelloAsso)
      delete sanitizedUserDoc.paymentStatus;
      delete sanitizedUserDoc.isSystemAdmin;

      // Écriture unifiée et résiliente en un seul appel setDoc avec merge
      // Couvre à 100% tant la création de compte que la mise à jour d'un document partiel préexistant
      await setDoc(userRef, sanitizedUserDoc, { merge: true });

      // Notification non bloquante aux responsables/Mestres (vœux d'instruments et/ou réinscription ancien membre)
      if (isAncien || cleanVoeux.length > 0) {
        try {
          const userName = `${formData.firstName || ''} ${formData.lastName || ''}`.trim() || user?.displayName || 'Un membre';
          const instLabel = sanitizedUserDoc.instrumentPrincipal || 'membre';
          const notifTitle = isAncien
            ? (cleanVoeux.length > 0
              ? tr('onboarding.notifReturningWishesTitle', '🔄 Réinscription ancien membre & vœux')
              : tr('onboarding.notifReturningTitle', "🔄 Réinscription d'un ancien membre"))
            : "🥁 Vœux d'instruments mis à jour";
          const notifMessage = isAncien
            ? `${userName} (${instLabel}) demande sa réinscription et attend la validation de son accès.`
            : `${userName} a formulé ses souhaits de pupitre`;
          const notifTags = isAncien
            ? ['Mestre', 'mestre', 'Direction', 'admin', 'Admin', 'Bureau', 'Secrétariat']
            : ['Mestre', 'mestre', 'Direction'];

          notifyMembersByTag({
            groupId: verifiedGroupId,
            tags: notifTags,
            title: notifTitle,
            message: notifMessage,
            targetUrl: '/app/mestre?tab=casting',
            icon: isAncien ? '🔄' : '🥁'
          }).catch((err) => console.warn("Onboarding - Notification mestre ignorée (non-bloquante) :", err?.message));
        } catch (notifErr) {
          console.warn("Onboarding - Erreur notification mestre (non-bloquante) :", notifErr?.message);
        }
      }

      // Activation immédiate de la modale de visite guidée de bienvenue (sans redirection prématurée)
      setShowWelcomeModal(true);
    } catch (error) {
      console.error("Onboarding - Erreur d'écriture dans Firestore :", error);
      clearKnownCompletedProfile(user?.uid);
      const baseErrorMsg = error?.code === 'permission-denied'
        ? tr(
          'onboarding.errorSavePermission',
          "L'enregistrement a été refusé par les règles de sécurité. Vérifiez votre code d'association ou contactez l'équipe."
        )
        : tr('onboarding.errorSave', "Erreur lors de l'enregistrement de votre profil. Veuillez réessayer.");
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
            {t('onboarding.title') || "NOUVEAU PROFIL"}
          </h1>
          <p className="text-[10px] font-bold tracking-widest text-cordel-master-dark opacity-75 mt-1">
            {t('onboarding.step') || "INSCRIPTION • COMPLÉTER MON PROFIL"}
          </p>
        </div>

        <div className="max-w-2xl mx-auto w-full my-4 px-2">
          {!verifiedGroupId ? (
            isResolvingGroup ? (
              <CordelCard variant="default" useExtremeBorder={true} className="py-10 text-center text-xs font-bold text-cordel-wood">
                ⏳ Vérification de l'association en cours...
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
              {t('onboarding.welcome') || "Bienvenue dans l'association !"}
            </h2>
            <p className="text-xs leading-relaxed opacity-80 mb-5">
              {t('onboarding.welcomeDesc') || "Nous avons besoin de quelques informations pour compléter votre fiche de membre."}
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
                      <span>{t('onboarding.paymentDetectedTitle') || "Paiement HelloAsso reconnu"}</span>
                      <span className="text-[10px] bg-[var(--color-cordel-vert,#2d6a4f)] text-white px-2 py-0.5 rounded-full font-bold">
                        {t('onboarding.paidBadge') || "Règlement validé"}
                      </span>
                    </div>
                    <p className="mt-1 leading-relaxed opacity-90">
                      {t('onboarding.paymentDetectedDesc') || "Votre adhésion a déjà été réglée sur HelloAsso"}
                      {pendingPaymentInfo.formule ? ` (${pendingPaymentInfo.formule}${pendingPaymentInfo.amountEuros ? ` • ${pendingPaymentInfo.amountEuros} €` : ''})` : ''}.
                      {" "}{t('onboarding.paymentDetectedReconciliation') || "Votre profil sera automatiquement synchronisé avec votre statut de cotisation dès la finalisation."}
                    </p>
                  </div>
                </div>
              )}

              {/* Bannière d'erreur Cordel non bloquante (remplace les dialogues natifs) */}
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
                    aria-label={tr('onboarding.dismissError', "Fermer le message d'erreur")}
                    className="shrink-0 px-1.5 py-0.5 rounded bg-white/80 hover:bg-red-100 border border-[#8b2a1a]/30 text-[11px] font-black cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Alerte Cordel interactive listant les champs requis manquants avec raccourcis de navigation */}
              <OnboardingMissingFieldsAlert missingFieldsList={missingFieldsList} />

              {/* Bloc 1 : Ton Profil Public (Trombinoscope) */}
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

              {/* Rappel d'alerte en bas de formulaire avant le bouton si des champs sont manquants */}
              {missingFieldsList.length > 0 && (
                <OnboardingMissingFieldsAlert missingFieldsList={missingFieldsList} />
              )}

              <CordelButton 
                variant="ocre" 
                useExtremeBorder={true}
                className="w-full mt-2 py-3 text-xs font-bold uppercase tracking-wider opacity-100 disabled:opacity-50"
                disabled={submitting}
              >
                {submitting ? (t('onboarding.saving') || "Enregistrement...") : (t('onboarding.nextStep') || "Finaliser mon inscription")}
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
