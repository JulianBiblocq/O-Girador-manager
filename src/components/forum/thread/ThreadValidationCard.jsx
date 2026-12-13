import React, { useState } from 'react';
import { doc, updateDoc, collection, addDoc } from 'firebase/firestore';
import { db } from '../../../firebase';
import CordelCard from '../../CordelCard';
import CordelButton from '../../CordelButton';
import { XiloMegaphone } from '../../XiloIcons';
import useConfirm from '../../../hooks/useConfirm';
import ThreadMediaGallery from './ThreadMediaGallery';
import ThreadRetoucheModal from './ThreadRetoucheModal';
import { canonicalizeGroupId } from '../../../utils/tenantUtils';
import { useTranslation } from '../../LanguageContext';
import { useAgendaToast } from '../../../hooks/useAgendaToast';
import AgendaToastBanner from '../../agenda/AgendaToastBanner';

/** Envoie une notification in-app et push FCM au rédacteur (tolérant aux pannes). */
async function dispatchValidationNotifs(notifPayload, contextLabel) {
  try {
    await addDoc(collection(db, 'notifications'), notifPayload);
  } catch (err) {
    console.warn(`ThreadValidationCard - Notification interne (${contextLabel}) :`, err);
  }
  try {
    await addDoc(collection(db, 'notifications_queue'), notifPayload);
  } catch (err) {
    console.warn(`ThreadValidationCard - Notification push (${contextLabel}) :`, err);
  }
}

/**
 * Carte interactive de revue et de validation collaborative pour les publications
 * préparées dans le Studio Social et soumises dans le Forum (Porte-Voix).
 */
