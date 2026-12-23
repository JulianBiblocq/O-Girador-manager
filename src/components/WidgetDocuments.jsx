import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import CordelCard from './CordelCard';
import DocumentUploadForm from './DocumentUploadForm';
import SongCard from './SongCard';
import CultureCard from './CultureCard';
import FabricationCard from './FabricationCard';
import InstrumentModelCard from './InstrumentModelCard';
import PrintConfigModal from './PrintConfigModal';
import ReunionViewModal from './ReunionViewModal';
import DocumentViewerModal from './documents/DocumentViewerModal';
import VaralCategoryRope from './documents/varal/VaralCategoryRope';
import VaralCategoryEditModal from './documents/varal/VaralCategoryEditModal';
import VaralHeaderBar from './documents/varal/VaralHeaderBar';
import { filterVaralCategoriesWithHiddenToggle, resolveVaralCanWrite } from '../utils/varalVisibilityUtils';
import { sortProjectRopeDocuments } from '../utils/projectVaralUtils';
import DocStatusSelector from './documents/varal/DocStatusSelector';
import { resolveLiveVaralDocument } from '../utils/resolveLiveVaralDoc';
import SecretariatDocumentsView from './secretariat/SecretariatDocumentsView';
import WorkshopDocumentsTable from './documents/WorkshopDocumentsTable';
import PedagogyDocumentsView from './pedagogy/PedagogyDocumentsView';
import LutherieDocumentsTable from './documents/LutherieDocumentsTable';
import CostumerieDocumentsTable from './documents/CostumerieDocumentsTable';
import useVaralData, { DEFAULT_VARAL_CATEGORIES, DEFAULT_POLE_ROPES } from '../hooks/useVaralData';
import { isWorkshopVirtualDoc } from '../utils/workshopProjectionUtils';
import { useTranslation } from './LanguageContext';
import useHardwareBack from '../hooks/useHardwareBack';
import { useViewSimulator } from '../context/ViewSimulatorContext';

// Réexport des constantes pour garantir une compatibilité descendante absolue
export { DEFAULT_VARAL_CATEGORIES, DEFAULT_POLE_ROPES };

/**
 * Composant d'orchestration principal du Varal de documents Cordel.
 * Coordonne les flux de données (via useVaralData), l'affichage des cordes
 * de catégories et l'ouverture étanche des différentes modales de consultation.
 */
export default function WidgetDocuments(props) {
  const {
    role,
    isSystemAdmin,
    groupId,
    user,
    profileData,
    poleId = null,
    userTags = null,
    canWrite = false,
    onNavigateToView = null
  } = props;

  const { isSimulating, effectiveProfile, effectiveUserTags } = useViewSimulator();
  const activeProfile = isSimulating && effectiveProfile ? effectiveProfile : profileData;
  const activeRole = isSimulating && effectiveProfile ? (effectiveProfile.role || 'membre') : role;
  const activeIsSystemAdmin = isSimulating && effectiveProfile ? Boolean(effectiveProfile.isSystemAdmin) : isSystemAdmin;
  const activeUserTags = isSimulating && effectiveUserTags ? effectiveUserTags : userTags;
  const activeCanWrite = resolveVaralCanWrite({ user, profileData, activeProfile, canWrite, isSimulating });

  // Redirection immédiate vers la vue en liste sobre à 2 volets pour le Secrétariat et la Gouvernance
  if (poleId === 'secretariat' || poleId === 'gouvernance') {
    return (
      <SecretariatDocumentsView
        groupId={groupId}
        poleId={poleId}
        role={activeRole}
        isSystemAdmin={activeIsSystemAdmin}
        canWrite={activeCanWrite}
        user={user}
        profileData={activeProfile}
        userTags={activeUserTags}
        onNavigateToView={onNavigateToView}
      />
    );
  }

  return (
    <VaralWidgetContent
      {...props}
      activeProfile={activeProfile}
      activeRole={activeRole}
      activeIsSystemAdmin={activeIsSystemAdmin}
      activeUserTags={activeUserTags}
      activeCanWrite={activeCanWrite}
    />
  );
}

