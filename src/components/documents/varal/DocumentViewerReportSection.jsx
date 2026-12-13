import React from 'react';
import { useTranslation } from '../../LanguageContext';
import DocumentViewerStatutsSection from './DocumentViewerStatutsSection';

/**
 * Sous-composant extrait de `DocumentViewerModal.jsx` gérant l'affichage
 * des Comptes-rendus de réunion et déléguant les Statuts constitutifs (<= 145 lignes utiles).
 */
export default function DocumentViewerReportSection({ docItem, isReport, isStatuts, targetUrl }) {
  const { t } = useTranslation();

  if (isStatuts && !isReport) {
    return <DocumentViewerStatutsSection docItem={docItem} />;
  }
  if (!isReport) return null;

  const isCaScope = docItem.audience === 'ca' || docItem.portee === 'ca' || (docItem.sousCategorie || '').includes('CA');
  const totalParticipants = (docItem.presents?.length || 0) + (docItem.invitesOuPublicCount || 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 p-2.5 bg-white/70 rounded border border-dashed border-encre-noire/15 flex-wrap">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold text-stone-600">{t('studioVaralUi.reportScopeLabel')}</span>
          <span className={`theme-stamp-badge text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded ${isCaScope ? 'bg-amber-100 text-amber-900 border-amber-600' : 'bg-green-50 text-green-900 border-green-600'}`}>
            {isCaScope ? t('studioVaralUi.reportScopeCa') : t('studioVaralUi.reportScopePublic')}
          </span>
        </div>
        {totalParticipants > 0 && (
          <span className="text-[10px] font-bold text-stone-600">
            {t('studioVaralUi.reportTotalParticipants', { count: totalParticipants })}
          </span>
        )}
      </div>

      {docItem.quorum && (
        <div className="bg-[var(--color-cordel-vert,#2d6a4f)]/10 text-[var(--color-cordel-vert,#2d6a4f)] border border-[var(--color-cordel-vert,#2d6a4f)]/30 px-3 py-2 rounded text-xs font-bold flex items-center gap-2">
          <span>⚖️</span>
          <span><strong>{t('studioVaralUi.quorumLabel')}</strong> {docItem.quorum}</span>
        </div>
      )}

      {totalParticipants > 0 && (
        <div className="bg-white/70 p-3 rounded border border-dashed border-encre-noire/15 flex flex-col gap-1.5 text-xs">
          <span className="text-[8px] font-black uppercase tracking-wider text-cordel-master-dark opacity-75">
            {t('studioVaralUi.reportMeetingParticipantsCount', { count: totalParticipants })}
          </span>
          <div className="flex flex-wrap gap-1 items-center">
            {(docItem.presents || []).map((name, i) => (
              <span key={`${name}-${i}`} className="text-[9px] font-bold px-2 py-0.5 bg-neutral-200/60 rounded">👤 {name}</span>
            ))}
            {(docItem.invitesOuPublicCount || 0) > 0 && (
              <span className="text-[9px] font-bold px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded">
                {t('studioVaralUi.reportGuestsCount', { count: docItem.invitesOuPublicCount })}
              </span>
            )}
          </div>
        </div>
      )}

      {docItem.representes?.length > 0 && (
        <div className="bg-white/70 p-3 rounded border border-dashed border-encre-noire/15 flex flex-col gap-1 text-xs">
          <span className="text-[8px] font-black uppercase tracking-wider text-cordel-master-dark opacity-75">
            {t('studioVaralUi.reportProxiesLabel')}
          </span>
          <div className="flex flex-wrap gap-1">
            {docItem.representes.map((item, i) => (
              <span key={i} className="text-[9px] font-bold px-2 py-0.5 bg-amber-50 border border-amber-300 rounded text-stone-800">📜 {item}</span>
            ))}
          </div>
        </div>
      )}

      {Array.isArray(docItem.ordreDuJour) && docItem.ordreDuJour.length > 0 && (
        <div className="bg-amber-50/70 border border-dashed border-amber-300 p-3 rounded text-xs">
          <span className="text-[9px] font-black uppercase tracking-wider text-cordel-wood block mb-1">
            {t('studioVaralUi.reportAgendaLabel')}
          </span>
          <ul className="list-disc list-inside space-y-0.5 text-stone-700 font-semibold pl-1">
            {docItem.ordreDuJour.map((odj, i) => <li key={i}>{odj}</li>)}
          </ul>
        </div>
      )}

      {docItem.resolutions?.length > 0 && (
        <div className="bg-white p-4 rounded border-2 border-[var(--color-cordel-vert,#2d6a4f)] shadow-xs flex flex-col gap-2.5">
          <span className="text-[10px] font-black uppercase tracking-wider text-[var(--color-cordel-vert,#2d6a4f)] flex items-center gap-1.5 border-b border-dashed border-[var(--color-cordel-vert,#2d6a4f)]/30 pb-1.5">
            <span>🗳️</span> {t('studioVaralUi.reportResolutionsHeading')}
          </span>
          <div className="flex flex-col gap-2">
            {docItem.resolutions.map((res, i) => (
              <div key={i} className="flex items-center justify-between gap-2 p-2 bg-neutral-50 rounded border border-encre-noire/10 text-xs">
                <span className="font-bold text-encre-noire">✓ {res.titre}</span>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--color-cordel-vert,#2d6a4f)] text-white shrink-0">
                  {res.vote || t('studioVaralUi.reportAdoptedFallback')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {docItem.points?.length > 0 && (
        <div className="flex flex-col gap-3">
          {docItem.points.map((p, idx) => (
            <div key={p.id || idx} className="p-3.5 bg-white border border-encre-noire/20 rounded shadow-xs flex flex-col gap-1.5 text-xs">
              <span className="font-extrabold text-cordel-wood border-b border-dashed border-encre-noire/10 pb-1">📌 {p.titre}</span>
              <p className="opacity-90 leading-relaxed font-semibold italic whitespace-pre-wrap pl-2 text-encre-noire">
                {p.notesCR || t('studioVaralUi.reportNoNoteForPoint')}
              </p>
            </div>
          ))}
        </div>
      )}

      {docItem.texte && !docItem.points?.length && (
        <div className="p-4 bg-white border border-encre-noire/20 rounded shadow-xs text-xs whitespace-pre-wrap leading-relaxed italic font-semibold text-encre-noire">
          {docItem.texte}
        </div>
      )}

      {targetUrl && targetUrl.toLowerCase().includes('.pdf') && (
        <div className="mt-2 flex flex-col gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
            {t('studioVaralUi.reportOfficialPdfAttached')}
          </span>
          <div className="w-full flex-1 flex flex-col min-h-[50dvh] rounded border-2 border-encre-noire shadow-[2px_2px_0px_0px_#181716] overflow-hidden bg-white">
            <iframe src={`${targetUrl}#toolbar=1&navpanes=0`} title={docItem.titre} className="w-full h-full flex-1 border-0 min-h-[50dvh]" />
          </div>
        </div>
      )}
    </div>
  );
}
