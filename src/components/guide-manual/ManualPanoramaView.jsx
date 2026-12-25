import React from 'react';
import { toGuideLocale } from '../../data/guide';

const PILLAR_ICONS = {
  layers: '🗂️',
  disc: '🥁',
  gauge: '🎯',
  book: '🔗'
};

/**
 * Vue Panorama du Manuel Interactif (promesse, 4 piliers, 2 parcours et raccourcis pôles).
 */
export default function ManualPanoramaView({ panorama, poles = [], onSelectPole, locale = 'fr', t }) {
  const lang = toGuideLocale(locale);
  if (!panorama) return null;

  const contentPoles = poles.filter((p) => p.id !== 'panorama' && p.cards.length > 0);

  return (
    <div className="flex flex-col gap-5 text-left">
      <section className="p-4 sm:p-5 rounded-[8px_12px_7px_10px] border-2 border-encre-noire bg-[#faf4e6] shadow-[3px_3px_0px_0px_#181716]">
        <p className="text-xs sm:text-sm font-bold text-encre-noire leading-relaxed">
          {panorama.promise?.[lang] || panorama.promise?.fr}
        </p>
      </section>

      <section className="flex flex-col gap-2.5">
        <h4 className="text-[11px] font-black uppercase tracking-wider text-cordel-wood">
          {t('guideManual.pillarsHeading')}
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(panorama.pillars || []).map((pillar) => (
            <div
              key={pillar.id}
              className="p-3.5 rounded-[6px_9px_6px_8px] border-2 border-encre-noire/30 bg-white shadow-[2px_2px_0px_0px_#181716] flex flex-col gap-1"
            >
              <div className="flex items-center gap-2 font-black text-xs text-encre-noire">
                <span className="text-base">{PILLAR_ICONS[pillar.icon] || '📌'}</span>
                <span>{pillar.title?.[lang] || pillar.title?.fr}</span>
              </div>
              <p className="text-[11.5px] text-encre-noire/80 leading-snug">
                {pillar.description?.[lang] || pillar.description?.fr}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2.5">
        <h4 className="text-[11px] font-black uppercase tracking-wider text-cordel-wood">
          {t('guideManual.tracksHeading')}
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(panorama.tracks || []).map((track) => (
            <div
              key={track.id}
              className="p-3.5 rounded-[6px_9px_6px_8px] border-2 border-encre-noire bg-white shadow-[2px_2px_0px_0px_#181716] flex flex-col gap-2"
            >
              <span className="self-start px-2 py-0.5 rounded bg-[#2d6a4f] text-white text-[9.5px] font-black uppercase tracking-wider">
                {track.badge?.[lang] || track.badge?.fr}
              </span>
              <h5 className="text-xs font-black text-encre-noire">
                {track.title?.[lang] || track.title?.fr}
              </h5>
              <ul className="flex flex-col gap-1 text-[11px] text-encre-noire/85 list-disc pl-4">
                {(track.points?.[lang] || track.points?.fr || []).map((pt, idx) => (
                  <li key={idx}>{pt}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2.5">
        <h4 className="text-[11px] font-black uppercase tracking-wider text-cordel-wood">
          {t('guideManual.explorePolesHeading')}
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {contentPoles.map((pole) => (
            <button
              key={pole.id}
              type="button"
              onClick={() => onSelectPole(pole.id)}
              className="p-3 rounded-[6px_8px_5px_7px] border-2 border-encre-noire bg-[#faf4e6] hover:bg-white shadow-[2px_2px_0px_0px_#181716] text-left cursor-pointer transition-all flex flex-col gap-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono font-black px-1.5 py-0.5 rounded bg-encre-noire text-white">
                  {pole.num}
                </span>
                <span className="text-[10px] font-bold text-cordel-wood">
                  {t('guideManual.cardsCount', { count: pole.cards.length })}
                </span>
              </div>
              <span className="text-xs font-black text-encre-noire leading-tight">
                {pole.title?.[lang] || pole.title?.fr}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