/**
 * Contenu principal du Varal Cordel avec tous ses hooks et états locaux.
 */
function VaralWidgetContent({
  groupId,
  user,
  profileData,
  poleId = null,
  onNavigateToView = null,
  activeProfile,
  activeRole,
  activeIsSystemAdmin,
  activeUserTags,
  activeCanWrite = false,
  targetEventId = null
}) {
  const { t } = useTranslation();

  // Consommation du custom hook centralisant les flux Firestore et les mutations du Varal
  const {
    varalCategories,
    loading,
    isAuthorized,
    newestDocumentId,
    weeklyCultureDocId,
    isWeeklyManuallyPinned,
    groupedDocs,
    visibleCategories,
    canDepositOnCategory,
    canManageDoc,
    handleDelete,
    handleMoveLeft,
    handleMoveRight,
    handleToggleHidden,
    handleSetDocStatus,
    handleTogglePinWeeklyCultureDoc,
    isManagementView,
    canSeeHidden,
    saveCategory,
    deleteCategory,
    getDocType,
    allEventsMap
  } = useVaralData({
    groupId,
    poleId,
    userTags: activeUserTags,
    profileData: activeProfile,
    role: activeRole,
    isSystemAdmin: activeIsSystemAdmin,
    canWrite: activeCanWrite,
    user
  });

  const [showHiddenCords, setShowHiddenCords] = useState(false);

  // Filtrage des cordes : masque par défaut les cordes vides ou désactivées même pour l'admin
  const { displayedCategories, hiddenCordsCount } = useMemo(
    () =>
      filterVaralCategoriesWithHiddenToggle({
        visibleCategories,
        groupedDocs,
        allEventsMap,
        targetEventId,
        isAuthorized,
        showHiddenCords
      }),
    [visibleCategories, groupedDocs, allEventsMap, targetEventId, isAuthorized, showHiddenCords]
  );

  // États locaux de navigation et formulaires d'ajout / édition
  const isWorkshopPole = ['lutherie', 'costumerie', 'pedagogie'].includes(poleId);
  const [workshopViewMode, setWorkshopViewMode] = useState('table'); // 'table' | 'rope'
  const [isAdding, setIsAdding] = useState(false);
  const [initialSharedData, setInitialSharedData] = useState(null);
  const [selectedCategoryForAdd, setSelectedCategoryForAdd] = useState(null);
  const [documentToEdit, setDocumentToEdit] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);

  useEffect(() => {
    const consumePendingVaral = (payload) => {
      if (!payload) return;
      setInitialSharedData(payload);
      if (payload.categoryId) {
        setSelectedCategoryForAdd({ id: payload.categoryId, nom: payload.categoryNom || payload.categoryId });
      } else {
        setSelectedCategoryForAdd(null);
      }
      setDocumentToEdit(null);
      setIsAdding(true);
      if (typeof window !== 'undefined') delete window.__ogPendingVaralShare;
    };
    if (typeof window !== 'undefined' && window.__ogPendingVaralShare) {
      consumePendingVaral(window.__ogPendingVaralShare);
    }
    const handleEvent = (e) => consumePendingVaral(e.detail);
    window.addEventListener('open-shared-varal', handleEvent);
    return () => window.removeEventListener('open-shared-varal', handleEvent);
  }, []);

  // États locaux des modales de consultation spécialisées
  const [selectedReport, setSelectedReport] = useState(null);
  const [selectedToada, setSelectedToada] = useState(null);
  const [selectedCultureCard, setSelectedCultureCard] = useState(null);
  const [selectedFabrication, setSelectedFabrication] = useState(null);
  const [selectedInstrumentModel, setSelectedInstrumentModel] = useState(null);
  const [selectedReunion, setSelectedReunion] = useState(null);
  const [selectedDocumentView, setSelectedDocumentView] = useState(null);

  // Gestion du retour matériel (Android / Navigateur) pour fermer les modales ouvertes
  useHardwareBack(
    Boolean(selectedToada || selectedCultureCard || selectedReport || selectedFabrication || selectedInstrumentModel || selectedReunion || selectedDocumentView),
    () => {
      if (selectedToada) setSelectedToada(null);
      else if (selectedCultureCard) setSelectedCultureCard(null);
      else if (selectedReport) setSelectedReport(null);
      else if (selectedFabrication) setSelectedFabrication(null);
      else if (selectedInstrumentModel) setSelectedInstrumentModel(null);
      else if (selectedReunion) setSelectedReunion(null);
      else if (selectedDocumentView) setSelectedDocumentView(null);
    }
  );

  // États de l'impression groupée du livret de toadas
  const [showBulkPrintModal, setShowBulkPrintModal] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printCategory, setPrintCategory] = useState(null);
  const [printSections, setPrintSections] = useState(null);

  // Gestionnaire d'impression groupée avec injection CSS isolée
  const handleBulkPrint = ({ format, isBW, printSections: selectedSections }) => {
    setShowBulkPrintModal(false);
    setPrintSections(selectedSections);
    setIsPrinting(true);

    if (isBW) document.body.classList.add('print-bw');
    document.body.classList.add(`print-format-${format}`);
    document.body.classList.add('printing-song');

    const styleId = 'dynamic-print-style';
    let styleEl = document.getElementById(styleId);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    const margins = { 'A5': '10mm', 'A4': '15mm', 'A3': '20mm' };
    styleEl.innerHTML = `@media print { @page { size: ${format}; margin: ${margins[format] || '15mm'}; } }`;

    setTimeout(() => {
      window.print();
      if (isBW) document.body.classList.remove('print-bw');
      document.body.classList.remove(`print-format-${format}`);
      document.body.classList.remove('printing-song');
      if (styleEl) styleEl.innerHTML = '';
      setIsPrinting(false);
      setPrintCategory(null);
    }, 100);
  };

  // Dispatch de sélection et d'ouverture du document selon son type métier
  const handleSelectDoc = (docItem) => {
    const docType = getDocType(docItem);

    if (isWorkshopVirtualDoc(docItem) || docItem.typeDoc === 'instrument_model' || docItem.typeDoc === 'instrument_part') {
      setSelectedInstrumentModel({
        ...(docItem.modelData || docItem),
        focusedPartId: docItem.partId || null
      });
    } else if (docType === 'projet_presentation' || docType === 'cordel_commission' || docType === 'pdf' || docType === 'image') {
      setSelectedDocumentView(docItem);
    } else if (docType === 'dossier_externe' && !docItem.isVirtualEventMedia && (docItem.categoryId || docItem.categorie || '').startsWith('projet_')) {
      const targetUrl = docItem.fileUrl || docItem.url || '';
      if (typeof window !== 'undefined' && targetUrl) {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
      } else {
        setSelectedDocumentView(docItem);
      }
    } else if (docType === 'report' || docType === 'compte_rendu' || docType === 'reunion_pv') {
      // Si le compte-rendu est un fichier PDF sans points structurés rédigés, l'ouvrir dans le lecteur universel
      if (docItem.fileUrl && (!docItem.points || docItem.points.length === 0) && !docItem.texte) {
        setSelectedDocumentView(docItem);
      } else {
        setSelectedReport(docItem);
      }
    } else if (docType === 'song') {
      setSelectedToada(docItem);
    } else if (docType === 'culture_fiche') {
      setSelectedCultureCard(docItem);
    } else if (docType === 'fabrication') {
      setSelectedFabrication(docItem);
    } else if (docType === 'reunion') {
      setSelectedReunion(docItem);
    } else {
      setSelectedDocumentView(docItem);
    }
  };

  // Dépôt contextuel sur une corde ciblée (ou global si cat === null)
  const handleOpenAddForCategory = (cat) => {
    setSelectedCategoryForAdd(cat);
    setInitialSharedData(null);
    setDocumentToEdit(null);
    setIsAdding(true);
  };

  const handleCloseUploadPanel = () => {
    setIsAdding(false);
    setDocumentToEdit(null);
    setSelectedCategoryForAdd(null);
    setInitialSharedData(null);
  };

  return (
    <div className="flex flex-col gap-3 w-full max-w-none" data-tour="tour-varal-ropes">
      {/* Barre de titre, bouton discret de cordes masquées (Admin/Mestre) et bouton d'ajout global */}
      <VaralHeaderBar
        title={t('widgetDocuments.title')}
        loading={loading}
        isAuthorized={isAuthorized}
        canWrite={activeCanWrite}
        isAdding={isAdding}
        poleId={poleId}
        hiddenCordsCount={hiddenCordsCount}
        showHiddenCords={showHiddenCords}
        onToggleHiddenCords={() => setShowHiddenCords((prev) => !prev)}
        onOpenGlobalAdd={() => handleOpenAddForCategory(null)}
        uploadBtnLabel={t('widgetDocuments.uploadBtn')}
      />

      {/* Indicateur de chargement initial */}
      {loading && (
        <div className="flex justify-center items-center py-6">
          <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">⏳</span>
        </div>
      )}

      {/* Formulaire modulaire de dépôt ou de modification d'un livret */}
      {!loading && (isAdding || documentToEdit) && (
        <div className="flex flex-col gap-3 w-full max-w-none">
          <div className="flex justify-start select-none">
            <button
              type="button"
              onClick={handleCloseUploadPanel}
              className="text-[10px] font-black uppercase tracking-widest bg-cordel-bg border border-encre-noire px-3 py-1.5 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-95 cursor-pointer flex items-center gap-1.5 transition-all"
            >
              <span>⬅️</span>
              <span>{t('common.back') || "Retour au Varal"}</span>
            </button>
          </div>

          <DocumentUploadForm
            groupId={groupId}
            profileData={activeProfile || profileData}
            varalCategories={visibleCategories.length > 0 ? visibleCategories : varalCategories}
            documentToEdit={resolveLiveVaralDocument(groupedDocs, documentToEdit)}
            initialCategoryId={selectedCategoryForAdd ? selectedCategoryForAdd.id : undefined}
            lockCategory={!!selectedCategoryForAdd}
            initialSharedData={initialSharedData}
            onClose={handleCloseUploadPanel}
          />
        </div>
      )}

      {/* Galerie des documents : Tableaux d'atelier dédiés OU Cordes suspendues */}
      {!loading && !isAdding && !documentToEdit && (
        isWorkshopPole && workshopViewMode === 'table' ? (
          poleId === 'pedagogie' ? (
            <PedagogyDocumentsView
              documents={Object.values(groupedDocs).flat()}
              groupId={groupId}
              categories={displayedCategories}
              canWrite={activeCanWrite || isAuthorized}
              onSelectDoc={handleSelectDoc}
              onEditDoc={setDocumentToEdit}
              onDeleteDoc={handleDelete}
              onToggleHiddenDoc={handleToggleHidden}
              onToggleViewMode={() => setWorkshopViewMode('rope')}
            />
          ) : poleId === 'lutherie' ? (
            <LutherieDocumentsTable
              documents={Object.values(groupedDocs).flat()}
              groupId={groupId}
              categories={displayedCategories}
              canWrite={activeCanWrite || isAuthorized}
              onSelectDoc={handleSelectDoc}
              onDeleteDoc={handleDelete}
              onToggleHiddenDoc={handleToggleHidden}
              onToggleViewMode={() => setWorkshopViewMode('rope')}
            />
          ) : poleId === 'costumerie' ? (
            <CostumerieDocumentsTable
              documents={Object.values(groupedDocs).flat()}
              groupId={groupId}
              categories={displayedCategories}
              canWrite={activeCanWrite || isAuthorized}
              onSelectDoc={handleSelectDoc}
              onEditDoc={setDocumentToEdit}
              onDeleteDoc={handleDelete}
              onToggleHiddenDoc={handleToggleHidden}
              onToggleViewMode={() => setWorkshopViewMode('rope')}
            />
          ) : (
            <WorkshopDocumentsTable
              documents={Object.values(groupedDocs).flat()}
              categories={displayedCategories}
              canWrite={activeCanWrite || isAuthorized}
              onOpenAdd={() => handleOpenAddForCategory(displayedCategories[0] || null)}
              onEditDoc={setDocumentToEdit}
              onDeleteDoc={handleDelete}
              onSelectDoc={handleSelectDoc}
              onToggleViewMode={() => setWorkshopViewMode('rope')}
            />
          )
        ) : displayedCategories.length === 0 ? (
          <CordelCard variant="default" useExtremeBorder={false} className="p-6 text-center bg-cordel-bg">
            <p className="text-xs font-bold text-cordel-master-dark opacity-75">
              {t('studioVaralUi.noAccessibleDocsInPole')}
            </p>
          </CordelCard>
        ) : (
          <div className="flex flex-col gap-3 w-full">
            {isWorkshopPole && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setWorkshopViewMode('table')}
                  className="px-2.5 py-1 text-[9.5px] font-black uppercase tracking-wider rounded border border-cordel-master-dark/30 bg-cordel-bg hover:bg-white text-encre-noire cursor-pointer transition-all shadow-2xs"
                  title={t('studioVaralUi.backToWorkshopListTitle')}
                >
                  📋 {t('studioVaralUi.workshopListViewBtn')}
                </button>
              </div>
            )}
            {/* Cadre CordelCard unique réunissant toutes les cordes actives du Varal */}
            <CordelCard
              variant="default"
              useExtremeBorder={true}
              className="p-4 sm:p-5 relative overflow-hidden bg-[#FEF9E7] dark:bg-[#1A1712] w-full transition-all"
            >
              <div className="flex flex-col divide-y-2 divide-dashed divide-stone-400/60 w-full">
                {displayedCategories.map((category) => (
                  <VaralCategoryRope
                    key={category.id}
                    category={category}
                    documents={category.id?.startsWith('projet_') ? sortProjectRopeDocuments(groupedDocs[category.id] || []) : (groupedDocs[category.id] || [])}
                    totalUnfilteredRopeDocs={(groupedDocs[category.id] || []).length}
                    newestDocumentId={newestDocumentId}
                    weeklyCultureDocId={category.id === 'Culture' ? weeklyCultureDocId : null}
                    isWeeklyManuallyPinned={category.id === 'Culture' && isWeeklyManuallyPinned}
                    isAuthorized={isAuthorized}
                    canSeeHidden={canSeeHidden}
                    canWrite={activeCanWrite}
                    canDeposit={canDepositOnCategory(category)}
                    canManageDoc={canManageDoc}
                    allEventsMap={allEventsMap}
                    getDocType={getDocType}
                    onOpenAdd={handleOpenAddForCategory}
                    onNavigateToView={onNavigateToView}
                    onEditCategory={setEditingCategory}
                    onSelectDoc={handleSelectDoc}
                    onMoveLeft={handleMoveLeft}
                    onMoveRight={handleMoveRight}
                    onEditDoc={setDocumentToEdit}
                    onDeleteDoc={handleDelete}
                    onTogglePinWeekly={category.id === 'Culture' ? handleTogglePinWeeklyCultureDoc : null}
                  />
                ))}
              </div>
            </CordelCard>
          </div>
        )
      )}

      {/* Modale d'édition des paramètres d'une corde (nom, upload public, visibilité) */}
      <VaralCategoryEditModal
        editingCategory={editingCategory}
        setEditingCategory={setEditingCategory}
        onSaveCategory={saveCategory}
        onDeleteCategory={deleteCategory}
      />

      {/* Modale de consultation d'un compte-rendu textuel ou archivé */}
      {selectedReport && (
        <div 
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-3 sm:p-4 select-none animate-fadeIn"
          onClick={() => setSelectedReport(null)}
        >
          <CordelCard 
            variant="default" 
            useExtremeBorder={true} 
            className="w-full max-w-2xl p-4 sm:p-6 text-left relative bg-cordel-bg shadow-xl max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start border-b-2 border-dashed border-cordel-master-dark/20 pb-3 mb-4 shrink-0">
              <div>
                <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] tracking-wider mb-1 inline-block">
                  📜 {t('studioVaralUi.meetingReportStamp')}
                </span>
                <h3 className="text-base font-extrabold text-cordel-wood uppercase">
                  {selectedReport.titre}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="text-xs font-black uppercase tracking-widest bg-cordel-bg border border-encre-noire px-3 py-1 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-95 cursor-pointer"
              >
                {t('common.close') || "Fermer"}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-4 text-xs">
              {/* Quorum de l'assemblée */}
              {selectedReport.quorum && (
                <div className="bg-[var(--color-cordel-vert,#2d6a4f)]/10 text-[var(--color-cordel-vert,#2d6a4f)] border border-[var(--color-cordel-vert,#2d6a4f)]/30 px-3 py-1.5 rounded text-xs font-bold flex items-center gap-2">
                  <span>⚖️</span>
                  <span><strong>{t('studioVaralUi.quorumLabel')}</strong> {selectedReport.quorum}</span>
                </div>
              )}

              {selectedReport.presents && selectedReport.presents.length > 0 && (
                <div className="bg-cordel-bg-light/45 p-3 rounded border border-dashed border-encre-noire/15 flex flex-col gap-1.5">
                  <span className="text-[8px] font-black uppercase tracking-wider text-cordel-master-dark opacity-65">
                    {t('studioVaralUi.reportMembersPresentLabel')}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {selectedReport.presents.map((name, i) => (
                      <span key={`${name}-${i}`} className="text-[9px] font-bold px-2 py-0.5 bg-neutral-200/50 rounded">
                        👤 {name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Membres représentés (pouvoirs) */}
              {selectedReport.representes && selectedReport.representes.length > 0 && (
                <div className="bg-cordel-bg-light/45 p-3 rounded border border-dashed border-encre-noire/15 flex flex-col gap-1.5">
                  <span className="text-[8px] font-black uppercase tracking-wider text-cordel-master-dark opacity-65">
                    {t('studioVaralUi.reportProxiesLabel')}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {selectedReport.representes.map((item, i) => (
                      <span key={i} className="text-[9px] font-bold px-2 py-0.5 bg-amber-50 border border-amber-300 rounded text-stone-800">
                        📜 {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Résolutions et votes adoptés */}
              {selectedReport.resolutions && selectedReport.resolutions.length > 0 && (
                <div className="bg-white p-3.5 rounded border-2 border-[var(--color-cordel-vert,#2d6a4f)] shadow-xs flex flex-col gap-2">
                  <span className="text-[9px] font-black uppercase tracking-wider text-[var(--color-cordel-vert,#2d6a4f)] flex items-center gap-1.5 border-b border-dashed border-[var(--color-cordel-vert,#2d6a4f)]/30 pb-1">
                    <span>🗳️</span> {t('studioVaralUi.reportResolutionsHeading')}
                  </span>
                  <div className="flex flex-col gap-1.5">
                    {selectedReport.resolutions.map((res, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 p-1.5 bg-neutral-50 rounded border border-encre-noire/10 text-xs">
                        <span className="font-bold text-encre-noire">✓ {res.titre}</span>
                        <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--color-cordel-vert,#2d6a4f)] text-white shrink-0">
                          {res.vote || "Adopté"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-4 mt-2">
                {selectedReport.points && selectedReport.points.length > 0 ? (
                  selectedReport.points.map((p, idx) => (
                    <div key={p.id || idx} className="theme-inner-panel p-4 rounded-[4px_6px_3px_5px] flex flex-col gap-2">
                      <span className="font-extrabold text-encre-noire border-b border-dashed border-encre-noire/10 pb-1">
                        📌 {p.titre}
                      </span>
                      <p className="opacity-90 leading-relaxed font-semibold italic whitespace-pre-wrap pl-2 text-encre-noire">
                        {p.notesCR || "Aucune note rédigée pour ce point."}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="theme-inner-panel p-4 rounded-[4px_6px_3px_5px] whitespace-pre-wrap leading-relaxed italic font-semibold text-encre-noire">
                    {selectedReport.texte || (selectedReport.fileUrl ? "Document officiel joint ci-dessous." : "Aucun contenu.")}
                  </div>
                )}

                {selectedReport.fileUrl && (
                  <div className="mt-2 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood">
                        {t('studioVaralUi.reportOfficialPdfAttachedShort')}
                      </span>
                      <a
                        href={selectedReport.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[9px] font-black uppercase text-blue-700 hover:underline"
                      >
                        {t('studioVaralUi.openFullscreenLink')} ↗
                      </a>
                    </div>
                    <div className="w-full h-72 rounded border-2 border-encre-noire overflow-hidden bg-white shadow-inner">
                      <iframe
                        src={`${selectedReport.fileUrl}#toolbar=1&navpanes=0`}
                        title={selectedReport.titre}
                        className="w-full h-full border-0"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {isAuthorized && isManagementView && !selectedReport.reunionData && (
              <div className="mt-3 shrink-0">
                <DocStatusSelector
                  docItem={selectedReport}
                  isAuthorized={isAuthorized}
                  onStatusChange={async (newStatus) => {
                    await handleSetDocStatus(selectedReport, newStatus);
                    setSelectedReport(prev => ({
                      ...prev,
                      isHidden: newStatus === 'hidden',
                      isArchived: newStatus === 'archived'
                    }));
                  }}
                />
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-dashed border-cordel-master-dark/15 text-center text-[9px] font-black text-cordel-wood opacity-55 shrink-0 select-none uppercase tracking-widest">
              {t('studioVaralUi.archivedOfficialFooter')}
            </div>
          </CordelCard>
        </div>
      )}

      {/* Modale de consultation d'une Toada (Carnet de chants) */}
      {selectedToada && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 md:p-8 animate-fadeIn"
          onClick={() => setSelectedToada(null)}
        >
          <div 
            className="relative w-full max-w-3xl max-h-[92vh] flex flex-col items-center min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Bouton de fermeture tactile ergonomique et toujours accessible */}
            <button
              type="button"
              onClick={() => setSelectedToada(null)}
              className="absolute -top-3 -right-3 z-50 bg-[var(--color-cordel-rouge,#8b2a1a)] text-white w-9 h-9 sm:w-10 sm:h-10 rounded-full font-black flex items-center justify-center shadow-lg hover:brightness-110 active:scale-95 transition-all border-2 border-white cursor-pointer"
              title={t('common.close') || "Fermer"}
              aria-label={t('common.close') || "Fermer"}
            >
              ✕
            </button>
            <div className="w-full flex-1 min-h-0 overflow-y-auto rounded-lg shadow-2xl flex flex-col items-center">
              <div className="w-full max-w-full">
                <SongCard
                  song={resolveLiveVaralDocument(groupedDocs, selectedToada)}
                  defaultRevisionMode={false}
                  groupId={groupId}
                  onNavigateToView={onNavigateToView}
                  allDocsToPrint={groupedDocs['Toadas'] || []}
                  onPrintAll={(config) => {
                    setSelectedToada(null);
                    setPrintCategory('Toadas');
                    handleBulkPrint(config);
                  }}
                />
              </div>
            </div>

            {/* Sélecteur de statut 3 états pour les encadrants */}
            {isAuthorized && isManagementView && (
              <div className="w-full mt-2 shrink-0">
                <DocStatusSelector
                  docItem={selectedToada}
                  isAuthorized={isAuthorized}
                  onStatusChange={async (newStatus) => {
                    await handleSetDocStatus(selectedToada, newStatus);
                    setSelectedToada(prev => ({
                      ...prev,
                      isHidden: newStatus === 'hidden',
                      isArchived: newStatus === 'archived'
                    }));
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modale de consultation d'une fiche Culture */}
      {selectedCultureCard && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 md:p-8 animate-fadeIn"
          onClick={() => setSelectedCultureCard(null)}
        >
          <div 
            className="relative w-full max-w-[580px] max-h-[92vh] flex flex-col items-center min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Bouton de fermeture tactile ergonomique et toujours accessible */}
            <button
              type="button"
              onClick={() => setSelectedCultureCard(null)}
              className="absolute -top-3 -right-3 z-50 bg-[var(--color-cordel-rouge,#8b2a1a)] text-white w-9 h-9 sm:w-10 sm:h-10 rounded-full font-black flex items-center justify-center shadow-lg hover:brightness-110 active:scale-95 transition-all border-2 border-white cursor-pointer"
              title={t('common.close') || "Fermer"}
              aria-label={t('common.close') || "Fermer"}
            >
              ✕
            </button>
            <div className="w-full flex-1 min-h-0 overflow-y-auto rounded-lg shadow-2xl flex flex-col items-center">
              <div className="w-full max-w-full">
                <CultureCard culture={selectedCultureCard} groupId={groupId} onNavigateToView={onNavigateToView} />
              </div>
            </div>

            {/* Sélecteur de statut 3 états pour les fiches culturelles */}
            {isAuthorized && isManagementView && (
              <div className="w-full mt-2 shrink-0">
                <DocStatusSelector
                  docItem={selectedCultureCard}
                  isAuthorized={isAuthorized}
                  onStatusChange={async (newStatus) => {
                    await handleSetDocStatus(selectedCultureCard, newStatus);
                    setSelectedCultureCard(prev => ({
                      ...prev,
                      isHidden: newStatus === 'hidden',
                      isArchived: newStatus === 'archived'
                    }));
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modale de fiche de fabrication */}
      {selectedFabrication && (
        <FabricationCard fabrication={selectedFabrication} canWrite={activeCanWrite || isAuthorized} groupId={groupId} onClose={() => setSelectedFabrication(null)} />
      )}

      {/* Modale de modèle d'instrument d'atelier */}
      {selectedInstrumentModel && (
        <InstrumentModelCard
          model={selectedInstrumentModel}
          initialPartId={selectedInstrumentModel.focusedPartId}
          profileData={profileData}
          onClose={() => setSelectedInstrumentModel(null)}
        />
      )}

      {/* Modale d'événement de type réunion */}
      {selectedReunion && (
        <ReunionViewModal
          event={selectedReunion.reunionData}
          user={user}
          profileData={profileData}
          onClose={() => setSelectedReunion(null)}
        />
      )}

      {/* Lecteur universel de documents (PDF, vidéos, dossiers partagés, liens web) */}
      {selectedDocumentView && (
        <DocumentViewerModal
          document={selectedDocumentView}
          onClose={() => setSelectedDocumentView(null)}
        />
      )}

      {/* Conteneur d'impression groupée rendu dans le body via Portal */}
      {isPrinting && printCategory && createPortal(
        <div className="print:block bg-white w-full">
          {(groupedDocs[printCategory] || [])
            .filter(d => d.type === 'song' || !d.type)
            .map(song => (
              <div key={song.id} className="print-song-page">
                <SongCard song={song} defaultRevisionMode={false} isPrintVersion={true} printSections={printSections} />
              </div>
            ))}
        </div>,
        document.body
      )}

      {/* Modale de configuration de l'impression groupée */}
      {showBulkPrintModal && printCategory && (
        <PrintConfigModal
          title={`Imprimer le Carnet (${(groupedDocs[printCategory] || []).length} chants)`}
          onClose={() => setShowBulkPrintModal(false)}
          onConfirm={handleBulkPrint}
        />
      )}
    </div>
  );
}
