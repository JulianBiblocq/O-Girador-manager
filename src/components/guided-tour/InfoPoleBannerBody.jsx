import React from 'react';

/**
 * Corps de la bannière d'aide contextuelle (`InfoPoleBanner`), extrait pour maintenir
 * `InfoPoleBanner.jsx` largement sous le plafond standard de 220 lignes utiles.
 */
export default function InfoPoleBannerBody({
  bannerDesc,
  hasDoubleView,
  activeSubGuide,
  bannerSteps,
  resolveBilingual,
  t
}) {
  return (
    <>
      <p className="text-xs text-encre-noire/90 font-medium leading-relaxed mb-3">{bannerDesc}</p>

      {hasDoubleView && Array.isArray(activeSubGuide?.sections) && activeSubGuide.sections.length > 0 && (
        <div className="mt-2 pt-2 border-t border-dashed border-cordel-master-dark/15">
          <span className="text-[9px] font-black uppercase tracking-widest text-cordel-master-dark/60 block mb-2">
            {t('poleGuides.tipsHeading')}
          </span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            {activeSubGuide.sections.map((sec, idx) => (
              <div key={idx} className="flex flex-col gap-1 bg-cordel-bg/60 p-2.5 rounded-[4px_6px_3px_5px] border border-encre-noire/15 shadow-xs">
                <h4 className="text-[11.5px] font-black text-cordel-wood flex items-center gap-1.5">{resolveBilingual(sec.heading)}</h4>
                <p className="text-[11px] font-medium leading-snug text-encre-noire/90">{resolveBilingual(sec.text)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {hasDoubleView && Array.isArray(activeSubGuide?.workflowSteps) && activeSubGuide.workflowSteps.length > 0 && (
        <div className="mt-2 pt-2 border-t border-dashed border-cordel-master-dark/15">
          <span className="text-[9px] font-black uppercase tracking-widest text-cordel-master-dark/60 block mb-2">
            {t('poleGuides.workflowHeading')}
          </span>
          <ol className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            {activeSubGuide.workflowSteps.map((ws, idx) => (
              <li key={idx} className="flex items-start gap-2.5 bg-cordel-bg/60 p-2.5 rounded-[4px_6px_3px_5px] border border-encre-noire/15 shadow-xs">
                <span className="w-5 h-5 rounded-full bg-cordel-wood text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                  {ws.step || idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <h4 className="text-[11.5px] font-black text-cordel-wood leading-tight">{resolveBilingual(ws.title)}</h4>
                  <p className="text-[11px] font-medium leading-snug text-encre-noire/90 mt-1">{resolveBilingual(ws.desc)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {hasDoubleView && Array.isArray(activeSubGuide?.videoTutorials) && activeSubGuide.videoTutorials.length > 0 && (
        <div className="mt-3 pt-2.5 border-t border-dashed border-cordel-master-dark/15 flex items-center gap-2 flex-wrap text-xs">
          <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1">
            <span>🎥</span>
            <span>{t('poleGuides.videoTutorialsHeading')}</span>
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {activeSubGuide.videoTutorials.map((tut) => (
              <span key={tut.id} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px_5px_3px_4px] bg-cordel-bg text-cordel-wood border border-encre-noire/25 text-[10px] font-bold shadow-xs select-none">
                <span>▶️</span>
                <span>{resolveBilingual(tut.label)}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {!hasDoubleView && Array.isArray(bannerSteps) && bannerSteps.length > 0 && (
        <div className="mt-2 pt-2 border-t border-dashed border-cordel-master-dark/15">
          <span className="text-[9px] font-black uppercase tracking-widest text-cordel-master-dark/60 block mb-2">
            {t('poleGuides.stepsHeading')}
          </span>
          <ol className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            {bannerSteps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2 bg-cordel-bg/60 p-2 rounded border border-encre-noire/15">
                <span className="w-4 h-4 rounded-full bg-cordel-wood text-white text-[9.5px] font-black flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                  {idx + 1}
                </span>
                <span className="text-[11px] font-medium leading-snug text-encre-noire/90">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  );
}
