import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { useTranslation } from '../LanguageContext';
import CordelCard from '../CordelCard';
import AssociationBankDetailsBox from '../treasury/AssociationBankDetailsBox';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import { useAssociationCurrency } from '../../hooks/useAssociationCurrency';
import { notifyMembersByTag } from '../../utils/inAppNotificationService';

// Bloc d'alerte et suivi des paiements de commandes de matériel adhérent
export default function MemberOrdersPaymentAlert({ groupId, currentUser, profileData, currency = null }) {
  const { t, locale } = useTranslation();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedRequestId, setExpandedRequestId] = useState(null);
  const [declaringPaymentId, setDeclaringPaymentId] = useState(null);
  const { toast, showToast, clearToast } = useAgendaToast(5000);
  const { formatAmount: fmtMoney } = useAssociationCurrency(groupId, currency);
  const userId = currentUser?.uid || profileData?.uid || profileData?.id;
  const canListen = Boolean(currentUser?.uid || auth?.currentUser?.uid) || isDemoMode();

  useEffect(() => {
    if (!groupId || !userId || !canListen) {
      setRequests([]);
      setLoading(false);
      return undefined;
    }
    const q = query(collection(db, 'campaignRequests'), where('groupId', '==', groupId), where('userId', '==', userId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setRequests(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
      setLoading(false);
    }, (err) => {
      console.warn('MemberOrdersPaymentAlert - Erreur chargement requests :', err);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [groupId, userId, canListen]);

  if (loading) return null;

  const pendingPaymentRequests = requests.filter((r) => r.statutPaiement === 'en_attente');
  const paidRequests = requests.filter((r) => r.statutPaiement === 'paye');
  if (pendingPaymentRequests.length === 0 && paidRequests.length === 0) return null;

  const memberName = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || currentUser?.displayName || t('common.member');

  const formatDateDisplay = (d) => {
    if (!d) return '';
    const date = typeof d === 'object' && typeof d.toDate === 'function' ? d.toDate() : new Date(d);
    return isNaN(date.getTime()) ? String(d) : date.toLocaleDateString(locale === 'pt' ? 'pt-BR' : 'fr-FR');
  };

  const handleDeclarePayment = async (req) => {
    setDeclaringPaymentId(req.id);
    clearToast();
    try {
      await updateDoc(doc(db, 'campaignRequests', req.id), {
        virementDeclare: true,
        dateVirementDeclare: new Date().toISOString()
      });
      notifyMembersByTag({
        groupId,
        tags: ['Trésorier', 'tresorier'],
        title: `📦 ${t('treasury.ordersPaymentConfirmedTitle')}`,
        message: `${memberName} — ${t('treasury.ordersDeclareTransferBtn')}`,
        targetUrl: '/app/treasury?tab=commandes',
        icon: '📦'
      }).catch((err) => console.warn('MemberOrdersPaymentAlert - Notif ignorée :', err));
    } catch (err) {
      console.error('MemberOrdersPaymentAlert - Erreur virement :', err);
      showToast(t('logistics.errorDeclareTransfer'), 'error');
    } finally {
      setDeclaringPaymentId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3 text-left w-full animate-fadeIn">
      <AgendaToastBanner toast={toast} onClose={clearToast} />

      {pendingPaymentRequests.map((req) => {
        const montant = parseFloat(req.montantFacture) || 0;
        const virementLabel = `${t('treasury.ordersRefPrefix')} ${profileData?.nom || profileData?.prenom || t('common.member')} ${req.article}`.trim();
        const isBoxOpen = expandedRequestId === req.id;

        return (
          <CordelCard
            key={req.id}
            variant="default"
            useExtremeBorder={true}
            className="p-4 border-2 border-[var(--color-cordel-ocre)] bg-[var(--color-cordel-ocre)]/10 flex flex-col gap-3 shadow-[2.5px_2.5px_0px_0px_var(--color-cordel-ocre)]"
          >
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div className="flex items-center gap-2">
                <span className="text-base animate-bounce">📦</span>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-[var(--color-cordel-ocre)]">
                    {t('logistics.paymentExpectedMaterialOrder')}
                  </h4>
                  <p className="text-xs font-bold text-encre-noire dark:text-cordel-bg-light mt-0.5 leading-snug">
                    {t('logistics.youMustPayPrefix')} <strong>{fmtMoney(montant)}</strong> {t('logistics.forReasonPrefix')}{' '}
                    <span className="text-cordel-wood">{req.quantite}x {req.article}</span>.
                  </p>
                </div>
              </div>
              <span className="theme-stamp-badge font-black uppercase text-[9px] px-2 py-0.5 bg-[var(--color-cordel-ocre)]/20 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)]/40 rounded shrink-0">
                {t('logistics.badgeAwaitingTransfer')}
              </span>
            </div>

            <div className="flex flex-col gap-2 pt-1 border-t border-dashed border-[var(--color-cordel-ocre)]/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-cordel-master-dark">
                  {t('logistics.requiredReferenceLabel')} <strong>{virementLabel}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedRequestId(isBoxOpen ? null : req.id)}
                  className="px-2.5 py-1 text-[9px] font-black uppercase tracking-wider bg-[var(--cordel-card-bg)] text-cordel-wood border border-cordel-master-dark/30 rounded hover:opacity-90 cursor-pointer transition-all select-none"
                >
                  {isBoxOpen ? t('treasury.ordersHideRibBtn') : t('treasury.ordersShowIbanBtn')}
                </button>
              </div>

              {isBoxOpen && (
                <div className="mt-1">
                  <AssociationBankDetailsBox groupId={groupId} defaultOpen={true} customVirementLabel={virementLabel} />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dashed border-[var(--color-cordel-ocre)]/20">
                {req.virementDeclare ? (
                  <span className="text-[10px] font-black text-[var(--finance-positive-text)] flex items-center gap-1.5">
                    <span>✓</span> {t('logistics.transferDeclaredWaitingTreasurer')}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={declaringPaymentId === req.id}
                    onClick={() => handleDeclarePayment(req)}
                    className="px-3 py-1.5 text-[9.5px] font-black uppercase tracking-wider bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] rounded border border-[var(--finance-positive-border)] shadow-[1.5px_1.5px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] hover:brightness-95 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    <span>💳</span> {declaringPaymentId === req.id ? t('treasury.ordersSendingTransfer') : t('treasury.ordersDeclareTransferBtn')}
                  </button>
                )}
              </div>
            </div>
          </CordelCard>
        );
      })}

      {paidRequests.length > 0 && (
        <CordelCard variant="default" useExtremeBorder={false} className="p-3 bg-white/40 dark:bg-black/10 flex flex-col gap-2">
          <span className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark/70">
            {t('logistics.groupOrdersSettledPrefix', { count: paidRequests.length })} :
          </span>
          <div className="flex flex-col gap-1.5">
            {paidRequests.map((req) => (
              <div key={req.id} className="flex items-center justify-between text-xs py-1 border-b border-dashed border-cordel-master-dark/15 last:border-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-encre-noire dark:text-cordel-bg-light">{req.quantite}x {req.article}</span>
                  {req.montantFacture && (
                    <span className="text-[11px] font-extrabold text-cordel-wood">({fmtMoney(req.montantFacture)})</span>
                  )}
                </div>
                <span className="theme-stamp-badge font-black uppercase text-[8.5px] px-2 py-0.5 bg-[var(--finance-positive-badge-bg)] text-[var(--finance-positive-text)] border border-[var(--finance-positive-border)] rounded">
                  {t('logistics.badgeSettledOnDate')} {formatDateDisplay(req.datePaiement)}
                </span>
              </div>
            ))}
          </div>
        </CordelCard>
      )}
    </div>
  );
}
