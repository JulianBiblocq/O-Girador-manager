import React, { useState, useMemo } from 'react';
import CordelButton from '../CordelButton';
import DocumentUploadForm from '../DocumentUploadForm';
import ReunionViewModal from '../ReunionViewModal';
import DocumentViewerModal from '../documents/DocumentViewerModal';
import StatutDocumentsTable from './StatutDocumentsTable';
import ReunionsPvTable from './ReunionsPvTable';
import useVaralData, { isAdministrativeDoc } from '../../hooks/useVaralData';
import { useTranslation } from '../LanguageContext';

/**
 * Vue Secrétariat avec 2 tableaux étanches :
 * - TABLEAU A : Documents administratifs permanents (Statuts, RI, RIB, Assurance).
 * - TABLEAU B : Comptes-rendus & Procès-Verbaux de réunions.
 */
export default function SecretariatDocumentsView({
  groupId,
  poleId = 'secretariat',
  role,
  isSystemAdmin,
  canWrite = false,
  user,
  profileData,
  userTags
}) {
  const { t } = useTranslation();
  const [activeFilter, setActiveFilter] = useState('both');
  const [isAdding, setIsAdding] = useState(false);
  const [documentToEdit, setDocumentToEdit] = useState(null);
  const [selectedDocumentView, setSelectedDocumentView] = useState(null);
  const [selectedReunion, setSelectedReunion] = useState(null);

  const { documents, reunions, loading, handleDelete, varalCategories, varalNotice, clearVaralNotice } = useVaralData({
    groupId,
    poleId,
    userTags,
    profileData,
    role,
    isSystemAdmin,
    canWrite
  });

  // TABLEAU A : Documents administratifs permanents (exclut strictement les CR / PV)
  const statutDocs = useMemo(() => (
    documents.filter((d) => {
      if (['Toadas', 'Culture', 'TutosFabrication', 'PhotosPrestations', 'Costumerie', 'PatronsCostumes', 'ComptesRendus'].includes(d.categoryId)) return false;
      if (d.categorie === 'ComptesRendus') return false;
      if (['song', 'culture_fiche', 'fabrication_booklet', 'instrument_model', 'report', 'reunion', 'reunion_pv'].includes(d.type)) return false;
      if (['report', 'reunion', 'reunion_pv'].includes(d.typeDoc) || d.reunionData) return false;
      return d.categoryId === 'Administratif' || d.categorie === 'Administratif' || isAdministrativeDoc(d) || d.typeDoc === 'statuts';
    })
  ), [documents]);

  // TABLEAU B : Comptes-rendus & Procès-Verbaux de réunions (rattachement du document Varal si publié)
  const sortedReunions = useMemo(() => {
    const linkedDocIds = new Set();
    const agendaReunions = (reunions || []).map((r) => {
      const linkedDoc = documents.find((d) => d.eventId === r.id && (d.type === 'report' || d.categorie === 'ComptesRendus')) || null;
      if (linkedDoc) linkedDocIds.add(linkedDoc.id);
      return {
        id: r.id,
        titre: r.titre || t('lot2.secretariatUi.untitledMeeting'),
        date: r.date,
        lieu: r.lieu,
        compteRenduStatus: r.compteRenduStatus || 'publie',
        compteRenduPdfUrl: r.compteRenduPdfUrl || r.compteRenduUrl || r.fileUrl || linkedDoc?.fileUrl || null,
        rawReunion: r,
        rawDoc: linkedDoc
      };
    });

    const docReunions = documents
      .filter((d) => !linkedDocIds.has(d.id) && (d.categoryId === 'ComptesRendus' || d.categorie === 'ComptesRendus' || d.type === 'report' || d.type === 'reunion_pv' || d.typeDoc === 'reunion') && !d.reunionData)
      .map((d) => ({
        id: d.id,
        titre: d.titre || t('lot2.secretariatUi.untitledMeeting'),
        date: d.date || d.dateAjout || d.createdAt,
        lieu: d.lieu || null,
        compteRenduStatus: 'publie',
        compteRenduPdfUrl: d.fileUrl || null,
        rawDoc: d
      }));

    return [...agendaReunions, ...docReunions].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [reunions, documents, t]);

  if (loading) {
    return (
      <div className="py-12 text-center text-xs font-black uppercase tracking-widest text-cordel-wood animate-pulse">
        ⏳ {t('lot2.secretariatUi.loadingRegistry')}
      </div>
    );
  }

  const filterTabs = [
    { id: 'both', label: `📋 ${t('secretariatDocs.tabBothTables')}` },
    { id: 'statuts', label: `🏛️ ${t('secretariatDocs.tabPermanentDocsWithCount', { count: statutDocs.length })}` },
    { id: 'reunions', label: `📜 ${t('secretariatDocs.tabMeetingsReportsWithCount', { count: sortedReunions.length })}` }
  ];

  return (
    <div className="flex flex-col gap-6 text-left select-none w-full max-w-none">
      {varalNotice?.text && (
        <div className="p-2.5 rounded border border-[var(--color-cordel-rouge)] bg-red-50 text-xs font-bold text-[var(--color-cordel-rouge)] flex items-center justify-between gap-2">
          <span>⚠️ {varalNotice.text}</span>
          <button type="button" onClick={clearVaralNotice} className="text-xs font-black px-1 cursor-pointer">✕</button>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 border-b-2 border-dashed border-cordel-master-dark/30 pb-2 flex-wrap w-full">
        <div className="flex items-center gap-1.5 flex-wrap">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`px-3 py-1 text-xs font-black uppercase tracking-wider rounded border transition-all cursor-pointer ${
                activeFilter === tab.id
                  ? 'theme-bg-ocre text-encre-noire border-encre-noire shadow-2xs font-extrabold'
                  : 'bg-cordel-bg text-encre-noire/70 border-encre-noire/30 hover:border-encre-noire'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {canWrite && !isAdding && (
          <CordelButton
            variant="ocre"
            useExtremeBorder={true}
            onClick={() => { setIsAdding(true); setDocumentToEdit(null); }}
            className="text-[10px] px-3 py-1 font-black uppercase tracking-wider shrink-0"
          >
            {t('secretariatDocs.btnUploadOfficialDoc')}
          </CordelButton>
        )}
      </div>

      {isAdding && (
        <div className="flex flex-col gap-2 w-full">
          <div className="flex justify-start">
            <button
              type="button"
              onClick={() => { setIsAdding(false); setDocumentToEdit(null); }}
              className="text-[10px] font-black uppercase text-cordel-wood hover:underline cursor-pointer"
            >
              ⬅️ {t('lot2.secretariatUi.backToTables')}
            </button>
          </div>
          <DocumentUploadForm
            groupId={groupId}
            varalCategories={varalCategories}
            documentToEdit={documentToEdit}
            initialCategoryId="Administratif"
            lockCategory={false}
            onClose={() => { setIsAdding(false); setDocumentToEdit(null); }}
          />
        </div>
      )}

      {!isAdding && (
        <div className={activeFilter === 'both' ? 'grid grid-cols-1 xl:grid-cols-2 gap-6 items-start w-full' : 'flex flex-col gap-6 w-full'}>
          {(activeFilter === 'both' || activeFilter === 'statuts') && (
            <div data-tour="sec-docs-permanent-table" className="flex flex-col gap-2 min-w-0 w-full">
              <div className="flex items-center justify-between border-b border-dashed border-cordel-master-dark/20 pb-1 gap-2 flex-wrap">
                <h3 className="text-xs font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
                  <span>🏛️</span>
                  <span>{t('secretariatDocs.tableATitle', { count: statutDocs.length })}</span>
                </h3>
                <span className="text-[9.5px] italic text-encre-noire/60">{t('secretariatDocs.tableASubtitle')}</span>
              </div>
              <StatutDocumentsTable
                docs={statutDocs}
                canWrite={canWrite}
                onViewDoc={(doc) => setSelectedDocumentView(doc)}
                onEditDoc={(doc) => { setDocumentToEdit(doc); setIsAdding(true); }}
                onDeleteDoc={(doc) => handleDelete(doc)}
              />
            </div>
          )}

          {(activeFilter === 'both' || activeFilter === 'reunions') && (
            <div data-tour="sec-docs-reunions-table" className="flex flex-col gap-2 min-w-0 w-full">
              <div className="flex items-center justify-between border-b border-dashed border-cordel-master-dark/20 pb-1 gap-2 flex-wrap">
                <h3 className="text-xs font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
                  <span>📜</span>
                  <span>{t('secretariatDocs.tableBTitle', { count: sortedReunions.length })}</span>
                </h3>
                <span className="text-[9.5px] italic text-encre-noire/60">{t('secretariatDocs.tableBSubtitle')}</span>
              </div>
              <ReunionsPvTable
                reunions={sortedReunions}
                canDelete={canWrite}
                onOpenPv={(reunion) => setSelectedReunion(reunion.rawReunion || reunion)}
                onDeleteReunion={(reunion) => { if (reunion.rawDoc) handleDelete(reunion.rawDoc); }}
              />
            </div>
          )}
        </div>
      )}

      {selectedReunion && (
        <ReunionViewModal event={selectedReunion} user={user} profileData={profileData} onClose={() => setSelectedReunion(null)} />
      )}
      {selectedDocumentView && (
        <DocumentViewerModal document={selectedDocumentView} onClose={() => setSelectedDocumentView(null)} />
      )}
    </div>
  );
}
