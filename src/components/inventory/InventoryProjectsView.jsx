import React, { useState, useMemo, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { XiloChisel } from '../XiloIcons';
import { useInventoryProjects } from '../../hooks/useInventoryProjects';
import { useInstrumentModels } from '../../hooks/useInstrumentModels';
import { useInventoryData } from '../../hooks/useInventoryData';
import { useAssociationSettings } from '../../hooks/useAssociationSettings';
import { useSuppliesData } from '../../hooks/useSuppliesData';
import PartWorkflowModal from './PartWorkflowModal';
import FabricationCard from '../FabricationCard';
import AssemblySlotItem from './AssemblySlotItem';
import InstrumentVisualizer from './InstrumentVisualizer';
import InstrumentBaptismModal from './InstrumentBaptismModal';
import { canValidateWorkshop } from '../../utils/permissionUtils';
import useConfirm from '../../hooks/useConfirm';
import { useTranslation } from '../LanguageContext';
import { baptizeProjectInstrument } from '../../services/logisticsLutherieService';
import { computeNextProjectSlotState, persistProjectSlotWorkflow } from '../../utils/workshopSlotWorkflowHelper';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import ProjectListCards from './ProjectListCards';
import { getAvailableInstrumentTypes, getDefaultInstrumentType } from './inventoryConstants';
import { translateLutherieUnit } from './lutherieDisplayUtils';

export default function InventoryProjectsView({ user = null, groupId, isAuthorized, profileData, _t, inventoryParts, _onCreateInstrument, onNavigateToView }) {
  const { t: hookT } = useTranslation();
  const t = typeof _t === 'function' ? _t : hookT;
  const confirm = useConfirm();
  const { projects, loading: pLoading, addProject, updateProject, deleteProject } = useInventoryProjects(groupId);
  const { models, loading: mLoading } = useInstrumentModels(groupId);
  const { updatePartWorkflow } = useInventoryData(groupId);
  const { formData: settingsData } = useAssociationSettings(groupId);
  const { tools = [], supplies = [] } = useSuppliesData(groupId, 'lutherie');
  
  const [isAdding, setIsAdding] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [newProjectData, setNewProjectData] = useState({ nom: '', modelId: '', artisanId: '' });
  const [selectedSessionSlots, setSelectedSessionSlots] = useState([]);
  const [selectedWorkflowSlot, setSelectedWorkflowSlot] = useState(null);
  const [selectedVaralTutorial, setSelectedVaralTutorial] = useState(null);
  const { toast, showToast, clearToast } = useAgendaToast();
  const handleWorkflowFeedback = (fb) => {
    if (!fb) return;
    showToast(`${fb.title} ${fb.message || ''}`.trim(), fb.type === 'retouche' ? 'info' : 'success');
  };
  const [membersList, setMembersList] = useState([]);
  const [viewMode, setViewMode] = useState('schema'); // 'schema' | 'list'
  const canListen = Boolean(user?.uid || profileData?.uid || auth?.currentUser?.uid) || isDemoMode();
  const [showBaptismModal, setShowBaptismModal] = useState(false);

  // Synchronisation de la liste des membres pour assignation d'artisan/élève
  useEffect(() => {
    if (!groupId || !canListen) { setMembersList([]); return undefined; }
    const q = query(collection(db, 'users'), where('groupId', '==', groupId));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((docSnap) => {

        const d = docSnap.data();
        return {
          id: docSnap.id,
          nom: d.nom || '',
          prenom: d.prenom || '',
          instrument: d.instrument || ''
        };
      });
      list.sort((a, b) => (a.prenom || '').localeCompare(b.prenom || ''));
      setMembersList(list);
    }, (err) => {
      console.warn("InventoryProjectsView - Erreur lecture membres :", err);
    });
    return () => unsub();
  }, [groupId, canListen]);

  /**
   * Adaptateur de données pour convertir les chapitres/matériaux du modèle
   * au format attendu par la modale FabricationCard du Varal.
   */
  const handleOpenVaralTutorial = (slot, model) => {
    if (!slot) return;
    const etapes = (slot.chapitres || []).map((chap, idx) => ({
      id: chap.id || idx,
      sousTitre: chap.titre || t('lutherie.stepLabelWithIndex', { step: idx + 1 }),
      description: chap.texte || '',
      imageUrl: chap.photoUrl || '',
      materiaux: Array.isArray(chap.materiaux) ? chap.materiaux : [],
      outils: Array.isArray(chap.outils) ? chap.outils : []
    }));

    const cardPayload = {
      id: slot.id || slot.slotId,
      titre: `${model?.nom || t('lutherieUi.defaultInstrumentLabel')} - ${slot.nom || slot.slotLabel}`,
      instrumentConcerne: model?.type || model?.nom || '',
      materielRequis: Array.isArray(slot.materiels) ? slot.materiels : [],
      outilsNecessaires: Array.isArray(slot.outils) ? slot.outils : [],
      contenuFabrication: slot.description || t('lutherieUi.partFabricationDefaultDesc', { part: slot.nom || slot.slotLabel }),
      visuelAnimeUrl: slot.visuelAnimeUrl || '',
      etapesFabrication: etapes,
      notesLexique: slot.notesLexique || []
    };

    setSelectedVaralTutorial(cardPayload);
  };

  const isWorkshopValidator = useMemo(() => {
    return canValidateWorkshop(profileData, settingsData?.permissionsMatrice, profileData?.tags, false, settingsData?.tagsDisponibles);
  }, [profileData, settingsData]);

  const toggleSessionSlot = (slotId) => {
    setSelectedSessionSlots(prev => 
      prev.includes(slotId) ? prev.filter(id => id !== slotId) : [...prev, slotId]
    );
  };

  const availableStock = useMemo(() => inventoryParts.filter(p => p.status === 'En stock'), [inventoryParts]);



  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProjectData.nom || !newProjectData.modelId) return;
    try {
      await addProject({
        nom: newProjectData.nom,
        modelId: newProjectData.modelId,
        artisanId: newProjectData.artisanId || null,
        piecesAssignees: [],
        slotsWorkflow: {},
        status: 'En cours',
        dateDebut: new Date().toISOString()
      });
      setNewProjectData({ nom: '', modelId: '', artisanId: '' });
      setIsAdding(false);
    } catch (err) {
      console.error("Erreur création projet d'assemblage :", err);
    }
  };

  const handleDeleteProject = async (id, nom) => {
    const ok = await confirm({
      title: t('lutherieUi.deleteProjectTitle'),
      message: t('lutherieUi.deleteProjectMsg', { name: nom }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      variant: 'danger'
    });
    if (ok) {
      await deleteProject(id);
      if (editingProject?.id === id) setEditingProject(null);
    }
  };

  const handleAssignPart = async (projectId, modelPartId, inventoryPartId) => {
    const currentProject = projects.find(p => p.id === projectId) || editingProject;
    if (!currentProject) return;

    try {
      const currentAssignees = currentProject.piecesAssignees || [];
      let updatedAssignees;

      if (!inventoryPartId) {
        // Désassignation
        updatedAssignees = currentAssignees.filter(a => a.modelPartId !== modelPartId);
      } else {
        // Assignation ou remplacement
        const existingIdx = currentAssignees.findIndex(a => a.modelPartId === modelPartId);
        if (existingIdx >= 0) {
          updatedAssignees = [...currentAssignees];
          updatedAssignees[existingIdx] = { modelPartId, inventoryPartId };
        } else {
          updatedAssignees = [...currentAssignees, { modelPartId, inventoryPartId }];
        }
      }

      await updateProject(projectId, { piecesAssignees: updatedAssignees });
      setEditingProject(prev => prev ? ({ ...prev, piecesAssignees: updatedAssignees }) : prev);
    } catch (err) {
      console.error("Erreur assignation pièce au projet :", err);
    }
  };

  const handleUpdateSlotWorkflow = async (slotId, workflowUpdates, isSlotFinished) => {
    const currentProject = projects.find(p => p.id === editingProject?.id) || editingProject;
    if (!currentProject) return;

    try {
      const { newSlotsWf, updatedAssignees, assignedInvPartId } = computeNextProjectSlotState({
        currentProject, slotId, workflowUpdates, isSlotFinished, models, selectedWorkflowSlot
      });
      await persistProjectSlotWorkflow({
        groupId, currentProject, slotId, workflowUpdates,
        newSlotsWf, updatedAssignees, assignedInvPartId,
        updatePartWorkflow, updateProject
      });
      setEditingProject(prev => prev ? ({
        ...prev,
        slotsWorkflow: newSlotsWf,
        piecesAssignees: updatedAssignees
      }) : prev);
    } catch (err) {
      console.error("Erreur mise à jour workflow du slot :", err);
      throw err;
    }
  };

  const handleValidateBaptism = async (project, model, formData) => {
    try {
      const assignedPartsIds = (project.piecesAssignees || []).map(a => a.inventoryPartId).filter(Boolean);
      const kitChecklist = formData.kitAccessoires
        ? formData.kitAccessoires.split(',').map(s => s.trim()).filter(Boolean).map((nom, idx) => ({ id: Date.now() + idx, nom, checked: true }))
        : [];

      const instrumentData = {
        groupId,
        nom: formData.nom,
        type: model.type || getDefaultInstrumentType(getAvailableInstrumentTypes(settingsData || {}, settingsData?.universeId || settingsData?.universe)) || model.nom,
        etat: 'Neuf',
        proprietaire: formData.proprietaire || 'Association',
        localisationPhysique: formData.localisationPhysique || 'Local',
        status: 'En stock',
        assignations: [],
        kitChecklist
      };

      await baptizeProjectInstrument({
        groupId,
        projectId: project.id,
        instrumentData,
        assignedPartsIds
      });
      
      setShowBaptismModal(false);
      setEditingProject(null);
      showToast(`${t('lutherieUi.baptismSuccessTitle')} ${t('lutherieUi.baptismSuccessMsg', { name: formData.nom })}`, 'success');
    } catch (err) {
      console.error("Erreur lors de la clôture du chantier :", err);
      showToast(t('lutherie.alertCloseError'), 'error');
    }
  };

  if (pLoading || mLoading) {
    return <div className="text-[10px] text-center p-4">{t('lutherie.loadingWorkshop')}</div>;
  }

  // VUE DETAIL : Projet en cours d'édition
  if (editingProject) {
    const project = projects.find(p => p.id === editingProject.id) || editingProject;
    const model = models.find(m => m.id === project.modelId);

    if (!model) {
      return (
        <CordelCard variant="default" className="p-4">
          <p className="text-red-500 text-xs">{t('lutherie.modelNotFoundDesc')}</p>
          <CordelButton variant="default" onClick={() => setEditingProject(null)}>{t('lutherie.btnBack')}</CordelButton>
        </CordelCard>
      );
    }

    const allSlots = (model.parts || []).flatMap(p => {
      const qty = parseInt(p.quantiteRequise, 10) || 1;
      return Array.from({length: qty}, (_, i) => ({
        ...p,
        slotId: qty > 1 ? `${p.id}_${i}` : p.id,
        slotLabel: qty > 1 ? `${p.nom} (${i + 1}/${qty})` : p.nom,
        originalPartId: p.id
      }));
    });

    const assignedMap = (project.piecesAssignees || []).reduce((acc, curr) => {
      acc[curr.modelPartId] = curr.inventoryPartId;
      return acc;
    }, {});

    const missingSlots = allSlots.filter(s => !assignedMap[s.slotId]);
    
    // Pièce de référence déjà assignée dans le projet pour continuer simplement entre les phases
    const defaultProjectPiece = (() => {
      const firstAssigned = (project.piecesAssignees || []).find(a => a.inventoryPartId);
      if (!firstAssigned) return null;
      return inventoryParts.find(p => p.id === firstAssigned.inventoryPartId) || null;
    })();

    // Progression globale des phases
    const finishedSlotsCount = allSlots.filter(slot => {
      const slotWf = project.slotsWorkflow?.[slot.slotId];
      const assignedInvId = assignedMap[slot.slotId];
      const invPart = inventoryParts.find(p => p.id === assignedInvId);
      const totalSteps = slot.chapitres?.length || 0;
      const statutEtape = slotWf?.statutEtape || invPart?.statutEtape || 'en_cours';
      return !!assignedInvId && (statutEtape === 'terminee' || totalSteps === 0);
    }).length;

    const allSlotsFinished = allSlots.length > 0 && finishedSlotsCount === allSlots.length;

    // Compilation liste courses / outils pour les pièces MANQUANTES uniquement
    const missingMats = new Set();
    const missingOutils = new Set();
    missingSlots.forEach(s => {
      (s.materiels || []).forEach(m => missingMats.add(m));
      (s.outils || []).forEach(o => missingOutils.add(o));
    });

    const handleProgrammerAtelierAgenda = () => {
    if (!project || selectedSessionSlots.length === 0) return;

    // Extraire les pièces cibles
    const piecesCibles = selectedSessionSlots.map(slotId => {
      const slot = allSlots.find(s => s.slotId === slotId);
      if (!slot) return null;

      const slotWf = project.slotsWorkflow?.[slot.slotId];
      const invPartId = assignedMap[slot.slotId];
      const invPart = inventoryParts.find(p => p.id === invPartId);
      const currentStepIdx = slotWf?.currentStepIndex !== undefined ? slotWf.currentStepIndex : (invPart?.currentStepIndex || 0);
      const currentChapitre = (slot.chapitres || [])[currentStepIdx] || (slot.chapitres || [])[0];

      return {
        projetId: project.id,
        nomProjet: project.nom,
        slotId: slot.slotId,
        partId: slot.originalPartId || slot.id || slot.slotId,
        inventoryPartId: invPartId || null,
        nomPiece: slot.nom || slot.slotLabel,
        etapeCibleIndex: currentStepIdx,
        titreEtape: currentChapitre?.titre || t('lutherie.stepLabelWithIndex', { step: currentStepIdx + 1 }),
        totalEtapes: (slot.chapitres || []).length || 1,
        consigneEtape: currentChapitre?.texte || '',
        modelNom: model.nom,
        modelType: model.type || '',
        stepOutils: Array.isArray(currentChapitre?.outils) ? currentChapitre.outils : (slot.outils || []),
        stepMateriaux: Array.isArray(currentChapitre?.materiaux) ? currentChapitre.materiaux : (slot.materiels || [])
      };
    }).filter(Boolean);

    const prefilledEvent = {
      titre: t('lutherieUi.agendaEventTitle', { name: project.nom }),
      type: 'atelier',
      specialiteAtelier: 'fabrication',
      includesPercussion: true,
      includesDance: false,
      enableCarpool: true,
      isPublic: false,
      description: t('lutherieUi.agendaEventDesc', { name: project.nom, parts: piecesCibles.map(p => p.nomPiece).join(', ') }),
      programmeFabrication: {
        piecesCibles,
        outilsRequis: Array.from(sessionOutils),
        materiauxRequis: Array.from(sessionMateriaux),
        consignesSecurite: t('lutherieUi.agendaEventSafetyNotice')
      }
    };

    try {
      sessionStorage.setItem('pendingWorkshopAgendaEvent', JSON.stringify(prefilledEvent));
    } catch (e) {
      console.warn("Impossible de stocker pendingWorkshopAgendaEvent :", e);
    }

    // Déclencher l'événement pour tout composant Agenda déjà monté
    window.dispatchEvent(new CustomEvent('open-prefilled-agenda-event', { detail: prefilledEvent }));

    if (typeof onNavigateToView === 'function') {
      onNavigateToView('agenda', { initialEventData: prefilledEvent });
    } else {
      const searchParams = new URLSearchParams(window.location.search);
      searchParams.set('tab', 'agenda');
      window.history.pushState({}, '', window.location.pathname + '?' + searchParams.toString());
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const isComplete = allSlotsFinished || (allSlots.length > 0 && missingSlots.length === 0);

    // Compilation complète de la Mallette de la séance
    const sessionOutils = new Set();
    const sessionMateriaux = new Set();
    
    selectedSessionSlots.forEach(slotId => {
      const slot = allSlots.find(s => s.slotId === slotId);
      if (!slot) return;
      
      // 1. Outils & matériaux du slot (définis au niveau de la pièce/phase)
      (slot.outils || []).forEach(o => o && sessionOutils.add(o.trim()));
      (slot.materiels || []).forEach(m => m && sessionMateriaux.add(m.trim()));

      // 2. Outils & matériaux de tous les chapitres/étapes de ce slot
      (slot.chapitres || []).forEach(chap => {
        (chap.outils || []).forEach(o => o && sessionOutils.add(o.trim()));
        (chap.materiaux || []).forEach(m => m && sessionMateriaux.add(m.trim()));
      });
    });

    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-cordel-bg-light border border-cordel-master-dark/20 p-3 rounded">
          <div>
            <h3 className="text-sm font-black text-cordel-wood uppercase">{t('lutherie.projectLabel')} {project.nom}</h3>
            <p className="text-[10px] text-stone-500 font-bold">{t('lutherie.modelLabel')} {model.nom}</p>
          </div>
          
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 bg-white px-2 py-1 border border-stone-300 rounded shadow-xs">
              <span className="text-[10px] font-bold text-stone-500">{t('lutherie.artisanLabel')}</span>
              <select
                value={project.artisanId || ''}
                onChange={async (e) => {
                  const aid = e.target.value;
                  const selectedMember = membersList.find(m => m.id === aid);
                  const anom = selectedMember ? `${selectedMember.prenom || ''} ${selectedMember.nom || ''}`.trim() : null;
                  await updateProject(project.id, { artisanId: aid || null, artisanNom: anom || null });
                  setEditingProject(prev => ({ ...prev, artisanId: aid || null, artisanNom: anom || null }));
                }}
                className="theme-input text-[10px] py-0.5 px-1 bg-transparent border-none cursor-pointer"
              >
                <option value="">{t('lutherie.optCollectiveProject')}</option>
                {membersList.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.prenom} {m.nom} {m.instrument ? `(${m.instrument})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <button onClick={() => setEditingProject(null)} className="text-[10px] bg-white border border-encre-noire px-3 py-1 rounded shadow hover:bg-stone-100 cursor-pointer font-bold">
              {t('lutherie.btnCloseProject')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Colonne gauche : Assemblage */}
          <div className="lg:col-span-2 flex flex-col gap-3">
            <CordelCard data-tour="lutherie-project-slots" variant="default" useExtremeBorder={true} className="p-4 bg-white/50">
              <h4 className="text-xs font-bold text-encre-noire uppercase mb-3 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                <div className="flex items-center gap-2">
                  <span>{t('lutherie.piecesAndPhasesRequired')}</span>
                  <span className="text-[10px] bg-cordel-wood text-white px-2 py-0.5 rounded-full font-black">
                    {t('lutherieUi.validatedPhasesRatio', { done: finishedSlotsCount, total: allSlots.length })}
                  </span>
                </div>
                <div className="flex gap-1 bg-cordel-master-dark/10 p-0.5 rounded">
                  <button 
                    onClick={() => setViewMode('schema')} 
                    className={`text-[9px] px-2 py-1 rounded transition-colors ${viewMode === 'schema' ? 'bg-white shadow text-cordel-wood font-black' : 'text-stone-500 hover:text-cordel-wood'}`}
                  >
                    {t('lutherie.btnSchema')}
                  </button>
                  <button 
                    onClick={() => setViewMode('list')} 
                    className={`text-[9px] px-2 py-1 rounded transition-colors ${viewMode === 'list' ? 'bg-white shadow text-cordel-wood font-black' : 'text-stone-500 hover:text-cordel-wood'}`}
                  >
                    {t('lutherie.btnList')}
                  </button>
                </div>
              </h4>
              
              <div className="flex flex-col gap-2">
                {viewMode === 'schema' ? (
                  <InstrumentVisualizer 
                    modelType={model.type || model.nom}
                    slots={allSlots}
                    assignedMap={assignedMap}
                    inventoryParts={inventoryParts}
                    onSelectPiece={(slot) => {
                      const assignedInvId = assignedMap[slot.slotId] || defaultProjectPiece?.id;
                      const invPart = inventoryParts.find(p => p.id === assignedInvId);
                      setSelectedWorkflowSlot({ slot, invPart });
                    }}
                  />
                ) : (
                  allSlots.map(slot => {
                    const assignedInvId = assignedMap[slot.slotId];
                    const invPart = inventoryParts.find(p => p.id === assignedInvId);

                    return (
                      <AssemblySlotItem
                        key={slot.slotId}
                        slot={slot}
                        model={model}
                        invPart={invPart}
                        slotWorkflow={project.slotsWorkflow?.[slot.slotId]}
                        defaultProjectPiece={defaultProjectPiece}
                        isSessionSelected={selectedSessionSlots.includes(slot.slotId)}
                        onToggleSessionSlot={toggleSessionSlot}
                        onSelectWorkflow={setSelectedWorkflowSlot}
                        onAssignPart={(slotId, partId) => handleAssignPart(project.id, slotId, partId)}
                        onOpenVaralTutorial={(s) => handleOpenVaralTutorial(s, model)}
                        availableStock={availableStock}
                      />
                    );
                  })
                )}
              </div>

              {isComplete && (
                <div className="mt-6 p-4 bg-cordel-vert/20 border border-cordel-vert rounded text-center flex flex-col gap-3">
                  <span className="text-sm font-black text-cordel-vert uppercase tracking-wider">
                    🎉 {allSlotsFinished ? t('lutherieUi.allPhasesValidated') : t('lutherieUi.allPartsAssembled')}
                  </span>
                  <CordelButton 
                    data-tour="lutherie-finalize-btn"
                    variant="vert" 
                    useExtremeBorder={true}
                    onClick={() => setShowBaptismModal(true)}
                    className="self-center shadow-lg"
                  >
                    {t('lutherie.btnFinishAssemblyAndBaptize')}
                  </CordelButton>
                </div>
              )}
            </CordelCard>
          </div>

          {/* Colonne droite : Feuille de route & Mallette */}
          <div className="flex flex-col gap-3">
            {/* Mallette de la Session */}
            {selectedSessionSlots.length > 0 ? (
              <CordelCard variant="ocre" className="p-4 bg-[var(--color-cordel-wood)] text-white shadow-md">
                <div className="flex justify-between items-center border-b border-white/20 pb-2 mb-3">
                  <h4 className="text-xs font-black uppercase flex items-center gap-2 tracking-wider">
                    <span>🧰</span> {selectedSessionSlots.length > 1
                      ? t('lutherie.sessionBagCountPlural', { count: selectedSessionSlots.length })
                      : t('lutherie.sessionBagCountSingle', { count: selectedSessionSlots.length })}
                  </h4>
                  <button
                    onClick={() => setSelectedSessionSlots([])}
                    className="text-[9px] bg-white/20 hover:bg-white/30 text-white px-2 py-0.5 rounded cursor-pointer font-bold transition-colors"
                    title={t('lutherie.titleEmptySessionBag')}
                  >
                    {t('lutherie.btnEmpty')}
                  </button>
                </div>
                
                <div className="flex flex-col gap-3">
                  {/* Outils nécessaires avec correspondance inventaire physique */}
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <strong className="text-[10px] uppercase font-bold text-white/90">
                        {t('lutherie.toolsToTakeCount', { count: sessionOutils.size })}
                      </strong>
                    </div>
                    {sessionOutils.size > 0 ? (
                      <ul className="flex flex-col gap-1.5">
                        {Array.from(sessionOutils).map((outilNom, idx) => {
                          const found = tools.find(tTool => tTool.nom?.toLowerCase().trim() === outilNom.toLowerCase().trim());
                          return (
                            <li key={idx} className="bg-white text-stone-900 px-2.5 py-1.5 rounded border border-stone-300 flex items-center justify-between gap-2 shadow-xs text-[10px]">
                              <span className="font-bold flex items-center gap-1.5 min-w-0 truncate">
                                <span>🔧</span>
                                <span className="truncate">{outilNom}</span>
                              </span>
                              {found ? (
                                <div className="flex items-center gap-1 shrink-0 text-[9px]">
                                  <span className={`px-1.5 py-0.5 rounded font-black uppercase ${
                                    found.isResident 
                                      ? 'bg-[var(--color-cordel-vert)]/15 text-[var(--color-cordel-vert)]' 
                                      : 'bg-amber-100 text-amber-900 border border-amber-300'
                                  }`}>
                                    {found.isResident ? `🏠 ${t('lutherieUi.toolAtLocalBadge')}` : `🚗 ${t('lutherieUi.toolMobileBadge')}`}
                                  </span>
                                  {found.emplacement && (
                                    <span className="bg-stone-100 text-stone-800 px-1.5 py-0.5 rounded border border-stone-200 font-bold" title={t('lutherie.titleToolLocation')}>
                                      📍 {found.emplacement}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[9px] text-stone-400 italic shrink-0">
                                  {t('lutherie.notInventoried')}
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <span className="text-[10px] text-white/70 italic">{t('lutherie.noToolRequiredPhases')}</span>
                    )}
                  </div>

                  {/* Matériaux & Fournitures à préparer avec stock */}
                  <div className="border-t border-white/20 pt-2.5">
                    <div className="flex justify-between items-center mb-1.5">
                      <strong className="text-[10px] uppercase font-bold text-white/90">
                        {t('lutherie.suppliesToTakeCount', { count: sessionMateriaux.size })}
                      </strong>
                    </div>
                    {sessionMateriaux.size > 0 ? (
                      <ul className="flex flex-col gap-1.5">
                        {Array.from(sessionMateriaux).map((matNom, idx) => {
                          const found = supplies.find(s => s.nom?.toLowerCase().trim() === matNom.toLowerCase().trim());
                          const hasStock = found && Number(found.quantiteStock) > 0;
                          return (
                            <li key={idx} className="bg-white text-stone-900 px-2.5 py-1.5 rounded border border-stone-300 flex items-center justify-between gap-2 shadow-xs text-[10px]">
                              <span className="font-bold flex items-center gap-1.5 min-w-0 truncate">
                                <span>📦</span>
                                <span className="truncate">{matNom}</span>
                              </span>
                              {found ? (
                                <span className={`text-[9px] font-black px-1.5 py-0.5 rounded border shrink-0 ${
                                  hasStock
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : 'bg-red-50 text-red-800 border-red-300'
                                }`}>
                                  {hasStock ? t('lutherieUi.stockQtyInline', { qty: found.quantiteStock, unit: translateLutherieUnit(found.unite, t) }) : t('lutherieUi.outOfStockBadge')}
                                </span>
                              ) : (
                                <span className="text-[9px] text-stone-400 italic shrink-0">
                                  {t('lutherie.notListed')}
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <span className="text-[10px] text-white/70 italic">{t('lutherie.noMaterialRequiredPhases')}</span>
                    )}
                  </div>

                  {/* Bouton passerelle vers l'Agenda */}
                  <div className="pt-2.5 border-t border-white/20 flex justify-end">
                    <button
                      type="button"
                      onClick={handleProgrammerAtelierAgenda}
                      className="w-full text-xs font-black uppercase tracking-wider px-3.5 py-2 rounded bg-cordel-vert text-white hover:bg-emerald-700 transition-all shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>📅</span>
                      <span>{t('lutherie.scheduleWorkshopAgenda')}</span>
                    </button>
                  </div>
                </div>
              </CordelCard>
            ) : (
              <CordelCard variant="default" className="p-3.5 bg-amber-50/70 border-dashed border-amber-300 text-stone-700">
                <div className="flex items-center gap-2 mb-1 text-[11px] font-bold text-[var(--color-cordel-wood)]">
                  <span>🧰</span>
                  <span>{t('lutherie.workshopSessionBagTitle')}</span>
                </div>
                <p className="text-[10px] text-stone-600 leading-snug">
                  {t('lutherie.clickOnButtonPrefix')} <strong>{t('lutherie.sessionBagBtnText')}</strong> {t('lutherie.sessionBagDescSuffix')}
                </p>
              </CordelCard>
            )}

            <CordelCard variant="default" className="p-4 bg-cordel-master-dark/5 border-cordel-master-dark/20 shadow-none">
              <h4 className="text-xs font-extrabold text-cordel-wood uppercase mb-2 flex items-center gap-2">
                <XiloChisel size={14} /> {t('lutherie.roadmapTitle')}
              </h4>
              <p className="text-[9px] text-stone-600 leading-relaxed mb-4">
                {t('lutherie.consolidatedListForPrefix')} <strong className="text-cordel-rouge">{missingSlots.length} {t('lutherie.piecesRemainingToBuild')}</strong>.
              </p>

              <div className="flex flex-col gap-4">
                <div>
                  <h5 className="text-[10px] font-bold text-encre-noire uppercase mb-1">{t('lutherie.suppliesHeader')}</h5>
                  {missingMats.size === 0 ? <span className="text-[9px] italic opacity-50">{t('lutherie.noneBadge')}</span> : (
                    <ul className="flex flex-col gap-1 text-[10px]">
                      {Array.from(missingMats).map((matNom, i) => {
                        const found = supplies.find(s => s.nom?.toLowerCase().trim() === matNom.toLowerCase().trim());
                        const hasStock = found && Number(found.quantiteStock) > 0;
                        return (
                          <li key={i} className="bg-white px-2 py-1 rounded border border-encre-noire/15 flex items-center justify-between gap-2">
                            <span className="font-bold flex items-center gap-1.5 text-stone-800">
                              <span>📦</span> {matNom}
                            </span>
                            {found ? (
                              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${
                                hasStock
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : 'bg-red-50 text-red-800 border-red-300'
                              }`}>
                                {hasStock ? t('lutherieUi.inStockQtyInline', { qty: found.quantiteStock, unit: translateLutherieUnit(found.unite, t) }) : t('lutherieUi.outOfStockBadge')}
                              </span>
                            ) : (
                              <span className="text-[9px] text-stone-400 italic">
                                {t('lutherie.notListed')}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div>
                  <h5 className="text-[10px] font-bold text-encre-noire uppercase mb-1">{t('lutherie.toolsToPrepareHeader')}</h5>
                  {missingOutils.size === 0 ? <span className="text-[9px] italic opacity-50">{t('lutherie.noneBadge')}</span> : (
                    <ul className="flex flex-col gap-1 text-[10px]">
                      {Array.from(missingOutils).map((outilNom, i) => {
                        const found = tools.find(tTool => tTool.nom?.toLowerCase().trim() === outilNom.toLowerCase().trim());
                        return (
                          <li key={i} className="bg-white px-2 py-1 rounded border border-encre-noire/15 flex items-center justify-between gap-2">
                            <span className="font-bold flex items-center gap-1.5 text-stone-800">
                              <span>🛠️</span> {outilNom}
                            </span>
                            {found ? (
                              <div className="flex items-center gap-1.5 shrink-0 text-[9px]">
                                <span className={`px-1.5 py-0.5 rounded font-black uppercase ${
                                  found.isResident ? 'bg-cordel-vert/15 text-cordel-vert' : 'bg-cordel-ocre/15 text-cordel-ocre'
                                }`}>
                                  {found.isResident ? `🏠 ${t('lutherieUi.toolAtLocalBadge')}` : `🚗 ${t('lutherieUi.toolMobileBadge')}`}
                                </span>
                                {found.emplacement && (
                                  <span className="bg-stone-100 text-stone-800 px-1.5 py-0.5 rounded border border-stone-200 font-bold" title={t('lutherie.titleToolLocation')}>
                                    📍 {found.emplacement}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[9px] text-stone-400 italic">
                                {t('lutherie.notListed')}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </CordelCard>
          </div>
        </div>

        <PartWorkflowModal
          isOpen={!!selectedWorkflowSlot}
          onClose={() => setSelectedWorkflowSlot(null)}
          slot={selectedWorkflowSlot?.slot}
          invPart={inventoryParts?.find(p => p.id === selectedWorkflowSlot?.invPart?.id) || selectedWorkflowSlot?.invPart}
          project={project}
          model={model}
          profileData={profileData}
          onUpdateSlotWorkflow={handleUpdateSlotWorkflow}
          updatePartWorkflow={updatePartWorkflow}
          isValidator={isWorkshopValidator}
          validatorName={profileData?.prenom || profileData?.nom_complet || t('lutherieUi.defaultValidatorAdmin')}
          onFeedback={handleWorkflowFeedback}
        />

        {showBaptismModal && (
          <InstrumentBaptismModal
            project={project}
            model={model}
            onClose={() => setShowBaptismModal(false)}
            onValidate={(formData) => handleValidateBaptism(project, model, formData)}
          />
        )}

        {selectedVaralTutorial && (
          <FabricationCard
            fabrication={selectedVaralTutorial}
            onClose={() => setSelectedVaralTutorial(null)}
          />
        )}

        <AgendaToastBanner toast={toast} onClose={clearToast} floating />
      </div>
    );
  }

  // VUE LISTE : Projets d'atelier
  return (
    <>
      <ProjectListCards
        projects={projects}
        models={models}
        membersList={membersList}
        isAuthorized={isAuthorized}
        isAdding={isAdding}
        setIsAdding={setIsAdding}
        newProjectData={newProjectData}
        setNewProjectData={setNewProjectData}
        onCreateProject={handleCreateProject}
        onOpenProject={setEditingProject}
        onDeleteProject={handleDeleteProject}
      />
      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </>
  );
}
