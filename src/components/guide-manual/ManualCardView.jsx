import React, { useState, useEffect } from 'react';
import { toGuideLocale } from '../../data/guide';

function resolveLevelBadge(level, t) {
  switch (level) {
    case 'mestre': return { label: t('guideManual.levelMestre'), cls: 'bg-[#8b2a1a] text-white' };
    case 'visitor': return { label: t('guideManual.levelVisitor'), cls: 'bg-[#2d6a4f] text-white' };
    case 'comms': return { label: t('guideManual.levelComms'), cls: 'bg-[#c05621] text-white' };
    default: return { label: t('guideManual.levelMember'), cls: 'bg-[#2d6a4f] text-white' };
  }
}

/**
 * Carte détaillée d'une fiche du Manuel Interactif (`or-01..16` ou `mo-01..12`).
 * Affiche exclusivement la ressource Mode Clair (`card.media.urlLight`) avec repli propre sur erreur.
 */
export default function ManualCardView({ card, locale = 'fr', t }) {
  const [mediaFailed, setMediaFailed] = useState(false);
  const lang = toGuideLocale(locale);
  const media = card?.media;
  const mediaUrl = media?.urlLight || '';

  useEffect(() => {
    setMediaFailed(false);
  }, [card?.id, mediaUrl]);

  if (!card) return null;

  const badge = resolveLevelBadge(card.level, t);
  const title = card.title?.[lang] || card.title?.fr || card.id;
  const goal = card.goal?.[lang] || card.goal?.fr || '';
  const context = card.context?.[lang] || card.context?.fr || '';
  const steps = card.steps?.[lang] || card.steps?.fr || [];
  const tip = card.tip?.[lang] || card.tip?.fr || '';
  const alt = media?.alt?.[lang] || media?.alt?.fr || title;

  return (
    <article
      id={`guide-card-${card.id}`}
      className="bg-white border-2 border-encre-noire rounded-[8px_12px_7px_10px] shadow-[3px_3px_0px_0px_#181716] overflow-hidden flex flex-col text-left"
    >
      <div className="p-4 border-b border-dashed border-cordel-master-dark/25 bg-[#faf4e6] flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-2 py-0.5 rounded bg-encre-noire text-white text-[10px] font-mono font-black tracking-wider">
            {card.code}
          </span>
          <span className={`px-2 py-0.5 rounded text-[9.5px] font-black uppercase tracking-wider ${badge.cls}`}>
            {badge.label}
          </span>
          {card.shortcut && (
            <span className="px-2 py-0.5 rounded bg-white border border-encre-noire/30 text-[9.5px] font-mono font-bold text-encre-noire">
              ⌨ {card.shortcut[lang] || card.shortcut.fr}
            </span>
          )}
          {card.bridgeId && (
            <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-600/40 text-amber-950 text-[9.5px] font-bold">
              🔗 {t('guideManual.bridgeBadge', { id: card.bridgeId })}
            </span>
          )}
        </div>
        <h4 className="text-sm sm:text-base font-black text-encre-noire leading-snug">
          {title}
        </h4>
      </div>

      <div className="w-full bg-[#f4ecd8] border-b border-encre-noire/15">
        {mediaUrl && !mediaFailed ? (
          media.kind === 'video' ? (
            <video
              key={mediaUrl}
              src={mediaUrl}
              controls
              muted
              playsInline
              preload="metadata"
              aria-label={alt}
              onError={() => setMediaFailed(true)}
              className="w-full aspect-video object-cover bg-stone-900 block"
            />
          ) : (
            <img
              key={mediaUrl}
              src={mediaUrl}
              alt={alt}
              loading="lazy"
              onError={() => setMediaFailed(true)}
              className="w-full aspect-video object-cover object-top block"
            />
          )
        ) : (
          <div className="w-full aspect-[16/7] min-h-[120px] p-4 flex flex-col items-center justify-center text-center gap-1.5 bg-[#f4ecd8] border-y border-dashed border-cordel-master-dark/25">
            <span className="text-2xl">{media?.kind === 'video' ? '🎬' : '🖼️'}</span>
            <p className="text-xs font-black uppercase tracking-wider text-cordel-wood">
              {card.code} — {t('guideManual.mediaPendingTitle')}
            </p>
            <p className="text-[11px] text-encre-noire/75 max-w-md leading-snug">{alt}</p>
            <p className="text-[10px] font-mono text-encre-noire/50">
              {t('guideManual.mediaPendingHint', { path: mediaUrl })}
            </p>
          </div>
        )}
      </div>

      <div className="p-4 flex flex-col gap-3 text-xs leading-relaxed text-encre-noire">
        {goal && (
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood block">
              🎯 {t('guideManual.goalLabel')}
            </span>
            <p className="font-bold mt-0.5">{goal}</p>
          </div>
        )}

        {context && (
          <div className="p-2.5 rounded bg-[#faf4e6] border border-encre-noire/15 text-[11.5px] text-encre-noire/85">
            <span className="font-black uppercase text-[9.5px] tracking-wider text-encre-noire/70 mr-1.5">
              {t('guideManual.contextLabel')} :
            </span>
            {context}
          </div>
        )}

        {steps.length > 0 && (
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-encre-noire/70 block mb-1.5">
              ✅ {t('guideManual.stepsLabel')}
            </span>
            <ol className="flex flex-col gap-1.5 pl-0 list-none">
              {steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#2d6a4f] text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="text-[11.5px] text-encre-noire/90">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {tip && (
          <div className="p-2.5 rounded bg-amber-50 border-l-4 border-[#c05621] text-[11.5px] text-amber-950">
            <strong className="uppercase text-[10px] tracking-wider mr-1.5">
              💡 {t('guideManual.tipLabel')} :
            </strong>
            {tip}
          </div>
        )}
      </div>
    </article>
  );
}