export default function ThreadValidationCard({
  thread,
  userId,
  profileData,
  isModeratorOrAdmin = false,
  allUsers: _allUsers = [],
  onNotify = null
}) {
  const { t, locale } = useTranslation();
  const bcp47 = locale === 'pt' ? 'pt-BR' : 'fr-FR';
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const [submittingAction, setSubmittingAction] = useState(false);
  const [isRetoucheModalOpen, setIsRetoucheModalOpen] = useState(false);
  const [retoucheNote, setRetoucheNote] = useState('');
  const [copySuccess, setCopySuccess] = useState(false);

  const notify = (msg, tone = 'error') => {
    if (typeof onNotify === 'function') onNotify(msg, tone);
    else showToast(msg, tone);
  };

  const validationData = thread?.validationData;
  if (!validationData) return null;

  const statut = validationData.statut || 'en_attente';
  const eventId = validationData.eventId;
  const redacteurId = validationData.redacteurId;
  const redacteurNom = validationData.redacteurNom || t('commsUi.roleMember');
  const visuelUrl = validationData.visuelUrl;
  const mediaUrls = Array.isArray(validationData.mediaUrls) && validationData.mediaUrls.length > 0
    ? validationData.mediaUrls
    : (visuelUrl ? [visuelUrl] : []);
  const publicationTexte = validationData.texte || '';

  // Vérification des privilèges de revue (Admin, Mestre, Bureau, CA ou Modérateur)
  const userRoles = [
    profileData?.role,
    ...(profileData?.tags || []),
    ...(profileData?.rolesAssocies || [])
  ].filter(Boolean).map((r) => String(r).toLowerCase());

  const canReview = isModeratorOrAdmin || userRoles.some((r) =>
    ['mestre', 'super-admin', 'admin', 'bureau', 'ca', 'direction', 'président', 'présidente', 'modérateur', 'moderateur', 'porte-voix'].includes(r)
  );

  const getUserDisplayName = () => {
    if (profileData?.prenom || profileData?.nom) {
      return `${profileData.prenom || ''} ${profileData.nom || ''}`.trim();
    }
    return t('commsUi.responsibleFallback');
  };

  const handleCopyText = async () => {
    if (!publicationTexte) return;
    try {
      await navigator.clipboard.writeText(publicationTexte);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2500);
    } catch (err) {
      console.error('ThreadValidationCard - Erreur copie texte :', err);
    }
  };

  /** Approbation finale de la publication : met à jour le sujet forum, l'événement Firestore et notifie le rédacteur. */
  const handleApprove = async () => {
    if (!canReview || submittingAction) return;

    const ok = await confirm({
      title: t('commsUi.validationApproveTitle'),
      message: t('commsUi.validationApproveConfirm'),
      confirmText: t('commsUi.validationApproveBtn'),
      cancelText: t('common.cancel'),
      variant: 'success'
    });
    if (!ok) return;

    setSubmittingAction(true);
    const nowIso = new Date().toISOString();
    const validatorName = getUserDisplayName();

    try {
      const threadRef = doc(db, 'forum', thread.id);
      const approvalReply = {
        auteurId: userId || 'system',
        auteurNom: validatorName,
        message: `<p>${t('commsUi.validationApprovedReply', { validator: validatorName })}</p>`,
        dateCreation: nowIso
      };

      await updateDoc(threadRef, {
        'validationData.statut': 'approuve',
        'validationData.validateurId': userId || 'system',
        'validationData.validateurNom': validatorName,
        'validationData.dateValidation': nowIso,
        reponses: [...(thread.reponses || []), approvalReply],
        derniereModification: nowIso
      });

      if (eventId) {
        await updateDoc(doc(db, 'events', eventId), {
          statutPublication: 'approuve',
          publicationDateApprobation: nowIso,
          publicationApprouvePar: validatorName
        });
      }

      if (redacteurId && redacteurId !== userId) {
        const effectiveGroupId = canonicalizeGroupId(thread?.groupId || profileData?.groupId);
        await dispatchValidationNotifs({
          groupId: effectiveGroupId,
          userId: redacteurId,
          recipientUserIds: [redacteurId],
          title: t('commsUi.validationApprovedNotifTitle'),
          body: t('commsUi.validationApprovedNotifBody', { title: thread.titre, validator: validatorName }),
          type: 'studio_validation',
          link: `/app/forum?threadId=${thread.id}`,
          threadId: thread.id,
          read: false,
          createdAt: nowIso
        }, 'validation');
      }
      notify(t('commsUi.validationApprovedToast'), 'success');
    } catch (err) {
      console.error('ThreadValidationCard - Erreur lors de la validation :', err);
      notify(t('commsUi.validationErrApprove', { error: err.message || err }), 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  /** Envoi d'une demande de retouche : met à jour le sujet forum, bascule l'événement en brouillon et notifie le rédacteur. */
  const handleConfirmRetouche = async (e) => {
    e.preventDefault();
    if (!retoucheNote.trim() || submittingAction) return;

    setSubmittingAction(true);
    const nowIso = new Date().toISOString();
    const validatorName = getUserDisplayName();
    const cleanNote = retoucheNote.trim();

    try {
      const threadRef = doc(db, 'forum', thread.id);
      const retoucheReply = {
        auteurId: userId || 'system',
        auteurNom: validatorName,
        message: `<p>${t('commsUi.validationRetoucheReply', { validator: validatorName })}</p><blockquote style="border-left: 3px solid #8b2a1a; padding-left: 8px; margin: 4px 0; color: #8b2a1a; font-style: italic;">${cleanNote}</blockquote>`,
        dateCreation: nowIso
      };

      await updateDoc(threadRef, {
        'validationData.statut': 'retouche_demandee',
        'validationData.demandeurRetoucheId': userId || 'system',
        'validationData.demandeurRetoucheNom': validatorName,
        'validationData.dateRetouche': nowIso,
        'validationData.retoucheMessage': cleanNote,
        reponses: [...(thread.reponses || []), retoucheReply],
        derniereModification: nowIso
      });

      if (eventId) {
        await updateDoc(doc(db, 'events', eventId), {
          statutPublication: 'brouillon',
          publicationDerniereRetouche: cleanNote
        });
      }

      if (redacteurId && redacteurId !== userId) {
        const effectiveGroupId = canonicalizeGroupId(thread?.groupId || profileData?.groupId);
        await dispatchValidationNotifs({
          groupId: effectiveGroupId,
          userId: redacteurId,
          recipientUserIds: [redacteurId],
          title: t('commsUi.validationRetoucheNotifTitle'),
          body: t('commsUi.validationRetoucheNotifBody', { validator: validatorName, note: cleanNote.slice(0, 100) }),
          type: 'studio_retouche',
          link: `/app/forum?threadId=${thread.id}`,
          threadId: thread.id,
          read: false,
          createdAt: nowIso
        }, 'retouche');
      }

      setIsRetoucheModalOpen(false);
      setRetoucheNote('');
      notify(t('commsUi.validationRetoucheToast'), 'success');
    } catch (err) {
      console.error('ThreadValidationCard - Erreur lors de la demande de retouche :', err);
      notify(t('commsUi.validationErrRetouche', { error: err.message || err }), 'error');
    } finally {
      setSubmittingAction(false);
    }
  };

  const formattedSubmittedDate = validationData.dateSoumission
    ? new Date(validationData.dateSoumission).toLocaleDateString(bcp47, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '';
  const formattedValidatedDate = validationData.dateValidation
    ? new Date(validationData.dateValidation).toLocaleDateString(bcp47, { day: 'numeric', month: 'short' })
    : '';

  return (
    <CordelCard
      variant={statut === 'approuve' ? 'vert' : statut === 'retouche_demandee' ? 'default' : 'jaune'}
      useExtremeBorder={true}
      className="p-4 sm:p-5 flex flex-col gap-4 text-left relative overflow-hidden"
    >
      <AgendaToastBanner toast={toast} onClose={clearToast} />

      {/* En-tête de la carte d'approbation */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-cordel-master-dark/20 pb-2.5">
        <div className="flex items-center gap-2">
          <XiloMegaphone size={20} className="text-cordel-wood shrink-0" />
          <div>
            <h3 className="font-heading font-black text-xs sm:text-sm uppercase tracking-wider text-encre-noire">
              {t('commsUi.validationCardTitle')}
            </h3>
            <p className="text-[10px] text-cordel-master-dark/80 font-semibold">
              {t('commsUi.validationProposedBy')} <span className="font-bold text-encre-noire">{redacteurNom}</span>
              {formattedSubmittedDate && ` ${t('commsUi.validationOnDate', { date: formattedSubmittedDate })}`}
            </p>
          </div>
        </div>

        {/* Badge d'état sémantique et indicateur multi-photos */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {mediaUrls.length > 1 && (
            <span className="theme-stamp-badge theme-stamp-badge-ocre text-[8px] sm:text-[9px] uppercase tracking-wider flex items-center gap-1 font-black">
              {t('commsUi.validationPhotosCount', { count: mediaUrls.length })}
            </span>
          )}
          {statut === 'approuve' ? (
            <span className="theme-stamp-badge theme-stamp-badge-vert text-[8px] sm:text-[9px] uppercase tracking-wider flex items-center gap-1 font-black">
              {t('commsUi.validationStatusApproved')}
            </span>
          ) : statut === 'retouche_demandee' ? (
            <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] sm:text-[9px] uppercase tracking-wider flex items-center gap-1 font-black">
              {t('commsUi.validationStatusRetouche')}
            </span>
          ) : (
            <span className="theme-stamp-badge theme-stamp-badge-ocre text-[8px] sm:text-[9px] uppercase tracking-wider flex items-center gap-1 font-black animate-pulse">
              {t('commsUi.validationStatusPending')}
            </span>
          )}
        </div>
      </div>

      {/* Contenu visuel et texte de la publication */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {mediaUrls.length > 0 && (
          <div className="md:col-span-5 flex flex-col gap-1.5">
            <span className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
              🖼️ {mediaUrls.length > 1 ? t('commsUi.validationPhotosProposed', { count: mediaUrls.length }) : t('commsUi.validationSingleVisual')}
            </span>
            <ThreadMediaGallery mediaUrls={mediaUrls} />
          </div>
        )}

        <div className={mediaUrls.length > 0 ? 'md:col-span-7 flex flex-col gap-2' : 'md:col-span-12 flex flex-col gap-2'}>
          <div className="flex justify-between items-center">
            <span className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
              {t('commsUi.validationTextHashtags')}
            </span>
            <button
              type="button"
              onClick={handleCopyText}
              className="text-[10px] font-bold text-cordel-wood hover:text-encre-noire cursor-pointer flex items-center gap-1"
            >
              📋 {copySuccess ? t('commsUi.copiedBtn') : t('commsUi.copyBtn')}
            </button>
          </div>

          <pre className="text-xs font-mono p-3 bg-white border border-encre-noire/30 rounded leading-relaxed whitespace-pre-wrap select-text max-h-[260px] overflow-y-auto">
            {publicationTexte || t('commsUi.noTextProvided')}
          </pre>

          {validationData.retoucheMessage && (
            <div className="p-2.5 bg-red-50 border border-red-300 text-red-900 rounded text-xs">
              <strong className="block text-[10px] uppercase tracking-wider text-cordel-wood font-black mb-0.5">
                {t('commsUi.lastRetoucheNote')}
              </strong>
              {validationData.retoucheMessage}
            </div>
          )}

          {validationData.validateurNom && statut === 'approuve' && (
            <div className="p-2.5 bg-green-50 border border-green-300 text-green-900 rounded text-xs flex items-center gap-1.5">
              <span>{t('commsUi.validatedByPrefix')} <strong>{validationData.validateurNom}</strong></span>
              {formattedValidatedDate && (
                <span className="opacity-75 text-[10px]">
                  {t('commsUi.validationOnDate', { date: formattedValidatedDate })}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Barre d'action décisionnelle (réservée aux examinateurs habilités) */}
      {canReview && (
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t-2 border-dashed border-cordel-master-dark/20">
          <CordelButton
            variant="default"
            disabled={submittingAction}
            onClick={() => setIsRetoucheModalOpen(true)}
            className="text-xs px-3.5 py-2 font-bold uppercase tracking-wider flex items-center gap-1.5 text-cordel-wood"
          >
            {t('commsUi.requestRetoucheBtn')}
          </CordelButton>

          <CordelButton
            variant="vert"
            disabled={submittingAction || statut === 'approuve'}
            onClick={handleApprove}
            className="text-xs px-4 py-2 font-black uppercase tracking-wider flex items-center gap-1.5"
          >
            {statut === 'approuve' ? t('commsUi.alreadyValidatedBtn') : t('commsUi.validatePublicationBtn')}
          </CordelButton>
        </div>
      )}

      <ThreadRetoucheModal
        isOpen={isRetoucheModalOpen}
        retoucheNote={retoucheNote}
        setRetoucheNote={setRetoucheNote}
        submittingAction={submittingAction}
        onClose={() => setIsRetoucheModalOpen(false)}
        onSubmit={handleConfirmRetouche}
        t={t}
      />
    </CordelCard>
  );
}
