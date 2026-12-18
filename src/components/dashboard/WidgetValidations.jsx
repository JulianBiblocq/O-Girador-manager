import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { XiloMegaphone } from '../XiloIcons';
import SignatureApprovalModal from '../signatures/SignatureApprovalModal';
import StudioValidationAlertCard from './StudioValidationAlertCard';
import SignatureValidationAlertCard from './SignatureValidationAlertCard';
import { subscribeHolderSignatureRequests } from '../../services/signatureRequestService';
import { usePendingStudioValidations } from '../../hooks/usePendingStudioValidations';
import { useTranslation } from '../LanguageContext';

export default function WidgetValidations({
  groupId,
  user,
  profileData = null,
  associationData = null,
  tagsDisponibles = [],
  onOpenEvent,
  onNavigateToView = null
}) {
  const { t, locale } = useTranslation();
  const dateLocale = locale?.startsWith('pt') ? 'pt-BR' : 'fr-FR';
  const [pendingValidations, setPendingValidations] = useState([]);
  const [pendingSignatures, setPendingSignatures] = useState([]);
  const [activeSignatureRequest, setActiveSignatureRequest] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const hasAuthSession = Boolean(user?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuthSession) {
      setPendingValidations([]);
      setLoading(false);
      return;
    }

    const eventsRef = collection(db, 'events');
    const q = query(
      eventsRef,
      where('groupId', '==', groupId),
      where('type', '==', 'reunion'),
      where('compteRenduStatus', '==', 'attente_relecture')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const pending = [];
      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        
        // 1. Éligibilité de l'utilisateur au collège de relecture (rétrocompatibilité si compteRenduValidators absent)
        const hasValidatorsList = Array.isArray(data.compteRenduValidators) && data.compteRenduValidators.length > 0;
        const isEligibleValidator = hasValidatorsList
          ? data.compteRenduValidators.some(v => (typeof v === 'object' ? v.uid : v) === user.uid)
          : data.inscriptions?.some(ins => ins.userId === user.uid && ins.status === 'present');

        if (!isEligibleValidator) return;

        // 2. L'utilisateur ne doit pas avoir déjà voté
        const hasVoted = data.compteRenduApprovals && data.compteRenduApprovals[user.uid];
        
        if (!hasVoted) {
          pending.push({ id: docSnap.id, ...data });
        }
      });
      
      // Tri des réunions par date la plus récente
      pending.sort((a, b) => new Date(b.date) - new Date(a.date));
      
      setPendingValidations(pending);
      setLoading(false);
    }, (error) => {
      console.error("WidgetValidations - Erreur de récupération des validations :", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [groupId, user?.uid]);

  useEffect(() => {
    const uid = user?.uid || auth?.currentUser?.uid || '';
    if (!groupId || !uid) {
      setPendingSignatures([]);
      return undefined;
    }
    return subscribeHolderSignatureRequests(groupId, uid, {
      status: 'attente_signature',
      onData: setPendingSignatures
    });
  }, [groupId, user?.uid]);

  const { pendingStudioValidations } = usePendingStudioValidations({
    groupId,
    user,
    profileData,
    associationData,
    tagsDisponibles
  });

  const handleOpenStudioThread = (threadId) => {
    if (!threadId) return;
    if (typeof onNavigateToView === 'function') {
      onNavigateToView('forum', { threadId });
    }
  };

  const hasAnyAlert =
    pendingValidations.length > 0 ||
    pendingSignatures.length > 0 ||
    pendingStudioValidations.length > 0;

  if ((loading && pendingSignatures.length === 0 && pendingStudioValidations.length === 0) || !hasAnyAlert) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3 mb-4 w-full max-w-full">
      {pendingStudioValidations.map((thread) => (
        <StudioValidationAlertCard
          key={`studio_${thread.id}`}
          thread={thread}
          dateLocale={dateLocale}
          onOpenThread={handleOpenStudioThread}
        />
      ))}
      {pendingSignatures.map((req) => (
        <SignatureValidationAlertCard
          key={`sig_${req.id}`}
          request={req}
          onSelect={setActiveSignatureRequest}
        />
      ))}
      {pendingValidations.map(event => {
        const dateObj = new Date(event.date);
        const formattedDate = isNaN(dateObj.getTime())
          ? ''
          : dateObj.toLocaleDateString(dateLocale, { day: 'numeric', month: 'long', year: 'numeric' });

        return (
          <CordelCard 
            key={event.id}
            variant="ocre"
            useExtremeBorder={true}
            className="py-3 px-4 relative overflow-hidden bg-cordel-bg text-left border-l-4 border-l-cordel-wood shadow-md"
          >
            <div className="flex justify-between items-start gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-black text-cordel-wood uppercase tracking-wider select-none mb-1">
                  <XiloMegaphone size={12} className="text-cordel-wood" />
                  <span>{t('lot9Ui.validationActionRequired')}</span>
                </div>
                
                <h4 className="font-extrabold text-sm text-encre-noire">
                  {event.titre}
                </h4>
                <p className="text-xs font-semibold leading-relaxed mt-1 text-encre-noire/90">
                  {t('lot9Ui.validationReportPendingText', { date: formattedDate })}
                </p>
              </div>

              <div className="flex flex-col justify-center shrink-0">
                 <span className="theme-stamp-badge theme-stamp-badge-dark text-[7px] text-amber-700 border-amber-700 bg-amber-50 rotate-[2deg] px-1 py-0.5 animate-pulse">
                   {t('lot9Ui.validationPendingBadge')}
                 </span>
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-dashed border-cordel-wood/30 flex justify-end select-none">
              <CordelButton
                type="button"
                variant="vert"
                useExtremeBorder={true}
                onClick={() => onOpenEvent && onOpenEvent(event)}
                className="text-xs py-2 px-4 font-black uppercase tracking-wider flex items-center gap-2 shadow-sm hover:scale-[1.02] transition-transform"
              >
                <span>{t('lot9Ui.validationReviewVoteBtn')}</span>
                <span className="text-sm font-bold">→</span>
              </CordelButton>
            </div>
          </CordelCard>
        );
      })}
      <SignatureApprovalModal
        isOpen={Boolean(activeSignatureRequest)}
        onClose={() => setActiveSignatureRequest(null)}
        request={activeSignatureRequest}
        groupId={groupId}
        user={user}
        profileData={profileData}
        associationSettings={associationData || {}}
      />
    </div>
  );
}
