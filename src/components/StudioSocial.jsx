import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { canManageEvents } from '../utils/permissionUtils';
import { resolveEffectiveUserTags } from '../utils/tagUtils';
import { isPastEvent } from '../utils/dateUtils';
import { getSocialVideoThumbnail } from '../utils/videoUtils';
import { renderStudioSocialCanvas } from '../utils/studioSocialCanvasRenderer';
import { resolveIntlLocale } from '../utils/standaloneI18n';
import {
  formatDefaultHashtags,
  buildEventPublicationText,
  applyHashtagsNonDestructively,
  restoreEventMediaList
} from '../utils/studioSocialTextUtils';
import {
  downloadStudioVisual,
  copyStudioVisualToClipboard,
  shareStudioVisual
} from '../utils/studioSocialExportUtils';
import { submitStudioSocialValidation } from '../utils/studioSocialValidationClient';
import { extractEventFacebookLayout } from '../utils/studioSocialEventsUtils';
import { canManageStudioValidationConfigClient } from '../utils/studioValidationPolicyUtils';
import { useStudioSocialData } from '../hooks/useStudioSocialData';
import { useStudioThreadDraftHydration } from '../hooks/useStudioThreadDraftHydration';
import { useStudioValidationConfig } from '../hooks/useStudioValidationConfig';
import { useStudioSocialLexiqueHandlers } from '../hooks/useStudioSocialLexiqueHandlers';
import { useViewSimulator } from '../context/ViewSimulatorContext';
import useConfirm from '../hooks/useConfirm';
import { useAgendaToast } from '../hooks/useAgendaToast';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { useTranslation } from './LanguageContext';
import { XiloMegaphone } from './XiloIcons';
import AgendaToastBanner from './agenda/AgendaToastBanner';
import StudioCaptionEditorCard from './studio/StudioCaptionEditorCard';
import StudioMultiPhotoManager from './studio/StudioMultiPhotoManager';
import StudioSocialPreview from './studio/StudioSocialPreview';
import StudioEventModeSelector from './studio/StudioEventModeSelector';
import StudioSocialAdminConfigPanel from './studio/StudioSocialAdminConfigPanel';
import StudioVideoLinkBox from './studio/StudioVideoLinkBox';
import StudioValidationSummaryBar from './studio/StudioValidationSummaryBar';
import StudioValidationSettingsModal from './studio/StudioValidationSettingsModal';

