import React, { useState } from 'react';
import CordelCard from '../../CordelCard';
import CordelButton from '../../CordelButton';
import SignatureRoleVaultSlot from '../../profile/SignatureRoleVaultSlot';
import useConfirm from '../../../hooks/useConfirm';
import {
  SIGNER_ROLES,
  getOfficialSignatureMeta,
  getUserOfficialSignerRoles,
  canResetBureauSignature,
  formatSignerRoleLabel
} from '../../../utils/officialSigners';
import {
  inviteRoleHoldersToConfigureSignature,
  resetRoleSignatureForBureauChange
} from '../../../services/signatureVaultService';
import { useTranslation } from '../../LanguageContext';

/** Formate un horodatage Firestore ou Date pour l'affichage de statut. */
function formatMetaDate(ts, locale = 'fr') {
  if (!ts) return '—';
  const dateObj = ts?.toDate ? ts.toDate() : (ts?.seconds ? new Date(ts.seconds * 1000) : new Date(ts));
  if (Number.isNaN(dateObj.getTime())) return '—';
  const bcp47 = String(locale || 'fr').startsWith('pt') ? 'pt-BR' : 'fr-FR';
  return dateObj.toLocaleDateString(bcp47, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/**
 * Accordéon compact des signatures officielles dans `Configuration > Identité & Légal`.
 * Replié par défaut, zéro aperçu `<img>` :
 * - Titulaire du poste : contrôles à l'aveugle (dépôt / remplacement / révocation).
 * - Autre Admin / Mestre / Secrétaire : statut en lecture seule + invitation + réinitialisation (changement de bureau).
 */
export default function OfficialSignaturesAccordion({
  formData = {},
  associationData = null,
  groupId = '',
  user = null,
  profileData = null,
  role = '',
  isSystemAdmin = false
}) {
  const { t, locale } = useTranslation();
  const { confirm } = useConfirm();
  const [isOpen, setIsOpen] = useState(false);
  const [busyRole, setBusyRole] = useState('');
  const [feedback, setFeedback] = useState(null);

  const effectiveAssoc = associationData || formData;
  const currentUid = user?.uid || profileData?.uid || profileData?.id || '';
  const userRoles = getUserOfficialSignerRoles(profileData, effectiveAssoc);
  const canReset = canResetBureauSignature(profileData, role, isSystemAdmin);

  const presMeta = getOfficialSignatureMeta(effectiveAssoc, 'president');
  const tresMeta = getOfficialSignatureMeta(effectiveAssoc, 'tresorier');

  const showNotice = (text, type = 'success') => {
    setFeedback({ text, type });
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleInvite = async (roleKey) => {
    if (!groupId) return;
    setBusyRole(roleKey);
    try {
      const senderName = `${profileData?.prenom || ''} ${profileData?.nom || ''}`.trim();
      const { notifiedCount } = await inviteRoleHoldersToConfigureSignature({
        groupId,
        roleKey,
        associationData: effectiveAssoc,
        senderName,
        t
      });
      const roleLabel = formatSignerRoleLabel(roleKey, t);
      if (notifiedCount > 0) {
        showNotice(t('signaturesVault.inviteSentSuccess', { count: notifiedCount, role: roleLabel }), 'success');
      } else {
        showNotice(t('signaturesVault.inviteNoHolderFound', { role: roleLabel }), 'error');
      }
    } catch (err) {
      showNotice(err?.message || t('signaturesVault.inviteError'), 'error');
    } finally {
      setBusyRole('');
    }
  };

  const handleReset = async (roleKey, currentHolderUid) => {
    const roleLabel = formatSignerRoleLabel(roleKey, t);
    const confirmed = await confirm({
      title: t('signaturesVault.resetConfirmTitle'),
      message: t('signaturesVault.resetConfirmMessage', { role: roleLabel }),
      confirmLabel: t('signaturesVault.btnResetBureau'),
      cancelLabel: t('common.cancel'),
      variant: 'danger'
    });
    if (!confirmed) return;

    setBusyRole(roleKey);
    try {
      await resetRoleSignatureForBureauChange({ groupId, roleKey, currentHolderUid });
      showNotice(t('signaturesVault.resetSuccess', { role: roleLabel }), 'success');
    } catch (err) {
      showNotice(err?.message || t('signaturesVault.resetError'), 'error');
    } finally {
      setBusyRole('');
    }
  };

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="p-0 overflow-hidden mb-4">
      <div
        onClick={() => setIsOpen((prev) => !prev)}
        className="py-3 px-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 w-full cursor-pointer bg-cordel-bg-light/60 hover:bg-cordel-bg-light transition-colors select-none"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2.5 text-left flex-1 min-w-0 break-words">
          <div className="flex items-center gap-1.5">
            <span className="text-sm">✍️</span>
            <span className="text-xs font-black uppercase tracking-wider text-cordel-wood">
              {t('settings.identity.officialSignaturesAccordion.signaturesOfficielles')}
            </span>
          </div>

          <span className="text-[10px] text-cordel-master-dark/75 font-semibold hidden sm:inline">•</span>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { key: 'president', meta: presMeta },
              { key: 'tresorier', meta: tresMeta }
            ].map(({ key, meta }) => (
              <span
                key={key}
                className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
                  meta.isConfigured
                    ? 'bg-[var(--color-cordel-vert)]/15 text-[var(--color-cordel-vert)] border-[var(--color-cordel-vert)]/40'
                    : 'bg-stone-200 text-stone-700 border-stone-300'
                }`}
              >
                {formatSignerRoleLabel(key, t)} {meta.isConfigured ? t('signaturesVault.badgeConfigured') : t('signaturesVault.badgeEmpty')}
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded border border-encre-noire/30 bg-white hover:bg-stone-50 text-encre-noire transition-all cursor-pointer shadow-2xs shrink-0"
        >
          {isOpen ? t('settings.identity.officialSignaturesAccordion.fermer') : t('signaturesVault.btnManageVault')}
        </button>
      </div>

      {isOpen && (
        <div className="p-4 border-t border-dashed border-cordel-master-dark/20 flex flex-col gap-3 text-left animate-fade-in bg-white/40">
          <p className="text-[11px] text-cordel-master-dark/80 font-semibold leading-relaxed">
            🔒 {t('signaturesVault.configBlindInfo')}
          </p>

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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SIGNER_ROLES.map((roleKey) => {
              const meta = roleKey === 'president' ? presMeta : tresMeta;
              const isHolder = userRoles.includes(roleKey) || (meta.isConfigured && meta.holderUid === currentUid);
              if (isHolder) {
                return (
                  <SignatureRoleVaultSlot
                    key={roleKey}
                    groupId={groupId}
                    roleKey={roleKey}
                    meta={meta}
                    user={user}
                    profileData={profileData}
                    isOutgoingHolder={!userRoles.includes(roleKey) && meta.holderUid === currentUid}
                    onFeedback={showNotice}
                  />
                );
              }

              return (
                <div key={roleKey} className="p-3 rounded border border-encre-noire/20 bg-cordel-bg-light/70 flex flex-col gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood">
                    ✍️ {formatSignerRoleLabel(roleKey, t)}
                  </span>
                  <p className="text-[11px] font-bold text-encre-noire/85">
                    {meta.isConfigured
                      ? `🔒 ${t('signaturesVault.configStatusConfiguredBy', { name: meta.holderName || '—', date: formatMetaDate(meta.updatedAt, locale) })}`
                      : `⚪ ${t('signaturesVault.statusEmpty')}`}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <CordelButton
                      type="button"
                      variant="ocre"
                      useExtremeBorder={true}
                      disabled={busyRole === roleKey}
                      onClick={() => handleInvite(roleKey)}
                      className="text-[10px] py-1.5 px-2.5 font-black uppercase"
                    >
                      🔔 {t('signaturesVault.btnInviteHolder')}
                    </CordelButton>
                    {meta.isConfigured && canReset && (
                      <CordelButton
                        type="button"
                        variant="rouge"
                        useExtremeBorder={true}
                        disabled={busyRole === roleKey}
                        onClick={() => handleReset(roleKey, meta.holderUid)}
                        className="text-[10px] py-1.5 px-2.5 font-black uppercase"
                      >
                        🧹 {t('signaturesVault.btnResetBureau')}
                      </CordelButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </CordelCard>
  );
}
