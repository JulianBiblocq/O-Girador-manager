import React from 'react';
import CordelCard from '../../CordelCard';
import { XiloMegaphone } from '../../XiloIcons';
import useConfirm from '../../../hooks/useConfirm';
import { useViewSimulator } from '../../../context/ViewSimulatorContext';
import { useThreadValidationActions } from '../../../hooks/useThreadValidationActions';
import ThreadValidationMediaView from './ThreadValidationMediaView';
import ThreadRetoucheModal from './ThreadRetoucheModal';
import ThreadValidationProgressBox from './ThreadValidationProgressBox';
import ThreadValidationActionBar from './ThreadValidationActionBar';
import { useTranslation } from '../../LanguageContext';
import { useAgendaToast } from '../../../hooks/useAgendaToast';
import AgendaToastBanner from '../../agenda/AgendaToastBanner';
import {
  hasExplicitReviewerBadge,
  canForceApproveStudioPublication
} from '../../../utils/studioValidationPolicyUtils';

/**
 * Carte interactive de validation pair-à-pair pour les publications Studio Social
 * soumises dans le Porte-Voix (jauge nominative, auto-validation, retouche & export).
 */
export default function ThreadValidationCard({
  thread,
  userId,
  profileData,
  groupId = '',
  isModeratorOrAdmin = false,
  allUsers = [],
  tagsDisponibles = [],
  onNavigateToView = null,
  onClose = null,
  onNotify = null
}) {
  const { t, locale } = useTranslation();
  const bcp47 = locale === 'pt' ? 'pt-BR' : 'fr-FR';
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const { effectiveProfile: simProfile, tagsDisponibles: simTags } = useViewSimulator();

  const notify = (msg, tone = 'error') => {
    if (typeof onNotify === 'function') onNotify(msg, tone);
    else showToast(msg, tone);
  };

  const validationData = thread?.validationData;
  const effectiveGroupId = thread?.groupId || groupId || profileData?.groupId || '';
  const activeProfile = simProfile || profileData;
  const effectiveUid = activeProfile?.uid || activeProfile?.id || userId || '';
  const catalogTags = tagsDisponibles?.length > 0 ? tagsDisponibles : simTags;
  const mediaUrls = Array.isArray(validationData?.mediaUrls) && validationData.mediaUrls.length > 0
    ? validationData.mediaUrls
    : (validationData?.visuelUrl ? [validationData.visuelUrl] : []);
  const publicationTexte = validationData?.texte || '';

  const actions = useThreadValidationActions({
    thread,
    validationData,
    effectiveGroupId,
    mediaUrls,
    publicationTexte,
    confirm,
    notify,
    onNavigateToView,
    onClose,
    t
  });

  if (!validationData) return null;

  const statut = validationData.statut || 'en_attente';
  const redacteurId = validationData.redacteurId || '';
  const redacteurNom = validationData.redacteurNom || t('commsUi.roleMember');
  const approvals = validationData.approvals || {};
  const eligibleIds = Array.isArray(validationData.eligibleValidatorIds) ? validationData.eligibleValidatorIds : [];
  const reviewerTags = Array.isArray(validationData.reviewerTags) ? validationData.reviewerTags : [];

  const isExplicitReviewer = Boolean(effectiveUid && eligibleIds.includes(effectiveUid))
    || hasExplicitReviewerBadge(activeProfile, reviewerTags, catalogTags);
  const hasAlreadyApproved = Boolean(effectiveUid && approvals?.[effectiveUid]?.approved === true);
  const canPeerApprove = statut === 'en_attente' && isExplicitReviewer && !hasAlreadyApproved;
  const canRequestRetouche = statut === 'en_attente' && (isExplicitReviewer || isModeratorOrAdmin);
  const canForceApprove = statut === 'en_attente'
    && canForceApproveStudioPublication({ uid: effectiveUid, profileData: activeProfile, redacteurId });

  const formattedSubmitted = validationData.dateSoumission
    ? new Date(validationData.dateSoumission).toLocaleDateString(bcp47, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '';
  const statusBadgeClass = statut === 'approuve'
    ? 'theme-stamp-badge-vert'
    : statut === 'retouche_demandee'
    ? 'theme-stamp-badge-wood'
    : 'theme-stamp-badge-ocre animate-pulse';

  const cardTitleClass = statut === 'approuve'
    ? 'text-white'
    : statut === 'en_attente'
    ? 'text-[#181716]'
    : 'text-encre-noire';
  const cardSubClass = statut === 'approuve'
    ? 'text-white/85'
    : statut === 'en_attente'
    ? 'text-[#181716]/80'
    : 'text-encre-noire/75';
  const cardIconClass = statut === 'approuve'
    ? 'text-white shrink-0'
    : statut === 'en_attente'
    ? 'text-[#8b2a1a] shrink-0'
    : 'text-cordel-wood shrink-0';

  return (
    <CordelCard
      variant={statut === 'approuve' ? 'vert' : statut === 'retouche_demandee' ? 'default' : 'jaune'}
      useExtremeBorder={true}
      className="p-4 sm:p-5 flex flex-col gap-3.5 text-left relative overflow-hidden"
    >
      <AgendaToastBanner toast={toast} onClose={clearToast} />

      <div className={`flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed pb-2 ${statut === 'approuve' ? 'border-white/30' : statut === 'en_attente' ? 'border-[#181716]/20' : 'border-encre-noire/20'}`}>
        <div className="flex items-center gap-2">
          <XiloMegaphone size={20} className={cardIconClass} />
          <div>
            <h3 className={`font-heading font-black text-xs sm:text-sm uppercase tracking-wider ${cardTitleClass}`}>
              {t('commsUi.validationCardTitle')}
            </h3>
            <p className={`text-[10px] font-semibold ${cardSubClass}`}>
              {t('commsUi.validationProposedBy')} <span className={`font-bold ${cardTitleClass}`}>{redacteurNom}</span>
              {formattedSubmitted && ` ${t('commsUi.validationOnDate', { date: formattedSubmitted })}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {mediaUrls.length > 1 && (
            <span className="theme-stamp-badge theme-stamp-badge-ocre text-[8px] sm:text-[9px] uppercase font-black">
              {t('commsUi.validationPhotosCount', { count: mediaUrls.length })}
            </span>
          )}
          <span className={`theme-stamp-badge text-[8px] sm:text-[9px] uppercase font-black ${statusBadgeClass}`}>
            {statut === 'approuve' ? t('commsUi.validationStatusApproved') : statut === 'retouche_demandee' ? t('commsUi.validationStatusRetouche') : t('commsUi.validationStatusPending')}
          </span>
        </div>
      </div>

      <ThreadValidationProgressBox validationData={validationData} allUsers={allUsers} bcp47={bcp47} />

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {mediaUrls.length > 0 && (
          <div className="md:col-span-5 flex flex-col gap-1.5">
            <ThreadValidationMediaView
              mediaUrls={mediaUrls}
              facebookLayout={validationData.facebookLayout || null}
            />
          </div>
        )}
        <div className={mediaUrls.length > 0 ? 'md:col-span-7 flex flex-col gap-2' : 'md:col-span-12 flex flex-col gap-2'}>
          <pre className="text-xs font-mono p-3 bg-white text-[#181716] border border-encre-noire/30 rounded leading-relaxed whitespace-pre-wrap select-text max-h-[240px] overflow-y-auto">
            {publicationTexte || t('commsUi.noTextProvided')}
          </pre>
        </div>
      </div>

      <ThreadValidationActionBar
        copySuccess={actions.copySuccess}
        mediaCount={mediaUrls.length}
        canOpenInStudio={typeof onNavigateToView === 'function'}
        canPeerApprove={canPeerApprove}
        canRequestRetouche={canRequestRetouche}
        canForceApprove={canForceApprove}
        submittingAction={actions.submittingAction}
        statut={statut}
        onCopyText={actions.handleCopyText}
        onDownloadPhotos={actions.handleDownloadPhotos}
        onOpenInStudio={actions.handleOpenInStudio}
        onApprove={() => actions.runDecision('approve')}
        onForceApprove={actions.handleForceApprove}
        onOpenRetouche={() => actions.setIsRetoucheModalOpen(true)}
      />

      <ThreadRetoucheModal
        isOpen={actions.isRetoucheModalOpen}
        retoucheNote={actions.retoucheNote}
        setRetoucheNote={actions.setRetoucheNote}
        submittingAction={actions.submittingAction}
        onClose={() => actions.setIsRetoucheModalOpen(false)}
        onSubmit={actions.handleConfirmRetouche}
        t={t}
      />
    </CordelCard>
  );
}
