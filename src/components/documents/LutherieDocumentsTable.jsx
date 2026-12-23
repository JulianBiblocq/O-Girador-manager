import React, { useState, useMemo } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import DocumentUploadForm from '../DocumentUploadForm';
import { useTranslation } from '../LanguageContext';
import LutherieCommunityShareButton from './LutherieCommunityShareButton';
import { filterLutherieDocuments, resolveLutherieRowMeta } from './lutherieDocumentsFilterUtils';

/**
 * Vue et tableau unique du Pôle Lutherie (varal-lutherie) : "Fiches & Tutoriels de Lutherie"
 * Colonnes : Modèle d'instrument, Étape / Chapitre, Auteur, Actions (Consulter, Éditer, Supprimer).
 */
export default function LutherieDocumentsTable({
  documents = [],
  groupId,
  categories = [],
  canWrite = false,
  onSelectDoc,
  onDeleteDoc,
  onToggleViewMode
}) {
  const { t } = useTranslation();
  const [isAdding, setIsAdding] = useState(false);
  const [docUnderEdit, setDocUnderEdit] = useState(null);

  const lutherieDocs = useMemo(() => filterLutherieDocuments(documents), [documents]);

  const handleStartAdd = () => {
    setDocUnderEdit(null);
    setIsAdding(true);
  };

  const handleStartEdit = (docItem) => {
    setDocUnderEdit(docItem);
    setIsAdding(true);
  };

  return (
    <div className="flex flex-col gap-4 text-left select-none w-full max-w-none">
      {/* En-tête du tableau et barre d'actions */}
      <div className="flex items-center justify-between gap-3 border-b-2 border-dashed border-cordel-master-dark/30 pb-2 flex-wrap">
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            <span>🪓</span>
            <span>{t('lutherie.tutorialsTitle', { count: lutherieDocs.length })}</span>
          </h3>
          <p className="text-[10px] text-cordel-master-dark/70">
            {t('lutherie.tutorialsSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onToggleViewMode && (
            <button
              type="button"
              onClick={onToggleViewMode}
              className="px-2.5 py-1 text-[9.5px] font-black uppercase tracking-wider rounded border border-cordel-master-dark/30 bg-cordel-bg hover:bg-white text-encre-noire cursor-pointer transition-all shadow-2xs"
            >
              🪢 {t('lutherie.btnVaralView')}
            </button>
          )}

          {canWrite && !isAdding && (
            <CordelButton
              variant="ocre"
              useExtremeBorder={true}
              onClick={handleStartAdd}
              className="text-[10px] px-3 py-1 font-black uppercase tracking-wider"
            >
              {t('lutherie.btnNewTutorial')}
            </CordelButton>
          )}
        </div>
      </div>

      {/* Formulaire d'ajout / modification */}
      {isAdding && (
        <div className="flex flex-col gap-2">
          <div className="flex justify-start">
            <button
              type="button"
              onClick={() => { setIsAdding(false); setDocUnderEdit(null); }}
              className="text-[10px] font-black uppercase text-cordel-wood hover:underline cursor-pointer"
            >
              ⬅️ {t('lutherie.btnCancelAndReturnLutherie')}
            </button>
          </div>
          <DocumentUploadForm
            groupId={groupId}
            varalCategories={categories}
            documentToEdit={docUnderEdit}
            initialCategoryId="TutosFabrication"
            lockCategory={true}
            onClose={() => { setIsAdding(false); setDocUnderEdit(null); }}
          />
        </div>
      )}

      {/* Tableau unique Lutherie */}
      {!isAdding && (
        <CordelCard variant="default" useExtremeBorder={false} className="p-4 flex flex-col gap-3">
          {lutherieDocs.length === 0 ? (
            <div className="text-center py-8 text-xs font-bold text-cordel-master-dark/60">
              {t('studioVaralUi.lutherieEmptyTable')}
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="min-w-full divide-y divide-cordel-master-dark/15 text-xs text-left">
                <thead>
                  <tr className="bg-cordel-master-dark/5 text-[9px] font-black uppercase tracking-wider text-cordel-master-dark">
                    <th className="px-3 py-2">{t('lutherie.thInstrumentModel')}</th>
                    <th className="px-3 py-2">{t('lutherie.thStepChapter')}</th>
                    <th className="px-3 py-2">{t('lutherie.thAuthor')}</th>
                    <th className="px-3 py-2 text-right">{t('common.actions') || "Actions"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cordel-master-dark/10 font-semibold">
                  {lutherieDocs.map((docItem) => {
                    const { instrumentName, etape, auteur, isVirtual } = resolveLutherieRowMeta(docItem, t);

                    return (
                      <tr key={docItem.id} className="hover:bg-cordel-bg/40 transition-colors">
                        <td className="px-3 py-2 font-bold text-encre-noire flex items-center gap-2">
                          <span className="text-sm">🪓</span>
                          <button
                            type="button"
                            onClick={() => onSelectDoc && onSelectDoc(docItem)}
                            className="text-left font-bold hover:underline hover:text-cordel-wood truncate max-w-xs cursor-pointer"
                          >
                            {instrumentName}
                          </button>
                        </td>
                        <td className="px-3 py-2 text-[10.5px] text-cordel-master-dark whitespace-nowrap">
                          {etape}
                        </td>
                        <td className="px-3 py-2 text-[10px] text-encre-noire/70 whitespace-nowrap">
                          {auteur}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectDoc && onSelectDoc(docItem)}
                            className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-cordel-bg border border-encre-noire shadow-2xs hover:bg-white cursor-pointer"
                            title={t('lutherie.btnConsult')}
                          >
                            👁️ {t('lutherie.btnConsult')}
                          </button>
                          {canWrite && !isVirtual && (
                            <>
                              <LutherieCommunityShareButton docItem={docItem} groupId={groupId} compact={true} />
                              <button
                                type="button"
                                onClick={() => handleStartEdit(docItem)}
                                className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-amber-100 border border-amber-900 shadow-2xs hover:bg-amber-200 cursor-pointer"
                                title={t('lutherie.btnEditTutorial')}
                              >
                                ✏️ {t('lutherie.btnEditTutorial')}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteDoc && onDeleteDoc(docItem)}
                                className="px-2 py-0.5 text-[9px] font-black uppercase rounded bg-red-100 text-red-900 border border-red-900 shadow-2xs hover:bg-red-200 cursor-pointer"
                                title={t('studioVaralUi.deleteSheetTitle')}
                              >
                                🗑️
                              </button>
                            </>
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
      )}
    </div>
  );
}
