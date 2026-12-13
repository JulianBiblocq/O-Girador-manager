import React from 'react';
import CordelCard from '../CordelCard';
import { useTranslation } from '../LanguageContext';

/**
 * Volet 2 : Tableau des procès-verbaux et comptes-rendus de réunions classés par date décroissante.
 */
export default function ReunionsPvTable({
  reunions = [],
  canDelete = false,
  onOpenPv,
  onDeleteReunion
}) {
  const { t } = useTranslation();

  return (
    <CordelCard variant="default" useExtremeBorder={false} className="p-4 flex flex-col gap-3">
      {reunions.length === 0 ? (
        <div className="text-center py-8 text-xs font-bold text-cordel-master-dark/60">
          {t('lot2.secretariatUi.noReunionsPv')}
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <table className="min-w-full divide-y divide-cordel-master-dark/15 text-xs text-left">
            <thead>
              <tr className="bg-cordel-master-dark/5 text-[9px] font-black uppercase tracking-wider text-cordel-master-dark">
                <th className="px-3 py-2">{t('secretariatDocs.thMeetingTitle')}</th>
                <th className="px-3 py-2">{t('secretariatDocs.thMeetingHeldDate')}</th>
                <th className="px-3 py-2">{t('secretariatDocs.thMeetingStatus')}</th>
                <th className="px-3 py-2 text-right">{t('secretariatDocs.thActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cordel-master-dark/10 font-semibold">
              {reunions.map((reunion) => {
                const isPublished = reunion.compteRenduStatus === 'publie';
                const hasPdf = Boolean(reunion.compteRenduPdfUrl || reunion.fileUrl);

                return (
                  <tr key={reunion.id} className="hover:bg-cordel-bg/40 transition-colors">
                    <td className="px-3 py-2 text-encre-noire">
                      <span className="font-bold">{reunion.titre || t('lot2.secretariatUi.untitledMeeting')}</span>
                      {reunion.lieu && <span className="text-[10px] text-encre-noire/60 block">📍 {reunion.lieu}</span>}
                    </td>
                    <td className="px-3 py-2 font-bold text-encre-noire whitespace-nowrap">
                      {reunion.date ? new Date(reunion.date).toLocaleDateString('fr-FR') : t('lot2.secretariatUi.unknownDate')}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 text-[8.5px] font-black uppercase rounded-full border ${
                          isPublished
                            ? 'bg-[var(--color-cordel-vert)]/15 text-[var(--color-cordel-vert)] border-[var(--color-cordel-vert)]/40'
                            : 'bg-amber-100 text-amber-900 border-amber-800/40'
                        }`}
                      >
                        {isPublished ? t('lot2.secretariatUi.statusValidated') : t('lot2.secretariatUi.statusDrafting')}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenPv(reunion)}
                        className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-cordel-bg border border-encre-noire shadow-2xs hover:bg-white cursor-pointer"
                        title={t('lot2.secretariatUi.openInAppTitle')}
                      >
                        📜 {t('secretariatDocs.btnPreview')}
                      </button>
                      {hasPdf && (
                        <button
                          type="button"
                          onClick={() => window.open(reunion.compteRenduPdfUrl || reunion.fileUrl, '_blank', 'noopener,noreferrer')}
                          className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-amber-100 text-amber-950 border border-amber-800/50 shadow-2xs hover:bg-amber-200 cursor-pointer"
                          title={t('lot2.secretariatUi.downloadPdfTitle')}
                        >
                          ⬇️ {t('secretariatDocs.btnPdf')}
                        </button>
                      )}
                      {canDelete && onDeleteReunion && Boolean(reunion.rawDoc) && (
                        <button
                          type="button"
                          onClick={() => onDeleteReunion(reunion)}
                          className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-red-100 text-red-900 border border-red-900 shadow-2xs hover:bg-red-200 cursor-pointer"
                          title={t('lot2.secretariatUi.deletePvTitle')}
                        >
                          🗑️
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </CordelCard>
  );
}
