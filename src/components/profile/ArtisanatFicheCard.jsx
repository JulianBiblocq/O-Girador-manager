import React from 'react';
import CordelButton from '../CordelButton';
import { getInstrumentStamp } from '../InstrumentStampSVG';

/**
 * Carte individuelle d'une fiche ou d'un tutoriel d'artisanat du Varal.
 * Extraite de `AtelierArtisanat.jsx` pour maintenir ce dernier sous le plafond strict.
 */
export default function ArtisanatFicheCard({ fiche, onSelect, t }) {
  const hasEtapes = Array.isArray(fiche.etapesFabrication) && fiche.etapesFabrication.length > 0;
  const thumbnail = fiche.visuelAnimeUrl || fiche.imageUrl || fiche.fileUrl;
  const isVideo = Boolean(thumbnail && (thumbnail.includes('.mp4') || thumbnail.includes('video')));
  const stepsCount = hasEtapes ? fiche.etapesFabrication.length : 0;

  return (
    <div className="relative group flex flex-col justify-between bg-[#fdfaf2] border-2 border-encre-noire rounded-[var(--theme-border-radius)] shadow-[3px_3px_0px_0px_#181716] overflow-hidden hover:translate-y-[-2px] transition-transform">
      {/* Pince à linge stylisée Cordel */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 w-3 h-5 bg-amber-800/90 rounded-b-sm border border-black shadow-xs z-10 pointer-events-none" />

      {/* Visuel ou illustration */}
      <div className="relative w-full h-40 bg-stone-100 border-b-2 border-dashed border-encre-noire/20 overflow-hidden flex items-center justify-center">
        {thumbnail ? (
          isVideo ? (
            <video src={thumbnail} muted playsInline className="w-full h-full object-cover" />
          ) : (
            <img src={thumbnail} alt={fiche.titre} className="w-full h-full object-cover" />
          )
        ) : (
          <div className="flex flex-col items-center gap-1.5 opacity-80">
            <div className="w-12 h-12 text-[var(--color-cordel-wood)]">
              {getInstrumentStamp('artisanat', 'currentColor')}
            </div>
            <span className="text-[10px] uppercase font-black tracking-widest text-stone-500">
              {fiche.instrumentConcerne || t('lutherie.filterCategoryArtisanat')}
            </span>
          </div>
        )}

        <span className="absolute bottom-2 left-2 text-[9px] uppercase font-black px-2 py-0.5 rounded bg-black/75 text-white backdrop-blur-xs">
          {fiche.instrumentConcerne || t('lutherie.filterCategoryArtisanat')}
        </span>
      </div>

      {/* Contenu textuel */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <h4 className="font-heading font-black text-sm text-encre-noire leading-snug line-clamp-2">
            {fiche.titre}
          </h4>
          {fiche.contenuFabrication && (
            <p className="text-[11px] text-stone-600 line-clamp-2 mt-1 leading-normal">
              {fiche.contenuFabrication.replace(/<[^>]+>/g, '')}
            </p>
          )}
        </div>

        {/* Indicateurs clés (étapes, gabarit) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-dashed border-encre-noire/15 text-[10px] font-bold text-stone-600">
          {hasEtapes && (
            <span className="bg-amber-100/80 text-amber-900 border border-amber-300 px-2 py-0.5 rounded">
              {t(stepsCount > 1 ? 'wardrobeUi.stepsCountPlural' : 'wardrobeUi.stepsCountSingular', { count: stepsCount })}
            </span>
          )}
          {fiche.patronUrl && (
            <span className="bg-emerald-100/80 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded">
              📐 {t('wardrobeUi.templateBadge')}
            </span>
          )}
        </div>

        <CordelButton
          variant="default"
          onClick={() => onSelect(fiche)}
          className="w-full text-xs font-black uppercase tracking-wider py-2 mt-1"
        >
          📖 {t('lutherie.btnConsult')}
        </CordelButton>
      </div>
    </div>
  );
}
