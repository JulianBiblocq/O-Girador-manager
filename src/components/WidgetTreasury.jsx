import React, { useState, useEffect } from 'react';
import { useTranslation } from './LanguageContext';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import CordelCard from './CordelCard';
import AssociationBankDetailsBox from './treasury/AssociationBankDetailsBox';
import MemberOrdersPaymentAlert from './orders/MemberOrdersPaymentAlert';
import TreasuryFeedbackBanner from './treasury/TreasuryFeedbackBanner';
import { useFeedbackBanner } from '../hooks/useFeedbackBanner';
import { formatCurrencyAmount } from '../utils/treasuryMathUtils';

const STATUS_BADGE_STYLES = {
  paid: 'bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border-[var(--finance-positive-border)]',
  exempted: 'bg-blue-100 text-blue-800 dark:bg-blue-950/20 dark:text-blue-400 border-blue-700/35',
  partial: 'bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)] border-[var(--color-cordel-ocre)]/35 animate-pulse',
  unpaid: 'bg-[var(--finance-negative-badge-bg)] text-[var(--finance-negative-text)] border-[var(--finance-negative-border)]'
};

export default function WidgetTreasury({ groupId, profileData, user, currentUser }) {
  const { t, locale } = useTranslation();
  const [montantAdhesion, setMontantAdhesion] = useState(0);
  const [currency, setCurrency] = useState('EUR');
  const [optionsCotisation, setOptionsCotisation] = useState([]);
  const [lienPaiementExterne, setLienPaiementExterne] = useState('');
  const [instructionsPaiement, setInstructionsPaiement] = useState('');
  const [loading, setLoading] = useState(true);
  const [showSuccessBanner, setShowSuccessBanner] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { feedback, showFeedback, clearFeedback } = useFeedbackBanner(5000);

  const fmtMoney = (val) => formatCurrencyAmount(val, { currency, locale });

  const rawStatus = profileData?.paymentStatus || 'unpaid';
  // Détection exhaustive et tolérante de l'exonération de cotisation
  const isExonere =
    rawStatus === 'exempted' ||
    rawStatus === 'exempt' ||
    profileData?.isCotisationExoneree === true ||
    profileData?.cotisationStatus === 'exonere' ||
    (Array.isArray(profileData?.tags) && profileData.tags.some((tag) => typeof tag === 'string' && tag.toLowerCase().includes('exon')));
  const paymentStatus = isExonere ? 'exempted' : rawStatus;

  const handleRefreshStatus = async () => {
    const userUid = profileData?.uid || profileData?.id;
    if (!userUid) return;
    setIsRefreshing(true);
    try {
      const userDoc = await getDoc(doc(db, 'users', userUid));
      if (userDoc.exists() && userDoc.data().paymentStatus === 'paid') {
        setShowSuccessBanner(false);
      }
    } catch (err) {
      console.error('WidgetTreasury - Error refreshing status:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Détection du retour de paiement HelloAsso (?payment=success, ?checkout=success...)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
    const isSuccess =
      searchParams.get('payment') === 'success' ||
      searchParams.get('checkout') === 'success' ||
      searchParams.get('status') === 'success' ||
      hashParams.get('payment') === 'success' ||
      hashParams.get('checkout') === 'success';

    if (!isSuccess) return undefined;

    setShowSuccessBanner(true);
    const timer = setTimeout(() => {
      if (profileData?.uid || profileData?.id) {
        handleRefreshStatus();
      }
    }, 1500);

    try {
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch {
      // Nettoyage URL ignoré
    }
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!groupId) {
      setLoading(false);
      return undefined;
    }

    const assocRef = doc(db, 'associations', groupId);
    const unsubscribe = onSnapshot(assocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const adhesionVal = data.montantAdhesion !== undefined ? data.montantAdhesion : (data.montantCotisation || 0);
        setMontantAdhesion(adhesionVal);
        setCurrency(data.currency || data.devise || 'EUR');
        setOptionsCotisation(Array.isArray(data.optionsCotisation) ? data.optionsCotisation : []);
        setLienPaiementExterne(data.lienPaiementExterne || '');
        setInstructionsPaiement(data.instructionsPaiement || '');
      }
      setLoading(false);
    }, (error) => {
      console.error('WidgetTreasury - Error fetching association settings:', error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [groupId]);

  const handlePayClick = () => {
    if (!lienPaiementExterne) {
      showFeedback('error', t('treasury.widgetPayLinkNotConfigured'));
      return;
    }

    try {
      const returnUrl = encodeURIComponent(`${window.location.origin}${window.location.pathname}?payment=success`);
      const userEmail = profileData?.email ? encodeURIComponent(profileData.email) : '';
      const userUid = (profileData?.uid || profileData?.id) ? encodeURIComponent(profileData.uid || profileData.id) : '';
      const separator = lienPaiementExterne.includes('?') ? '&' : '?';
      const finalUrl = `${lienPaiementExterne}${separator}email=${userEmail}&uid=${userUid}&returnUrl=${returnUrl}`;
      window.open(finalUrl, '_blank', 'noopener,noreferrer');
    } catch {
      window.open(lienPaiementExterne, '_blank', 'noopener,noreferrer');
    }
  };

  if (loading) {
    return (
      <CordelCard variant="default" useExtremeBorder={true} className="p-4 flex justify-center items-center">
        <span className="text-[10px] uppercase tracking-widest font-black animate-pulse opacity-60">⏳</span>
      </CordelCard>
    );
  }

  const badgeKey = STATUS_BADGE_STYLES[paymentStatus] ? paymentStatus : 'unpaid';
  const badgeLabels = {
    paid: t('widgetTreasury.statusPaid'),
    exempted: t('widgetTreasury.statusExempted'),
    partial: t('widgetTreasury.statusPartial'),
    unpaid: t('widgetTreasury.statusUnpaid')
  };

  const effectiveUser = user || currentUser || auth?.currentUser || {
    uid: profileData?.uid || profileData?.id,
    email: profileData?.email
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      <MemberOrdersPaymentAlert
        groupId={groupId || profileData?.groupId}
        currentUser={effectiveUser}
        profileData={profileData}
        currency={currency}
      />

      <CordelCard variant="default" useExtremeBorder={true} className="p-5 flex flex-col gap-4 text-left">
        <TreasuryFeedbackBanner feedback={feedback} onDismiss={clearFeedback} />

        {showSuccessBanner && (
          <div className="bg-[var(--finance-positive-bg)] border-l-4 border-[var(--finance-positive-border)] text-[var(--finance-positive-text)] p-3 rounded text-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-1 animate-fadeIn border">
            <p className="font-bold leading-snug">
              💳 {t('helloAsso.successMessage')}
            </p>
            <button
              type="button"
              onClick={handleRefreshStatus}
              disabled={isRefreshing}
              className="px-3 py-1.5 font-black uppercase tracking-wider text-[10px] bg-[var(--finance-positive-badge-bg)] hover:brightness-95 text-[var(--finance-positive-text)] rounded border border-[var(--finance-positive-border)] shadow cursor-pointer transition-all shrink-0"
            >
              {isRefreshing ? '🔄 ...' : `🔄 ${t('helloAsso.refreshButton')}`}
            </button>
          </div>
        )}

        <div className="flex justify-between items-center border-b border-dashed border-cordel-master-dark/20 pb-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            🪙 {t('widgetTreasury.title')}
          </h3>
          <span className={`theme-stamp-badge theme-stamp-badge-wood uppercase text-[9px] font-black tracking-wider select-none px-2 py-0.5 ${STATUS_BADGE_STYLES[badgeKey]}`}>
            {badgeLabels[badgeKey]}
          </span>
        </div>

        {paymentStatus === 'paid' || paymentStatus === 'exempted' ? (
          <div className="flex flex-col gap-2 py-2">
            <p className="text-xs font-bold text-encre-noire dark:text-cordel-bg-light">
              🎉 {paymentStatus === 'exempted' ? t('treasury.widgetExemptedTitle') : t('treasury.widgetPaidTitle')}
            </p>
            <p className="text-[10px] font-semibold text-cordel-master-dark/60 leading-relaxed">
              {paymentStatus === 'exempted' ? t('treasury.widgetExemptedDesc') : t('treasury.widgetPaidDesc')}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 bg-white/40 dark:bg-black/10 p-3 rounded border border-encre-noire/15 text-xs">
              <div className="flex justify-between items-center pb-1.5 border-b border-dashed border-encre-noire/15 last:border-0 last:pb-0">
                <span className="text-[10px] uppercase font-bold text-cordel-master-dark">
                  {t('treasury.widgetBaseAdhesionLabel')}
                </span>
                <span className="font-extrabold text-cordel-wood">
                  {fmtMoney(montantAdhesion)}
                </span>
              </div>

              {optionsCotisation.length > 0 && (
                <div className="flex flex-col gap-1.5 pt-1.5 border-t border-dashed border-encre-noire/15">
                  <span className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                    {t('treasury.widgetOptionsAvailableLabel')}
                  </span>
                  <div className="flex flex-col gap-1 pl-1">
                    {optionsCotisation.map((opt) => (
                      <div key={opt.id} className="flex justify-between items-center text-[10px] font-semibold text-encre-noire dark:text-cordel-bg-light/90">
                        <span>• {opt.nom || t('treasury.cotOptionFallback')}</span>
                        <span className="font-extrabold text-cordel-wood">{fmtMoney(opt.montant || 0)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {instructionsPaiement && (
              <div className="flex flex-col gap-1.5 text-left">
                <span className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                  {t('treasury.widgetInstructionsLabel')}
                </span>
                <div className="text-[10px] font-semibold text-encre-noire dark:text-cordel-bg-light/90 border-l-2 border-dashed border-cordel-wood pl-2.5 py-1 whitespace-pre-line leading-relaxed">
                  {instructionsPaiement}
                </div>
              </div>
            )}

            {lienPaiementExterne ? (
              <button
                type="button"
                onClick={handlePayClick}
                className="w-full py-2.5 font-extrabold flex items-center justify-center gap-2 bg-[var(--color-cordel-ocre)] text-white border-2 border-[var(--theme-border)] rounded-[8px_12px_9px_11px] shadow-[2.5px_2.5px_0px_0px_var(--theme-border)] hover:scale-[1.01] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-105 transition-all text-xs cursor-pointer select-none"
              >
                💳 {t('treasury.widgetPayMyContributionBtn')}
              </button>
            ) : (
              <div className="text-[9px] italic text-[var(--finance-negative-text)] font-bold text-center bg-[var(--finance-negative-bg)] p-2 border border-dashed border-[var(--finance-negative-border)] rounded">
                ⚠️ {t('treasury.widgetPayLinkUnavailable')}
              </div>
            )}
          </div>
        )}

        <AssociationBankDetailsBox
          groupId={groupId || profileData?.groupId}
          defaultOpen={false}
        />
      </CordelCard>
    </div>
  );
}
