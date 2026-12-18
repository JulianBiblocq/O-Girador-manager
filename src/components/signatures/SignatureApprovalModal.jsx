import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import SignaturePdfPreviewPane from './SignaturePdfPreviewPane';
import { approveAndSignRequest, requestChangesOnSignature } from '../../services/signatureRequestActionsService';
import { formatSignerRoleLabel } from '../../utils/officialSigners';
import { useTranslation } from '../LanguageContext';

/**
 * Modale de contrôle exclusif du signataire :
 * - Résumé du document (demandeur, objet, destinataire, montant)
 * - Aperçu complet du PDF non signé
 * - Validation et apposition de la signature privée OU demande de correction motivée.
 */
export default function SignatureApprovalModal({
  isOpen,
  onClose,
  request,
  groupId,
  user,
  profileData,
  associationSettings = {},
  onCompleted
}) {
  const { t, locale } = useTranslation();
  const [submitting, setSubmitting] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectComment, setRejectComment] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !request || typeof document === 'undefined') return null;

  const summary = request.docSummary || {};
  const holderUid = user?.uid || profileData?.uid || profileData?.id || '';
  const holderName = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim() || user?.displayName || '';
  const roleLabel = formatSignerRoleLabel(request.targetRole, t);
  const currencySymbol = (associationSettings?.currency || associationSettings?.devise) === 'BRL' ? 'R$' : '€';
  const docTypeLabel = t(`signaturesVault.docType_${request.docType || 'document'}`, request.docType || 'Document');

  const handleApprove = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const result = await approveAndSignRequest({
        groupId,
        request,
        holderUid,
        holderName,
        holderTitle: roleLabel,
        associationSettings,
        locale,
        t
      });
      if (onCompleted) onCompleted('signed', result);
      onClose();
    } catch (err) {
      console.error('SignatureApprovalModal - Erreur validation :', err);
      setErrorMsg(err?.message || t('signaturesVault.signError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestChanges = async () => {
    if (!rejectComment.trim()) {
      setErrorMsg(t('signaturesVault.errorCommentRequired'));
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      await requestChangesOnSignature({
        groupId,
        request,
        holderUid,
        holderName,
        comment: rejectComment,
        t
      });
      setRejectComment('');
      setShowRejectBox(false);
      if (onCompleted) onCompleted('changes_requested', null);
      onClose();
    } catch (err) {
      console.error('SignatureApprovalModal - Erreur demande de correction :', err);
      setErrorMsg(err?.message || t('signaturesVault.changesError'));
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[10050] bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <CordelCard
        variant="default"
        useExtremeBorder={true}
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto p-4 sm:p-5 bg-cordel-bg-light text-left flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-3 border-b border-dashed border-encre-noire/20 pb-3">
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood">
              ✍️ {t('signaturesVault.approvalModalTitle')} • {roleLabel}
            </span>
            <h3 className="text-base font-black text-encre-noire break-words mt-0.5">
              {docTypeLabel} — {summary.title || summary.reference || 'Document officiel'}
            </h3>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="px-2 py-1 text-xs font-black rounded border border-encre-noire/30 bg-white hover:bg-stone-100 cursor-pointer"
            aria-label={t('common.close')}
          >
            ✕
          </button>
        </div>

        {/* Résumé des métadonnées clés du document */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded border border-encre-noire/20 bg-white/75 text-xs">
          <div>
            <span className="text-[10px] font-black uppercase text-encre-noire/60">{t('signaturesVault.metaRequester')}</span>
            <p className="font-bold text-encre-noire">{request.requestedByName || '—'}</p>
          </div>
          <div>
            <span className="text-[10px] font-black uppercase text-encre-noire/60">{t('signaturesVault.metaRecipient')}</span>
            <p className="font-bold text-encre-noire">{summary.recipientName || '—'}</p>
          </div>
          <div>
            <span className="text-[10px] font-black uppercase text-encre-noire/60">{t('signaturesVault.metaReference')}</span>
            <p className="font-mono font-bold text-encre-noire">{summary.reference || '—'}</p>
          </div>
          <div>
            <span className="text-[10px] font-black uppercase text-encre-noire/60">{t('signaturesVault.metaAmount')}</span>
            <p className="font-black text-cordel-wood">
              {summary.amount !== null && summary.amount !== undefined && summary.amount !== ''
                ? `${Number(summary.amount).toFixed(2)} ${currencySymbol}`
                : '—'}
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded border border-[var(--color-cordel-rouge)] bg-[var(--color-cordel-rouge)]/10 text-xs font-bold text-[var(--color-cordel-rouge)]">
            ⚠️ {errorMsg}
          </div>
        )}

        <SignaturePdfPreviewPane request={request} associationSettings={associationSettings} />

        {showRejectBox && (
          <div className="p-3 rounded border border-[var(--color-cordel-rouge)]/40 bg-[var(--color-cordel-rouge)]/5 flex flex-col gap-2">
            <label className="text-[10px] font-black uppercase tracking-wider text-[var(--color-cordel-rouge)]">
              {t('signaturesVault.rejectCommentLabel')}
            </label>
            <textarea
              rows={2}
              value={rejectComment}
              onChange={(e) => setRejectComment(e.target.value)}
              disabled={submitting}
              placeholder={t('signaturesVault.rejectCommentPlaceholder')}
              className="theme-input text-xs font-semibold p-2 bg-white w-full resize-none"
            />
            <div className="flex justify-end gap-2">
              <CordelButton
                type="button"
                variant="default"
                disabled={submitting}
                onClick={() => setShowRejectBox(false)}
                className="text-[10px] py-1.5 px-3 font-bold uppercase"
              >
                {t('common.cancel')}
              </CordelButton>
              <CordelButton
                type="button"
                variant="rouge"
                disabled={submitting || !rejectComment.trim()}
                onClick={handleRequestChanges}
                className="text-[10px] py-1.5 px-3 font-black uppercase"
              >
                {submitting ? t('signaturesVault.processing') : t('signaturesVault.btnConfirmReject')}
              </CordelButton>
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-dashed border-encre-noire/20 flex flex-wrap items-center justify-end gap-2">
          {!showRejectBox && (
            <CordelButton
              type="button"
              variant="rouge"
              useExtremeBorder={true}
              disabled={submitting}
              onClick={() => setShowRejectBox(true)}
              className="text-xs py-2 px-3.5 font-black uppercase tracking-wider"
            >
              ❌ {t('signaturesVault.btnRequestChanges')}
            </CordelButton>
          )}
          <CordelButton
            type="button"
            variant="vert"
            useExtremeBorder={true}
            disabled={submitting}
            onClick={handleApprove}
            className="text-xs py-2 px-4 font-black uppercase tracking-wider"
          >
            {submitting ? `⏳ ${t('signaturesVault.signingInProgress')}` : `✅ ${t('signaturesVault.btnApproveAndSign')}`}
          </CordelButton>
        </div>
      </CordelCard>
    </div>,
    document.body
  );
}
