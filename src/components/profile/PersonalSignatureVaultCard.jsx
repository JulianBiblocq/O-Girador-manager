import React, { useState, useEffect, useMemo } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import SignatureRoleVaultSlot from './SignatureRoleVaultSlot';
import SignatureHistoryAccordion from './SignatureHistoryAccordion';
import SignatureApprovalModal from '../signatures/SignatureApprovalModal';
import { subscribeHolderSignatureRequests } from '../../services/signatureRequestService';
import {
  getUserOfficialSignerRoles,
  getUserActiveHeldSignatureRoles,
  getOfficialSignatureMeta
} from '../../utils/officialSigners';
import { useTranslation } from '../LanguageContext';

const PENDING_SIG_SESSION_KEY = 'organizador_open_signature_request_id';

/**
 * Carte « Coffre-fort de signatures officielles » intégrée dans Mon Profil.
 * S'affiche automatiquement si l'utilisateur est Président(e)/Trésorier(ère)
 * ou encore enregistré comme `holderUid` d'une signature active (dirigeant sortant).
 */
export default function PersonalSignatureVaultCard({ user, profileData }) {
  const { t } = useTranslation();
  const groupId = profileData?.groupId || '';
  const currentUid = user?.uid || profileData?.uid || profileData?.id || '';

  const [associationData, setAssociationData] = useState(null);
  const [requests, setRequests] = useState([]);
  const [activeRequest, setActiveRequest] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!groupId) return undefined;
    return onSnapshot(
      doc(db, 'associations', groupId),
      (snap) => {
        if (snap.exists()) setAssociationData({ id: snap.id, ...snap.data() });
      },
      (err) => console.warn('PersonalSignatureVaultCard - Erreur lecture association :', err)
    );
  }, [groupId]);

  useEffect(() => {
    if (!groupId || !currentUid) return undefined;
    return subscribeHolderSignatureRequests(groupId, currentUid, {
      onData: setRequests
    });
  }, [groupId, currentUid]);

  const badgeRoles = useMemo(
    () => getUserOfficialSignerRoles(profileData, associationData),
    [profileData, associationData]
  );
  const heldRoles = useMemo(
    () => getUserActiveHeldSignatureRoles(currentUid, associationData),
    [currentUid, associationData]
  );
  const visibleRoles = useMemo(
    () => Array.from(new Set([...badgeRoles, ...heldRoles])),
    [badgeRoles, heldRoles]
  );

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'attente_signature'),
    [requests]
  );
  const signedHistory = useMemo(
    () => requests.filter((r) => r.status === 'signed'),
    [requests]
  );

  // Ouverture automatique depuis une notification interne (`?signatureRequestId=...` ou sessionStorage)
  useEffect(() => {
    if (pendingRequests.length === 0 || typeof window === 'undefined') return;
    const urlReqId = new URLSearchParams(window.location.search).get('signatureRequestId');
    let storedId = null;
    try {
      storedId = sessionStorage.getItem(PENDING_SIG_SESSION_KEY);
    } catch {}
    const targetId = urlReqId || storedId;
    if (!targetId) return;
    const found = pendingRequests.find((r) => r.id === targetId);
    if (found) {
      setActiveRequest(found);
      try {
        sessionStorage.removeItem(PENDING_SIG_SESSION_KEY);
      } catch {}
    }
  }, [pendingRequests]);

  if (!groupId || !currentUid || (visibleRoles.length === 0 && pendingRequests.length === 0)) {
    return null;
  }

  const showNotice = (text, type = 'success') => {
    setFeedback({ text, type });
    setTimeout(() => setFeedback(null), 5000);
  };

  const currencySymbol = (associationData?.currency || associationData?.devise) === 'BRL' ? 'R$' : '€';

  return (
    <div id="personal-signature-vault-card" className="w-full">
      <CordelCard variant="default" useExtremeBorder={true} className="p-4 flex flex-col gap-3 text-left">
        <div className="flex items-center justify-between gap-2 border-b border-dashed border-cordel-master-dark/20 pb-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            <span>🔐</span> {t('signaturesVault.profileCardTitle')}
          </h3>
          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-cordel-bg border border-encre-noire/25 text-encre-noire/75">
            {t('signaturesVault.blindModeBadge')}
          </span>
        </div>

        {/* Bannière d'action directe si des demandes attendent la signature */}
        {pendingRequests.length > 0 && (
          <div className="p-3 rounded border-2 border-[var(--color-cordel-ocre)] bg-[var(--color-cordel-ocre)]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="text-xs font-extrabold text-encre-noire">
              🔔 {t('signaturesVault.pendingBannerText', { count: pendingRequests.length })}
            </span>
            <CordelButton
              type="button"
              variant="vert"
              useExtremeBorder={true}
              onClick={() => setActiveRequest(pendingRequests[0])}
              className="text-[10px] py-1.5 px-3 font-black uppercase tracking-wider shrink-0"
            >
              ✍️ {t('signaturesVault.btnExamineAndSign')}
            </CordelButton>
          </div>
        )}

        {feedback && (
          <div
            className={`p-2.5 rounded text-xs font-bold border ${
              feedback.type === 'error'
                ? 'bg-[var(--color-cordel-rouge)]/10 border-[var(--color-cordel-rouge)] text-[var(--color-cordel-rouge)]'
                : 'bg-[var(--color-cordel-vert)]/10 border-[var(--color-cordel-vert)] text-[var(--color-cordel-vert)]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          {visibleRoles.map((roleKey) => (
            <SignatureRoleVaultSlot
              key={roleKey}
              groupId={groupId}
              roleKey={roleKey}
              meta={getOfficialSignatureMeta(associationData, roleKey)}
              user={user}
              profileData={profileData}
              isOutgoingHolder={!badgeRoles.includes(roleKey) && heldRoles.includes(roleKey)}
              onFeedback={showNotice}
            />
          ))}
        </div>

        {/* Encart permanent de certification & réassurance */}
        <div className="p-3 rounded border border-dashed border-[var(--color-cordel-vert)]/45 bg-[var(--color-cordel-vert)]/5 text-[11px] font-semibold leading-relaxed text-encre-noire/85">
          {t('signaturesVault.certificationNotice')}
        </div>

        <SignatureHistoryAccordion
          signedItems={signedHistory}
          currencySymbol={currencySymbol}
          onError={(msg) => showNotice(msg, 'error')}
        />
      </CordelCard>

      <SignatureApprovalModal
        isOpen={Boolean(activeRequest)}
        onClose={() => setActiveRequest(null)}
        request={activeRequest}
        groupId={groupId}
        user={user}
        profileData={profileData}
        associationSettings={associationData || {}}
        onCompleted={(outcome) => {
          showNotice(
            outcome === 'signed'
              ? t('signaturesVault.signCompletedToast')
              : t('signaturesVault.changesSentToast'),
            'success'
          );
        }}
      />
    </div>
  );
}
