/**
 * Modale de secours d'accès membre pour l'Administration, le Mestre et le Secrétariat.
 * Inspecte l'état Firebase Auth réel, permet l'envoi via Brevo ou la copie
 * d'un lien direct (WhatsApp / SMS), et l'activation d'un compte manuel.
 */

import React, { useState, useEffect } from 'react';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { callAdminMemberAccessRescue } from '../../services/memberAccessService';
import { resolveAuthStatusDescriptor } from '../../utils/memberAccessStatusHelper';

export default function MemberAccessRescueModal({ member, onClose }) {
  const { t, locale } = useTranslation();
  const [inspectLoading, setInspectLoading] = useState(true);
  const [inspectInfo, setInspectInfo] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [generatedLink, setGeneratedLink] = useState('');
  const [generatedLinkType, setGeneratedLinkType] = useState('');
  const [copied, setCopied] = useState(false);

  const memberName = `${member?.prenom || ''} ${member?.nom || ''}`.trim() || member?.email || '';

  useEffect(() => {
    if (!member?.id) return undefined;
    let active = true;
    setInspectLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    setGeneratedLink('');
    setGeneratedLinkType('');
    setCopied(false);

    callAdminMemberAccessRescue({
      targetDocId: member.id,
      action: 'inspect',
      locale: locale || 'fr'
    })
      .then((res) => {
        if (active) setInspectInfo(res);
      })
      .catch((err) => {
        if (active) setErrorMsg(err?.message || t('accessRescue.inspectError') || "Impossible d'inspecter ce compte.");
      })
      .finally(() => {
        if (active) setInspectLoading(false);
      });

    return () => { active = false; };
  }, [member?.id, locale, t]);

  if (!member) return null;

  const statusMeta = resolveAuthStatusDescriptor(inspectInfo, t);
  const formattedLastSignIn = inspectInfo?.lastSignInTime
    ? new Date(inspectInfo.lastSignInTime).toLocaleString(locale === 'pt' ? 'pt-BR' : 'fr-FR')
    : null;

  const handleSendBrevo = async () => {
    setActionLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await callAdminMemberAccessRescue({
        targetDocId: member.id,
        action: 'send_brevo',
        locale: locale || 'fr'
      });
      const baseMsg = res.mode === 'activation_invite'
        ? (t('accessRescue.brevoActivationSent') || "E-mail d'activation envoyé via Brevo à")
        : (t('accessRescue.brevoResetSent') || 'E-mail de réinitialisation envoyé via Brevo à');
      setSuccessMsg(`${baseMsg} ${res.email || member.email}.`);
    } catch (err) {
      setErrorMsg(err?.message || t('accessRescue.actionError') || "Erreur lors de l'envoi via Brevo.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateCopyLink = async (createAuthAccount = false) => {
    setActionLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    setCopied(false);
    try {
      const res = await callAdminMemberAccessRescue({
        targetDocId: member.id,
        action: 'generate_copy_link',
        locale: locale || 'fr',
        createAuthAccount
      });
      if (res.link) {
        setGeneratedLink(res.link);
        setGeneratedLinkType(res.linkType || '');
        if (createAuthAccount && res.linkType === 'reset_created') {
          setInspectInfo((prev) => ({ ...(prev || {}), hasAuthAccount: true, providers: res.providers || ['password'] }));
        }
        try {
          await navigator.clipboard.writeText(res.link);
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }
    } catch (err) {
      setErrorMsg(err?.message || t('accessRescue.actionError') || 'Impossible de générer le lien.');
    } finally {
      setActionLoading(false);
    }
  };

  const isResetLink = generatedLinkType === 'reset' || generatedLinkType === 'reset_created';

  return (
    <div
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && !actionLoading && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-lg bg-cordel-bg-light border-4 border-encre-noire shadow-[6px_6px_0px_0px_#181716] overflow-hidden text-left text-encre-noire">
        <div className="bg-cordel-bg border-b-2 border-dashed border-cordel-master-dark/30 px-5 py-3.5 flex items-center justify-between">
          <div className="min-w-0 pr-2">
            <h3 className="font-extrabold text-sm uppercase tracking-wider text-cordel-wood">
              🔑 {t('accessRescue.modalTitle') || 'Accès & Mot de passe'}
            </h3>
            <p className="text-[11px] font-bold opacity-80 truncate">{memberName} • {member.email}</p>
          </div>
          <button type="button" onClick={onClose} disabled={actionLoading} className="font-black text-lg px-1 cursor-pointer">
            ✕
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {inspectLoading ? (
            <div className="py-6 text-center font-black uppercase tracking-widest opacity-60 animate-pulse">
              ⏳ {t('accessRescue.inspecting') || 'Vérification du compte Firebase Auth...'}
            </div>
          ) : statusMeta && (
            <div className={`p-3 rounded border-2 space-y-1 ${statusMeta.badgeClass}`}>
              <p className="font-black uppercase tracking-wide flex items-center gap-1.5">
                <span>{statusMeta.icon}</span>
                <span>{statusMeta.label}</span>
              </p>
              <p className="text-[11px] font-semibold leading-relaxed opacity-90">{statusMeta.detail}</p>
              {formattedLastSignIn && (
                <p className="text-[10px] font-bold pt-0.5">
                  {t('accessRescue.lastSignIn') || 'Dernière connexion'} : {formattedLastSignIn}
                </p>
              )}
              {inspectInfo?.hasPendingPayment && (
                <p className="text-[10px] font-black text-[var(--color-cordel-vert,#2d6a4f)] pt-0.5">
                  💳 {t('accessRescue.pendingHelloAssoBadge') || 'Paiement HelloAsso détecté en attente de réconciliation'}
                </p>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="p-2.5 rounded border-2 border-[var(--color-cordel-rouge,#8b2a1a)] bg-[var(--cordel-paper,#fef2f2)] font-bold text-[var(--color-cordel-rouge,#8b2a1a)]">
              ⚠️ {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="p-2.5 rounded border-2 border-[var(--color-cordel-vert,#2d6a4f)] bg-emerald-50 font-bold text-[var(--color-cordel-vert,#2d6a4f)]">
              ✓ {successMsg}
            </div>
          )}

          {!inspectLoading && !inspectInfo?.disabled && (
            <div className="flex flex-col gap-2">
              <CordelButton type="button" variant="vert" useExtremeBorder={true} disabled={actionLoading} onClick={handleSendBrevo} className="w-full py-2.5 text-xs font-black uppercase tracking-wider">
                📧 {t('accessRescue.sendBrevoBtn') || "Envoyer l'e-mail via Brevo"}
              </CordelButton>
              <CordelButton type="button" variant="ocre" useExtremeBorder={true} disabled={actionLoading} onClick={() => handleGenerateCopyLink(false)} className="w-full py-2.5 text-xs font-black uppercase tracking-wider">
                📋 {t('accessRescue.copyLinkBtn') || 'Copier le lien direct (WhatsApp / SMS)'}
              </CordelButton>
              {inspectInfo && !inspectInfo.hasAuthAccount && (
                <CordelButton type="button" variant="default" useExtremeBorder={true} disabled={actionLoading} onClick={() => handleGenerateCopyLink(true)} className="w-full py-2.5 text-xs font-black uppercase tracking-wider">
                  ⚡ {t('accessRescue.activateAndCopyBtn') || 'Activer son accès Auth & copier le lien de mot de passe'}
                </CordelButton>
              )}
            </div>
          )}

          {generatedLink && (
            <div className="p-3 rounded border-2 border-encre-noire bg-[var(--cordel-paper,#fef3c7)] space-y-2">
              <p className="font-black text-[11px] text-[var(--color-cordel-vert,#2d6a4f)]">
                {copied ? `✅ ${t('accessRescue.linkCopied') || 'Lien copié dans le presse-papiers !'}` : `🔗 ${t('accessRescue.linkReady') || 'Lien prêt à être copié :'}`}
              </p>
              <input type="text" readOnly value={generatedLink} onFocus={(e) => e.target.select()} className="theme-input w-full text-[10px] font-mono py-1.5 px-2 bg-white" />
              {isResetLink && (
                <p className="text-[10.5px] font-bold text-[var(--color-cordel-rouge,#8b2a1a)] leading-snug">
                  ⚠️ {t('accessRescue.singleUseWarning') || "Lien à usage unique (valable 1 h) : ne l'ouvrez pas vous-même pour le tester, collez-le directement dans votre message WhatsApp / SMS au membre."}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-dashed border-cordel-master-dark/30 flex justify-end bg-cordel-bg">
          <CordelButton type="button" variant="default" onClick={onClose} disabled={actionLoading} className="py-1.5 px-4 text-xs font-bold uppercase">
            {t('common.close') || 'Fermer'}
          </CordelButton>
        </div>
      </div>
    </div>
  );
}
