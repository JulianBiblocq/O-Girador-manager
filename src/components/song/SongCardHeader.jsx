// En-tête noble "Carnet de Chants" style Cordel avec rappel optionnel du numéro #01 (< 130 lignes).
import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';
import RepertoirePasserelleButton from '../repertoire/RepertoirePasserelleButton';
import SongOfficialMetaBadge from '../varal/SongOfficialMetaBadge';
import { parseYouTubeMedia } from '../../utils/mediaUrlUtils';

export default function SongCardHeader({
  song,
  piece = null,
  isPrintVersion = false,
  songbookIndex = null,
  groupId = null,
  onNavigateToView = null,
  renderFlashcard = null,
  fallbackAudioUrl = null,
  hideRepertoirePasserelle = false
}) {
  const { t } = useTranslation();
  const [showYouTubeEmbed, setShowYouTubeEmbed] = useState(false);

  const rawAudioCandidate =
    song?.audioUrl ||
    (song?.fileUrl && /\.(mp3|wav|ogg|m4a|aac)$/i.test(song.fileUrl) ? song.fileUrl : null) ||
    fallbackAudioUrl ||
    null;
  const isAudioActuallyYouTube = Boolean(
    rawAudioCandidate &&
      (/youtube(?:-nocookie)?\.com|youtu\.be/i.test(rawAudioCandidate) || parseYouTubeMedia(rawAudioCandidate))
  );
  const audioSrc = rawAudioCandidate && !isAudioActuallyYouTube ? rawAudioCandidate : null;

  const rawVideoUrl =
    (song?.videoUrl || '').trim() ||
    (song?.youtubeUrl || '').trim() ||
    (isAudioActuallyYouTube ? rawAudioCandidate.trim() : '');
  const youtubeMedia = rawVideoUrl ? parseYouTubeMedia(rawVideoUrl) : null;

  const formatSub = (id, content) => (renderFlashcard ? renderFlashcard(id, content) : content);

  return (
    <div className="flex flex-col gap-1 md:gap-2 mt-2 md:mt-0 text-left">
      {/* 1. Titre majestueux centré + rappel discret du numéro d'index Carnet */}
      <div className="flex flex-col items-center justify-center relative w-full">
        {songbookIndex ? (
          <span className="text-[10px] font-mono font-black uppercase tracking-widest opacity-65 mb-0.5">
            {songbookIndex}
          </span>
        ) : null}
        <h1 className="text-2xl md:text-4xl font-heading tracking-widest text-[var(--color-cordel-ocre,#c05621)] text-center mt-1 print:mt-0 print:text-3xl relative z-20 uppercase">
          {song?.titre || t('pedagogy.cards.titreInconnu')}
        </h1>
      </div>

      {/* 2. Sous-titre : Nação à gauche | Rythme à droite */}
      <div className="flex justify-between items-center mt-1 text-[10px] md:text-sm font-extrabold uppercase tracking-widest text-cordel-master-dark opacity-80">
        <div className="text-left font-heading text-base md:text-xl tracking-wider capitalize print:text-base">
          {song?.nacao ? formatSub('nacao', <span>{song.nacao}</span>) : null}
        </div>
        <div className="text-right font-heading text-base md:text-xl tracking-wider capitalize print:text-base">
          {song?.rythme ? formatSub('rythme', <span>{song.rythme}</span>) : null}
        </div>
      </div>

      {/* 2b. Badge officiel Tempo • Tonalité (Varal, Modale & Impression) */}
      <SongOfficialMetaBadge song={song} piece={piece} isPrintVersion={isPrintVersion} />

      {/* 3. Passerelle directe vers la fiche Répertoire */}
      {!isPrintVersion && !hideRepertoirePasserelle && (
        <div className="mt-1 flex justify-center print:hidden">
          <RepertoirePasserelleButton
            toadaId={song?.id}
            groupId={groupId || song?.groupId}
            onNavigateToView={onNavigateToView}
          />
        </div>
      )}

      {/* 4. Grand filet horizontal ocre Cordel */}
      <hr className="border-t-4 border-[var(--color-cordel-ocre,#c05621)] mt-2 print:mt-1 mb-1 md:mb-2" />

      {/* 5. Médias interactifs (masqués à l'impression) */}
      {!isPrintVersion && (audioSrc || rawVideoUrl) && (
        <div className="my-2 flex flex-col gap-2 print:hidden">
          {audioSrc && (
            <div className="p-1.5 bg-[#f5f0e6]/70 dark:bg-[#201d1a] border border-cordel-wood/20 rounded flex items-center gap-2 shadow-xs">
              <span className="text-xs">🎵</span>
              <span className="text-[9px] font-black uppercase tracking-wider text-cordel-wood shrink-0">
                {t('pedagogy.cards.audioTemoin')}
              </span>
              <audio controls src={audioSrc} className="w-full h-7" preload="none" />
            </div>
          )}

          {rawVideoUrl && (
            <div className="p-2 bg-[#f5f0e6]/70 dark:bg-[#201d1a] border border-cordel-wood/20 rounded flex flex-col gap-2 shadow-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[9px] font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
                  <span>🎬</span>
                  <span>{t('studioVaralUi.youtubeLabel')}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  {youtubeMedia?.embedUrl && (
                    <button
                      type="button"
                      onClick={() => setShowYouTubeEmbed((prev) => !prev)}
                      className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-cordel-wood text-white hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      {showYouTubeEmbed ? '▲' : '▶'}
                    </button>
                  )}
                  <a href={rawVideoUrl} target="_blank" rel="noopener noreferrer" className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-white text-encre-noire border border-encre-noire/30 hover:bg-stone-100 transition-colors">
                    {t('studioVaralUi.youtubeLabel')} ↗
                  </a>
                </div>
              </div>
              {showYouTubeEmbed && youtubeMedia?.embedUrl && (
                <div className="w-full aspect-video rounded overflow-hidden border border-encre-noire/20 bg-black">
                  <iframe src={youtubeMedia.embedUrl} title={song?.titre || 'YouTube'} className="w-full h-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
