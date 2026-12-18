import React, { useState, useRef } from 'react';
import CordelButton from '../CordelButton';
import useConfirm from '../../hooks/useConfirm';
import { uploadPersonalSignature, revokePersonalSignature } from '../../services/signatureVaultService';
import { formatSignerRoleLabel } from '../../utils/officialSigners';
import { useTranslation } from '../LanguageContext';

/** Formate un horodatage Firestore ou Date en date locale lisible. */
function formatSignatureDate(ts, locale = 'fr') {
  if (!ts) return '';
  const dateObj = ts?.toDate ? ts.toDate() : (ts?.seconds ? new Date(ts.seconds * 1000) : new Date(ts));
  if (Number.isNaN(dateObj.getTime())) return '';
  const bcp47 = String(locale || 'fr').startsWith('pt') ? 'pt-BR' : 'fr-FR';
  return dateObj.toLocaleDateString(bcp47, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/**
 * Emplacement « à l'aveugle » d'un poste signataire (`president` ou `tresorier`)
 * pour le titulaire connecté : zéro balise `<img>`, dépôt direct, remplacement ou révocation.
 */
export default function SignatureRoleVaultSlot({
  groupId,
  roleKey,
  meta = {},
  user,
  profileData,
  isOutgoingHolder = false,
  onFeedback
}) {
  const { t, locale } = useTranslation();
  const { confirm } = useConfirm();
  const fileInputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const currentUid = user?.uid || profileData?.uid || profileData?.id || '';
  const roleLabel = formatSignerRoleLabel(roleKey, t);
  const isConfiguredByMe = Boolean(meta?.isConfigured && meta?.holderUid === currentUid);
  const isConfiguredByOther = Boolean(meta?.isConfigured && meta?.holderUid && meta?.holderUid !== currentUid);
  const formattedDate = formatSignatureDate(meta?.updatedAt, locale);

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !groupId) return;
    setBusy(true);
    try {
      await uploadPersonalSignature({
        groupId,
        roleKey,
        file,
        user,
        profileData,
        holderTitle: roleLabel
      });
      if (onFeedback) onFeedback(t('signaturesVault.uploadSuccess', { role: roleLabel }), 'success');
    } catch (err) {
      console.error('SignatureRoleVaultSlot - Erreur téléversement :', err);
      if (onFeedback) onFeedback(err?.message || t('signaturesVault.uploadError'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    const confirmed = await confirm({
      title: t('signaturesVault.revokeConfirmTitle'),
      message: t('signaturesVault.revokeConfirmMessage', { role: roleLabel }),
      confirmLabel: t('signaturesVault.btnRevoke'),
      cancelLabel: t('common.cancel'),
      variant: 'danger'
    });
    if (!confirmed) return;

    setBusy(true);
    try {
      await revokePersonalSignature({ groupId, roleKey, holderUid: currentUid });
      if (onFeedback) onFeedback(t('signaturesVault.revokeSuccess', { role: roleLabel }), 'success');
    } catch (err) {
      console.error('SignatureRoleVaultSlot - Erreur révocation :', err);
      if (onFeedback) onFeedback(err?.message || t('signaturesVault.revokeError'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-3 rounded border border-encre-noire/20 bg-cordel-bg-light/70 flex flex-col gap-2 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood">
          ✍️ {roleLabel}
        </span>
        {isConfiguredByMe ? (
          <span className="text-[10px] font-black px-2 py-0.5 rounded bg-[var(--color-cordel-vert)]/15 text-[var(--color-cordel-vert)] border border-[var(--color-cordel-vert)]/40">
            🔒 {t('signaturesVault.statusLocked')}
          </span>
        ) : isConfiguredByOther ? (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)]/40">
            🔒 {t('signaturesVault.statusHeldByOther', { name: meta?.holderName || '' })}
          </span>
        ) : (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-stone-200 text-stone-700 border border-stone-300">
            ⚪ {t('signaturesVault.statusEmpty')}
          </span>
        )}
      </div>

      {isConfiguredByMe && (
        <p className="text-[11px] font-semibold text-encre-noire/80">
          {t('signaturesVault.holderMetaLine', {
            name: meta?.holderName || `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim(),
            date: formattedDate || '—'
          })}
        </p>
      )}

      {isOutgoingHolder && isConfiguredByMe && (
        <p className="text-[10px] font-bold text-[var(--color-cordel-ocre)]">
          {t('signaturesVault.outgoingHolderNotice')}
        </p>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileChange}
        disabled={busy}
        className="hidden"
      />

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {!isOutgoingHolder && (
          <CordelButton
            type="button"
            variant={isConfiguredByMe ? 'default' : 'vert'}
            useExtremeBorder={true}
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="text-[10px] py-1.5 px-3 font-black uppercase tracking-wider"
          >
            {busy
              ? t('signaturesVault.processing')
              : isConfiguredByMe
                ? `🔄 ${t('signaturesVault.btnReplace')}`
                : `📤 ${t('signaturesVault.btnUpload')}`}
          </CordelButton>
        )}

        {isConfiguredByMe && (
          <CordelButton
            type="button"
            variant="rouge"
            useExtremeBorder={true}
            disabled={busy}
            onClick={handleRevoke}
            className="text-[10px] py-1.5 px-3 font-black uppercase tracking-wider"
          >
            🗑️ {t('signaturesVault.btnRevoke')}
          </CordelButton>
        )}
      </div>
    </div>
  );
}
