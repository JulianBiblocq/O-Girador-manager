// Tiroir 1 du pupitre Répertoire : Supports en grille de cartes-miniatures vivantes style Cordel.
import React from 'react';
import { XiloScroll, XiloDrum, XiloHand, XiloBook, XiloReverb } from '../XiloIcons';
import PupitreMiniCard from './PupitreMiniCard';
import PupitreScoreMiniCard from './PupitreScoreMiniCard';
import {
  LyricsMiniPreview,
  TablatureMiniPreview,
  SignalsMiniPreview,
  CultureMiniPreview
} from './PupitreSupportPreviews';
import {
  extractLyricsPreview,
  extractTablaturePreview,
  extractSignalsPreview,
  extractCulturePreview
} from '../../utils/repertoirePreviewHelpers';
import { useTranslation } from '../LanguageContext';

const BADGE_CLASS =
  'text-[10px] font-black px-1.5 py-0.5 rounded border border-encre-noire/20 bg-cordel-bg text-encre-noire';

/**
 * Contenu du tiroir « Supports » du pupitre partagé (Adhérent & Mestria).
 * Affiche une grille homogène de cartes-miniatures Cordel alimentées depuis la mémoire vive.
 */
export default function PupitreSupportsDrawer({
  piece,
  resourceSummary,
  mode = 'member',
  groupId = null,
  profileData = null,
  signalsCatalog = [],
  onOpenLyrics,
  onOpenTablature,
  onOpenSignals,
  onOpenCulture,
  supportsExtraActionsSlot = null
}) {
  const { t } = useTranslation();

  if (!piece || !resourceSummary?.hasSupports) return null;

  const isMestre = mode === 'mestre';
  const userInstrument = profileData?.instrumentPrincipal || profileData?.instrument || '';
  const lyrics = resourceSummary.hasToada ? extractLyricsPreview(piece) : null;
  const tab = resourceSummary.hasTablature ? extractTablaturePreview(piece) : null;
  const signals = resourceSummary.hasSignals ? extractSignalsPreview(piece, signalsCatalog) : null;
  const culture = resourceSummary.hasCulture ? extractCulturePreview(piece) : null;

  const signalsTotal = signals ? signals.totalCount || signals.rawCount : 0;
  const signalsFallback = t('repertoire.cardSignalsCountFallback', { count: signalsTotal || 1 });
  const signalsMobileSub =
    signals && signals.items.length > 0
      ? `${signals.items.map((sig) => sig.name).join(', ')}${signals.remainingCount > 0 ? ` +${signals.remainingCount}` : ''}`
      : signalsFallback;

  return (
    <div className="flex flex-col gap-3 text-left">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {resourceSummary.hasToada && (
          <PupitreMiniCard
            icon={<XiloScroll size={15} />}
            title={t('repertoire.lyricsTab')}
            accent="ocre"
            badge={lyrics.hasAudio ? <span className={BADGE_CLASS}>🎵 {t('repertoire.cardAudioBadge')}</span> : null}
            mobileSubtitle={lyrics.lines[0] ? `« ${lyrics.lines[0]} »` : [lyrics.nacao, lyrics.rythme].filter(Boolean).join(' • ')}
            actionLabel={t('repertoire.cardActionReadToada')}
            titleAttr={t('pedagogy.modals.consulterLesParolesCompletes')}
            onClick={() => onOpenLyrics && onOpenLyrics(piece.activeToada, piece)}
          >
            <LyricsMiniPreview
              lyrics={lyrics}
              fallbackTitle={piece.activeToada?.titre || ''}
              emptyLabel={t('repertoire.emptyLyrics')}
            />
          </PupitreMiniCard>
        )}

        {resourceSummary.hasTablature && (
          <PupitreMiniCard
            icon={<XiloDrum size={15} />}
            title={t('repertoire.btnTablatureShort')}
            mobileSubtitle={tab.rows.map((row) => row.label).filter(Boolean).join(' • ') || t('repertoire.cardActionTablature')}
            actionLabel={t('repertoire.cardActionTablature')}
            titleAttr={t('pedagogy.modals.consulterLaTablatureComplete')}
            onClick={() => onOpenTablature && onOpenTablature(piece)}
          >
            <TablatureMiniPreview rows={tab.rows} />
          </PupitreMiniCard>
        )}

        {resourceSummary.hasScore && (
          <PupitreScoreMiniCard
            piece={piece}
            isMestre={isMestre}
            groupId={groupId}
            profileData={profileData}
            signalsCatalog={signalsCatalog}
            userInstrument={userInstrument}
          />
        )}

        {resourceSummary.hasSignals && (
          <PupitreMiniCard
            icon={<XiloHand size={15} />}
            title={t('repertoire.signalsTab')}
            accent="ocre"
            badge={signalsTotal > 0 ? <span className={BADGE_CLASS}>{signalsTotal}</span> : null}
            mobileSubtitle={signalsMobileSub}
            actionLabel={t('repertoire.cardActionSignals')}
            titleAttr={t('pedagogy.modals.consulterLAideMemoire')}
            onClick={() => onOpenSignals && onOpenSignals(piece)}
          >
            <SignalsMiniPreview
              items={signals.items}
              remainingCount={signals.remainingCount}
              fallbackLabel={signalsFallback}
            />
          </PupitreMiniCard>
        )}

        {resourceSummary.hasCulture && (
          <PupitreMiniCard
            icon={<XiloBook size={15} />}
            title={t('repertoire.btnCultureShort')}
            accent="ardoise"
            badge={culture.totalCount > 1 ? <span className={BADGE_CLASS}>{culture.totalCount}</span> : null}
            mobileSubtitle={culture.title || culture.category || t('repertoire.cultureTab')}
            actionLabel={t('repertoire.cardActionCulture')}
            titleAttr={t('pedagogy.modals.consulterLaFicheCulturelle')}
            onClick={() =>
              onOpenCulture &&
              onOpenCulture(resourceSummary.cultureDocs[0] || null, piece, resourceSummary.cultureDocs)
            }
          >
            <CultureMiniPreview
              title={culture.title}
              excerpt={culture.excerpt}
              category={culture.category}
              fallbackTitle={t('repertoire.cultureTab')}
            />
          </PupitreMiniCard>
        )}

        {resourceSummary.hasStandaloneAudio && (
          <PupitreMiniCard
            icon={<XiloReverb size={15} />}
            title={t('repertoire.standaloneAudioLabel')}
            accent="wood"
            badge={<span className={BADGE_CLASS}>🎵</span>}
            alwaysShowBody={true}
          >
            <audio controls src={resourceSummary.audioUrl} className="w-full h-8" preload="none" />
          </PupitreMiniCard>
        )}

        {supportsExtraActionsSlot}
      </div>
    </div>
  );
}