export default function StudioSocial({
  groupId,
  branding,
  onBack,
  role,
  isSystemAdmin,
  user,
  profileData,
  onNavigateToView,
  initialEventId = null,
  permissionsMatrice = null,
  tagsDisponibles = [],
  effectiveUserTags = []
}) {
  const { t, locale } = useTranslation();
  const intlLocale = resolveIntlLocale(locale);
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast(4200);

  const [mediaList, setMediaList] = useState([]);
  const [socialVideoUrl, setSocialVideoUrl] = useState('');
  const [savingVideoUrl, setSavingVideoUrl] = useState(false);
  const [hashtags, setHashtags] = useState('');
  const [publicationText, setPublicationText] = useState('');
  const [copySuccess, setCopySuccess] = useState(false);
  const [imageCopied, setImageCopied] = useState(false);
  const [canvasError, setCanvasError] = useState(false);
  const [sendingValidation, setSendingValidation] = useState(false);
  const [activeValidationThreadId, setActiveValidationThreadId] = useState(null);
  const [isValidationSettingsOpen, setIsValidationSettingsOpen] = useState(false);

  const canvasRef = useRef(null);
  const textareaRef = useRef(null);
  const hashtagsRef = useRef(hashtags);
  const hasSavedDraftRef = useRef(false);
  hashtagsRef.current = hashtags;

  const hydrateEventWorkspace = useCallback((ev, overrideTags = null) => {
    setSocialVideoUrl(ev?.socialVideoUrl || ev?.videoUrl || '');
    if (!ev) {
      hasSavedDraftRef.current = false;
      setMediaList([]);
      setPublicationText('');
      return;
    }

    const restoredMedia = restoreEventMediaList(ev, getSocialVideoThumbnail, {
      savedName: (idx) => t('studioSocial.savedPhotoName', { index: idx }),
      posterName: t('studioSocial.posterFallbackName', {
        titre: ev.titre || t('studioVaralUi.defaultEventLabel')
      })
    });
    setMediaList(restoredMedia);

    if (typeof ev.publicationTexte === 'string' && ev.publicationTexte.trim().length > 0) {
      hasSavedDraftRef.current = true;
      setPublicationText(ev.publicationTexte);
    } else {
      hasSavedDraftRef.current = false;
      const activeTags = overrideTags !== null ? overrideTags : hashtagsRef.current;
      setPublicationText(buildEventPublicationText({ event: ev, hashtags: activeTags, intlLocale, t }));
    }
  }, [intlLocale, t]);

  const {
    eligibleEvents,
    upcomingEvents,
    pastEvents,
    filteredEvents,
    studioMode,
    setStudioMode,
    selectedSeason,
    setSelectedSeason,
    currentSeason,
    previousSeason,
    seasonOptions,
    selectedEvent,
    setSelectedEvent,
    facebookLayout,
    setFacebookLayout,
    varalImages,
    assocPermissionsMatrice,
    assocTagsDisponibles,
    availableSocialTags,
    studioLexique,
    setStudioLexique,
    studioMentions,
    setStudioMentions,
    studioEquivalences
  } = useStudioSocialData({
    groupId,
    user,
    initialEventId,
    onAutoSelectEvent: hydrateEventWorkspace
  });

  const { validationConfig, forumChannels } = useStudioValidationConfig({ groupId, user });
  const { effectiveProfile: simProfile } = useViewSimulator();
  const activeProfile = simProfile || profileData;

  const backgroundImageUrl = mediaList[0]?.url || '';
  const isFreeMode = studioMode === 'free';
  const isEditorUnlocked = Boolean(selectedEvent) || isFreeMode;

  const effectivePermissions = permissionsMatrice || assocPermissionsMatrice;
  const effectiveCatalogTags = tagsDisponibles?.length > 0 ? tagsDisponibles : assocTagsDisponibles;
  const resolvedUserTags = useMemo(() => {
    const baseTags = effectiveUserTags?.length > 0
      ? effectiveUserTags
      : resolveEffectiveUserTags(activeProfile?.tags || [], effectiveCatalogTags);
    return Array.from(new Set(baseTags));
  }, [effectiveUserTags, activeProfile?.tags, effectiveCatalogTags]);

  const canManageValidationConfig = useMemo(
    () => canManageStudioValidationConfigClient({
      profileData: activeProfile,
      permissionsMatrice: effectivePermissions,
      tagsDisponibles: effectiveCatalogTags,
      effectiveUserTags: resolvedUserTags,
      targetGroupId: groupId
    }),
    [activeProfile, effectivePermissions, effectiveCatalogTags, resolvedUserTags, groupId]
  );

  // Hydratation directe d'un sujet Porte-Voix (`?threadId=`) même en mode Publication libre
  useStudioThreadDraftHydration({
    groupId,
    setActiveValidationThreadId,
    setStudioMode,
    hasSavedDraftRef,
    setPublicationText,
    setMediaList,
    setFacebookLayout,
    t
  });

  const isAuthorized =
    role === 'mestre' ||
    role === 'super-admin' ||
    role === 'admin' ||
    role === 'bureau' ||
    (isSystemAdmin === true && profileData?.isSimulated !== true);

  const canManageCurrentEvent = useMemo(
    () => canManageEvents(profileData, effectivePermissions, resolvedUserTags, {
      eventType: selectedEvent?.type,
      tagsDisponibles: effectiveCatalogTags,
      eventGroupId: groupId
    }),
    [profileData, effectivePermissions, resolvedUserTags, selectedEvent?.type, effectiveCatalogTags, groupId]
  );

  // Synchroniser les hashtags par défaut sans jamais écraser un brouillon sauvegardé
  useEffect(() => {
    const nextDefault = formatDefaultHashtags(availableSocialTags);
    const prevTags = hashtagsRef.current;
    if (nextDefault === prevTags) return;
    setHashtags(nextDefault);

    if (!hasSavedDraftRef.current) {
      setPublicationText((prevText) => {
        if (!prevText.trim()) return prevText;
        return applyHashtagsNonDestructively(prevText, prevTags, nextDefault);
      });
    }
  }, [availableSocialTags]);

  // Redessiner le Canvas 1080×1080 (événement lié ou mode Publication libre)
  useEffect(() => {
    renderStudioSocialCanvas({
      canvas: canvasRef.current,
      selectedEvent,
      backgroundImageUrl,
      logoUrl: branding?.logoUrl,
      intlLocale,
      defaultEventLabel: t('studioVaralUi.defaultEventLabel'),
      atTimePrefix: t('studioVaralUi.atTimePrefix'),
      onCanvasError: setCanvasError
    });
  }, [selectedEvent, backgroundImageUrl, branding?.logoUrl, intlLocale, t]);

  const handleModeChange = (nextMode) => {
    setStudioMode(nextMode);
    if (nextMode === 'free') {
      if (selectedEvent) {
        setSelectedEvent(null);
        setFacebookLayout(null);
        hydrateEventWorkspace(null);
      }
      return;
    }
    if (nextMode === 'upcoming' && selectedEvent && isPastEvent(selectedEvent)) {
      setSelectedEvent(null);
      setFacebookLayout(null);
      hydrateEventWorkspace(null);
    } else if (nextMode === 'past' && selectedEvent && !isPastEvent(selectedEvent)) {
      setSelectedEvent(null);
      setFacebookLayout(null);
      hydrateEventWorkspace(null);
    }
  };

  const handleSelectEventId = (eventId) => {
    const ev = eligibleEvents.find((item) => item.id === eventId) || null;
    setSelectedEvent(ev);
    setFacebookLayout(extractEventFacebookLayout(ev));
    const defaultTags = formatDefaultHashtags(availableSocialTags);
    setHashtags(defaultTags);
    hydrateEventWorkspace(ev, defaultTags);
  };

  const handleHashtagsChange = (nextValue) => {
    const prevValue = hashtags;
    setHashtags(nextValue);
    setPublicationText((prevText) => applyHashtagsNonDestructively(prevText, prevValue, nextValue));
  };

  const handleRegenerateDefaultText = async () => {
    if (!selectedEvent) return;
    const generated = buildEventPublicationText({ event: selectedEvent, hashtags, intlLocale, t });
    if (publicationText.trim() && publicationText.trim() !== generated.trim()) {
      const ok = await confirm({
        title: t('studioSocial.regenerateConfirmTitle'),
        message: t('studioSocial.regenerateConfirmMessage'),
        confirmText: t('studioSocial.regenerateConfirmBtn'),
        cancelText: t('common.cancel'),
        variant: 'warning'
      });
      if (!ok) return;
    }
    hasSavedDraftRef.current = false;
    setPublicationText(generated);
  };

  /** Sauvegarde le lien vidéo et sa miniature (sans toucher `imageUrl` sans droit `canManageEvents`). */
  const handleSaveVideoUrl = async () => {
    if (!selectedEvent?.id) return;
    setSavingVideoUrl(true);
    try {
      const cleanUrl = socialVideoUrl.trim();
      const thumbnailUrl = getSocialVideoThumbnail(cleanUrl);
      const updatePayload = {
        socialVideoUrl: cleanUrl,
        socialThumbnailUrl: thumbnailUrl || null
      };
      if (canManageCurrentEvent && thumbnailUrl && !selectedEvent.imageUrl) {
        updatePayload.imageUrl = thumbnailUrl;
      }

      await updateDoc(doc(db, 'events', selectedEvent.id), updatePayload);
      setSelectedEvent((prev) => (prev ? { ...prev, ...updatePayload } : null));

      if (thumbnailUrl) {
        setMediaList((prev) => {
          if (prev.some((m) => m.url === thumbnailUrl)) return prev;
          return [
            {
              id: `video_thumb_${Date.now()}`,
              url: thumbnailUrl,
              name: t('studio.communication.miniatureVideo'),
              source: 'event',
              isCover: prev.length === 0,
              isUploading: false
            },
            ...prev
          ];
        });
      }
    } catch (err) {
      console.error('StudioSocial - Erreur sauvegarde vidéo :', err);
      showToast(t('studio.communication.erreurLorsDeLEnregistrement'), 'error');
    } finally {
      setSavingVideoUrl(false);
    }
  };

  const {
    handleAddSocialTag,
    handleUpdateSocialTag,
    handleDeleteSocialTag,
    handleAddLexiqueTerm,
    handleDeleteLexiqueTerm,
    handleAddMention,
    handleDeleteMention
  } = useStudioSocialLexiqueHandlers({
    groupId,
    availableSocialTags,
    studioLexique,
    setStudioLexique,
    studioMentions,
    setStudioMentions,
    studioEquivalences,
    confirm,
    showToast,
    t
  });

  const currentPostTitle = selectedEvent?.titre || t('studioSocial.freePublicationDefaultTitle');

  const handleCopyText = async () => {
    if (!publicationText) return;
    try {
      await navigator.clipboard.writeText(publicationText);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2500);
    } catch (err) {
      console.error('StudioSocial - Erreur copie texte :', err);
    }
  };

  const handleDownload = (activeTab = 'canvas') =>
    downloadStudioVisual({
      activeTab,
      canvas: canvasRef.current,
      mediaList,
      title: currentPostTitle,
      onSuccess: (count) => showToast(t('studioSocial.downloadPhotosSuccess', { count }), 'success'),
      onError: () => showToast(t('studio.communication.erreurDeTelechargementVousPouvez'), 'error')
    });

  const handleCopyImage = (activeTab = 'canvas', activeIndex = 0) =>
    copyStudioVisualToClipboard({
      activeTab,
      canvas: canvasRef.current,
      mediaList,
      activeIndex,
      onSuccess: () => {
        setImageCopied(true);
        setTimeout(() => setImageCopied(false), 2500);
      },
      onUnsupported: () => showToast(t('studio.communication.votreNavigateurNePrendPas'), 'info'),
      onError: (err) => showToast(t('studioVaralUi.clipboardImageError', { error: err?.message || err }), 'error')
    });

  const handleShare = (activeTab = 'canvas') =>
    shareStudioVisual({
      activeTab,
      canvas: canvasRef.current,
      mediaList,
      publicationText,
      title: currentPostTitle,
      onCaptionCopied: () => showToast(t('studioSocial.captionCopiedForShare'), 'info'),
      onFallbackDownload: () => handleDownload(activeTab),
      onError: () => showToast(t('studio.communication.generationDeLImageImpossible'), 'error')
    });

  /** Soumission collaborative vers le Porte-Voix via la callable RBAC (événement lié ou publication libre). */
  const handleSendForValidation = async () => {
    if (!selectedEvent && !publicationText && mediaList.length === 0) {
      showToast(t('studio.communication.veuillezSelectionnerUnEvenementOu'), 'info');
      return;
    }
    setSendingValidation(true);
    try {
      const result = await submitStudioSocialValidation({
        canvas: canvasRef.current,
        groupId,
        selectedEvent,
        mediaList,
        publicationText,
        currentPostTitle,
        existingThreadId: activeValidationThreadId,
        facebookLayout
      });
      if (result?.threadId) setActiveValidationThreadId(result.threadId);
      if (selectedEvent?.id && result?.threadId) {
        setSelectedEvent((prev) => (prev ? {
          ...prev,
          statutPublication: 'en_attente',
          publicationValidationThreadId: result.threadId,
          publicationFacebookLayout: result?.validationData?.facebookLayout ?? null
        } : null));
      }
      showToast(
        result?.updatedExisting
          ? t('studioSocial.validationUpdatedThreadToast')
          : t('studio.communication.propositionSoumisePourValidationLe'),
        'success'
      );
    } catch (err) {
      console.error("StudioSocial - Erreur lors de l'envoi pour validation:", err);
      showToast(t('studioVaralUi.validationSubmitError', { error: err?.message || err }), 'error');
    } finally {
      setSendingValidation(false);
    }
  };

  const handleBack = () => {
    const newUrl = window.location.pathname;
    window.history.replaceState({}, document.title, newUrl);
    if (onBack) onBack();
  };

  return (
    <div className="flex flex-col gap-4 w-full max-w-none text-left font-sans py-3">
      <AgendaToastBanner toast={toast} onClose={clearToast} floating />

      <div className="flex justify-between items-center border-b-2 border-dashed border-cordel-master-dark/30 pb-2 select-none">
        <CordelButton variant="default" onClick={handleBack} className="px-3 py-1 text-xs">
          ← {t('studio.communication.retour')}
        </CordelButton>
        <span className="panel-title text-base font-extrabold tracking-wider text-cordel-wood uppercase flex items-center gap-1.5">
          <XiloMegaphone size={16} /> {t('studio.communication.studioSocial')}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mt-2 items-start">
        {/* Colonne gauche : Sélecteur de mode, médias, hashtags et rédaction */}
        <div className="md:col-span-7 flex flex-col gap-4">
          <CordelCard variant="default" useExtremeBorder={true} className="p-5 flex flex-col gap-4">
            <StudioEventModeSelector
              studioMode={studioMode}
              onModeChange={handleModeChange}
              upcomingCount={upcomingEvents.length}
              pastCount={pastEvents.length}
              selectedSeason={selectedSeason}
              currentSeason={currentSeason}
              previousSeason={previousSeason}
              seasonOptions={seasonOptions}
              onSeasonChange={setSelectedSeason}
              filteredEvents={filteredEvents}
              selectedEvent={selectedEvent}
              onSelectEventId={handleSelectEventId}
              onRegenerateText={handleRegenerateDefaultText}
              intlLocale={intlLocale}
            />

            {selectedEvent && (
              <StudioVideoLinkBox
                socialVideoUrl={socialVideoUrl}
                onChangeUrl={setSocialVideoUrl}
                onSave={handleSaveVideoUrl}
                saving={savingVideoUrl}
              />
            )}

            <StudioMultiPhotoManager
              groupId={groupId}
              mediaList={mediaList}
              setMediaList={setMediaList}
              selectedEvent={selectedEvent}
              varalImages={varalImages}
              disabled={!isEditorUnlocked}
            />

            {isEditorUnlocked && (
              <>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
                    {t('studioSocial.hashtagsLabel') || 'Hashtags'}
                  </label>
                  <input
                    type="text"
                    value={hashtags}
                    onChange={(e) => handleHashtagsChange(e.target.value)}
                    className="theme-input w-full disabled:opacity-50"
                    placeholder={t('studio.communication.exMaracatuMusique')}
                  />
                </div>

                {isAuthorized && (
                  <StudioSocialAdminConfigPanel
                    availableSocialTags={availableSocialTags}
                    studioLexique={studioLexique}
                    studioMentions={studioMentions}
                    onAddSocialTag={handleAddSocialTag}
                    onUpdateSocialTag={handleUpdateSocialTag}
                    onDeleteSocialTag={handleDeleteSocialTag}
                    onAddLexiqueTerm={handleAddLexiqueTerm}
                    onDeleteLexiqueTerm={handleDeleteLexiqueTerm}
                    onAddMention={handleAddMention}
                    onDeleteMention={handleDeleteMention}
                    onNavigateToLexique={onNavigateToView ? () => onNavigateToView('studio-lexique') : undefined}
                  />
                )}
              </>
            )}
          </CordelCard>

          <StudioCaptionEditorCard
            isEditorUnlocked={isEditorUnlocked}
            selectedEvent={selectedEvent}
            textareaRef={textareaRef}
            publicationText={publicationText}
            onChangeText={setPublicationText}
            studioLexique={studioLexique}
            studioMentions={studioMentions}
            studioEquivalences={studioEquivalences}
            onNavigateToLexique={onNavigateToView ? () => onNavigateToView('studio-lexique') : undefined}
            copySuccess={copySuccess}
            onCopyText={handleCopyText}
          />
        </div>

        {/* Colonne droite : Aperçu interactif & Export multi-photos / Canvas */}
        <div className="md:col-span-5 flex flex-col gap-4 items-center">
          <StudioSocialPreview
            mediaList={mediaList}
            branding={branding}
            selectedEvent={selectedEvent}
            isFreeMode={isFreeMode}
            publicationText={publicationText}
            canvasRef={canvasRef}
            canvasError={canvasError}
            imageCopied={imageCopied}
            sendingValidation={sendingValidation}
            isUploading={mediaList.some((m) => m.isUploading)}
            onDownload={handleDownload}
            onCopyImage={handleCopyImage}
            onShare={handleShare}
            onSendForValidation={handleSendForValidation}
            facebookLayout={facebookLayout}
            onChangeFacebookLayout={setFacebookLayout}
            validationBar={
              <StudioValidationSummaryBar
                validationConfig={validationConfig}
                tagsDisponibles={effectiveCatalogTags}
                forumChannels={forumChannels}
                canManageConfig={canManageValidationConfig}
                onOpenSettings={() => setIsValidationSettingsOpen(true)}
              />
            }
          />
        </div>
      </div>

      <StudioValidationSettingsModal
        isOpen={isValidationSettingsOpen}
        onClose={() => setIsValidationSettingsOpen(false)}
        groupId={groupId}
        validationConfig={validationConfig}
        tagsDisponibles={effectiveCatalogTags}
        forumChannels={forumChannels}
        onNotify={showToast}
      />
    </div>
  );
}
