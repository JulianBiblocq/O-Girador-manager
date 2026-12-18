import React, { useState, useEffect } from 'react';
import { auth } from '../../firebase';
import CordelButton from '../CordelButton';
import useConfirm from '../../hooks/useConfirm';
import {
  SIGNER_ROLES,
  getDefaultSignerRoleForDocType,
  getOfficialSignatureMeta,
  formatSignerRoleLabel
} from '../../utils/officialSigners';
import { inviteRoleHoldersToConfigureSignature } from '../../services/signatureVaultService';
import { downloadSignedPdfFromPath } from '../../services/signedPdfStorageService';
import { useTranslation } from '../LanguageContext';

/**
 * Barre d'actions de signature officielle intégrée dans les modales PDF (Devis, Facture, Contrat).
 * Gère automatiquement :
 * - Cas 1 (rédacteur tiers) : demande de signature + notification (ou invitation si poste non configuré)
 * - Cas 2 (titulaire connecté) : apposition directe avec confirmation explicite Cordel
 * - Export PDF sans signature toujours disponible + accès direct au PDF signé s'il existe déjà.
 */
export default function DocumentSignatureActionsBar({
  groupId,
  docType = 'facture',
  associationSettings = {},
  existingSignedPdfPath = '',
  existingSignedFilename = 'document_signe.pdf',
  existingSignatureStatus = '',
  disabled = false,
  onRequestSignature,
  onSelfSign,
  onExportUnsigned,
  onUseExistingSignedPdf,
  onNotify
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const [selectedRole, setSelectedRole] = useState(() => getDefaultSignerRoleForDocType(docType, associationSettings));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSelectedRole(getDefaultSignerRoleForDocType(docType, associationSettings));
  }, [docType, associationSettings?.officialSignaturesMeta]);

  const currentUser = auth?.currentUser || null;
  const currentUid = currentUser?.uid || '';
  const meta = getOfficialSignatureMeta(associationSettings, selectedRole);
  const roleLabel = formatSignerRoleLabel(selectedRole, t);
  const isCurrentHolder = Boolean(meta.isConfigured && currentUid && meta.holderUid === currentUid);

  const handleInvite = async () => {
    setBusy(true);
    try {
      const { notifiedCount } = await inviteRoleHoldersToConfigureSignature({
        groupId,
        roleKey: selectedRole,
        associationData: associationSettings,
        senderName: currentUser?.displayName || '',
        t
      });
      if (onNotify) {
        onNotify(
          notifiedCount > 0
            ? t('signaturesVault.inviteSentSuccess', { count: notifiedCount, role: roleLabel })
            : t('signaturesVault.inviteNoHolderFound', { role: roleLabel }),
          notifiedCount > 0 ? 'success' : 'error'
        );
      }
    } catch (err) {
      if (onNotify) onNotify(err?.message || t('signaturesVault.inviteError'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSelfSign = async () => {
    const ok = await confirm({
      title: t('signaturesVault.selfSignConfirmTitle'),
      message: t('signaturesVault.selfSignConfirmMessage', { role: roleLabel }),
      confirmLabel: t('signaturesVault.btnSelfSignShort'),
      cancelLabel: t('common.cancel'),
      variant: 'default'
    });
    if (!ok || !onSelfSign) return;
    setBusy(true);
    try {
      await onSelfSign({
        targetRole: selectedRole,
        holderUid: currentUid,
        holderName: meta.holderName || currentUser?.displayName || ''
      });
    } finally {
      setBusy(false);
    }
  };

  const handleThirdPartyRequest = async () => {
    if (!onRequestSignature || !meta.holderUid) return;
    setBusy(true);
    try {
      await onRequestSignature({
        targetRole: selectedRole,
        targetHolderUid: meta.holderUid,
        targetHolderName: meta.holderName || roleLabel
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadSigned = async () => {
    if (!existingSignedPdfPath) return;
    setBusy(true);
    try {
      await downloadSignedPdfFromPath(existingSignedPdfPath, existingSignedFilename);
    } catch (err) {
      if (onNotify) onNotify(err?.message || t('signaturesVault.downloadSignedError'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const isDisabled = disabled || busy;

  return (
    <div className="p-3 rounded border-2 border-dashed border-encre-noire/25 bg-cordel-bg/60 flex flex-col gap-2.5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood">
          🔐 {t('signaturesVault.modalBarTitle')}
        </span>
        <div className="flex items-center gap-1">
          {SIGNER_ROLES.map((roleKey) => (
            <button
              key={roleKey}
              type="button"
              disabled={isDisabled}
              onClick={() => setSelectedRole(roleKey)}
              className={`px-2 py-0.5 text-[10px] font-black uppercase rounded border cursor-pointer transition-colors ${
                selectedRole === roleKey
                  ? 'bg-cordel-wood text-white border-encre-noire'
                  : 'bg-white text-encre-noire/75 border-encre-noire/25 hover:bg-cordel-bg-light'
              }`}
            >
              {formatSignerRoleLabel(roleKey, t)}
            </button>
          ))}
        </div>
      </div>

      {existingSignatureStatus === 'attente_signature' && (
        <p className="text-[11px] font-bold text-[var(--color-cordel-ocre)]">
          ⏳ {t('signaturesVault.statusPendingBanner')}
        </p>
      )}

      {existingSignedPdfPath && existingSignatureStatus === 'signed' && (
        <div className="p-2 rounded border border-[var(--color-cordel-vert)]/40 bg-[var(--color-cordel-vert)]/10 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-black text-[var(--color-cordel-vert)]">
            ✅ {t('signaturesVault.signedReadyBadge')}
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={isDisabled}
              onClick={handleDownloadSigned}
              className="px-2 py-1 text-[10px] font-black uppercase rounded border border-[var(--color-cordel-vert)] bg-white text-[var(--color-cordel-vert)] cursor-pointer"
            >
              📥 {t('signaturesVault.btnDownloadSigned')}
            </button>
            {onUseExistingSignedPdf && (
              <button
                type="button"
                disabled={isDisabled}
                onClick={() => onUseExistingSignedPdf(existingSignedPdfPath)}
                className="px-2 py-1 text-[10px] font-black uppercase rounded bg-[var(--color-cordel-vert)] text-white cursor-pointer"
              >
                ✉️ {t('signaturesVault.btnSendSignedEmail')}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {isCurrentHolder ? (
          <CordelButton
            type="button"
            variant="vert"
            useExtremeBorder={true}
            disabled={isDisabled}
            onClick={handleConfirmSelfSign}
            className="text-[11px] py-1.5 px-3 font-black uppercase tracking-wider"
          >
            ✍️ {t('signaturesVault.btnSelfSign')}
          </CordelButton>
        ) : meta.isConfigured ? (
          <CordelButton
            type="button"
            variant="ocre"
            useExtremeBorder={true}
            disabled={isDisabled}
            onClick={handleThirdPartyRequest}
            className="text-[11px] py-1.5 px-3 font-black uppercase tracking-wider"
          >
            🔔 {t('signaturesVault.btnRequestSignature', { role: roleLabel })}
          </CordelButton>
        ) : (
          <CordelButton
            type="button"
            variant="ocre"
            useExtremeBorder={true}
            disabled={isDisabled}
            onClick={handleInvite}
            className="text-[11px] py-1.5 px-3 font-black uppercase tracking-wider"
          >
            🔔 {t('signaturesVault.btnInviteMissingSigner', { role: roleLabel })}
          </CordelButton>
        )}

        <button
          type="button"
          disabled={isDisabled}
          onClick={onExportUnsigned}
          className="px-2.5 py-1.5 text-[10px] font-extrabold rounded border border-encre-noire/30 bg-white hover:bg-stone-50 text-encre-noire cursor-pointer"
        >
          📄 {t('signaturesVault.btnExportUnsigned')}
        </button>
      </div>
    </div>
  );
}
