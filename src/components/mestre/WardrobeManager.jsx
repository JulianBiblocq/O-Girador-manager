import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { canEditWardrobeManagerTab } from '../../utils/wardrobePoleAccessUtils';
import {
  saveWardrobePiece,
  deleteWardrobePiece,
  createCoutureProject,
  updateCoutureProject,
  deleteCoutureProject
} from '../../services/wardrobeDomainService';
import { useTranslation } from '../LanguageContext';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import CostumeSizesTable from './CostumeSizesTable';
import CostumesAdminManager from './CostumesAdminManager';
import WardrobePhysicalStockSection from './WardrobePhysicalStockSection';
import { useAssociationSettings } from '../../hooks/useAssociationSettings';
import WardrobeBlock from '../association-settings/blocks/WardrobeBlock';
import useHardwareBack from '../../hooks/useHardwareBack';
import { useSuppliesData } from '../../hooks/useSuppliesData';
import SuppliesListView from '../inventory/SuppliesListView';
import WorkshopToolsListView from '../inventory/WorkshopToolsListView';
import useConfirm from '../../hooks/useConfirm';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import { useAssociationCurrency } from '../../hooks/useAssociationCurrency';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import WardrobeSubTabsBar from './WardrobeSubTabsBar';
import WardrobeCoutureProjectsSection from './WardrobeCoutureProjectsSection';

export default function WardrobeManager({
  user = null,
  groupId,
  role,
  isSystemAdmin,
  hasAccessCostumerie,
  profileData: externalProfileData = null,
  permissionsMatrice = null,
  effectiveUserTags = [],
  tagsDisponibles = [],
  breakGlassActive = false,
  onBack,
  activeTab,
  activeTabProp,
  hideSubTabs = false,
  associationConfig = null
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const { symbol: currencySymbol, formatAmount } = useAssociationCurrency(groupId);
  const [allUsers, setAllUsers] = useState([]);
  const [localTab, setLocalTab] = useState('inventory');

  const currentActiveTab = activeTabProp || activeTab || localTab;
  const shouldShowSubTabs = !hideSubTabs && !activeTab && !activeTabProp;
  const canListen = Boolean(user?.uid || auth?.currentUser?.uid) || isDemoMode();

  const profileData = useMemo(() => externalProfileData || ({
    groupId,
    role,
    isSystemAdmin,
    hasAccessCostumerie
  }), [externalProfileData, groupId, role, isSystemAdmin, hasAccessCostumerie]);

  const isAuthorized = canEditWardrobeManagerTab({
    activeTab: currentActiveTab,
    profileData,
    permissionsMatrice,
    effectiveUserTags,
    tagsDisponibles,
    breakGlassActive,
    groupId,
    role,
    isSystemAdmin,
    hasAccessCostumerie
  });
  
  const {
    formData,
    handleChange,
    handleSave,
    saving: savingSettings
  } = useAssociationSettings(groupId, isAuthorized, onBack, t);

  const {
    supplies, tools, loading: suppliesLoading,
    addSupply, updateSupply, deleteSupply, adjustSupplyStock,
    addTool, updateTool, deleteTool
  } = useSuppliesData(groupId, 'costumerie');

  // Costume Inventory State
  const [costumes, setCostumes] = useState([]);
  const [showCostumeForm, setShowCostumeForm] = useState(false);
  const [editingCostume, setEditingCostume] = useState(null);
  const [costumeForm, setCostumeForm] = useState({
    type: '',
    taille: 'M',
    etat: 'Bon',
    statut: 'local',
    emprunteurId: ''
  });

  // Couture Projects State
  const [projects, setProjects] = useState([]);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [projectForm, setProjectForm] = useState({
    name: '',
    needs: '',
    cost: 0,
    status: 'a_commencer'
  });

  const [saving, setSaving] = useState(false);

  useHardwareBack(showCostumeForm, () => setShowCostumeForm(false));
  useHardwareBack(showProjectForm, () => setShowProjectForm(false));

  // 1. Récupérer Users
  useEffect(() => {
    if (!groupId || !canListen) return undefined;
    const q = query(collection(db, 'users'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      fetched.sort((a, b) => `${a.prenom} ${a.nom}`.localeCompare(`${b.prenom} ${b.nom}`));
      setAllUsers(fetched);
    }, (error) => {
      console.warn("WardrobeManager - Query users warning:", error?.message || error);
    });
    return () => unsubscribe();
  }, [groupId, canListen]);

  // 2. Récupérer Costume Pieces Inventory
  useEffect(() => {
    if (!groupId || !canListen) return undefined;
    const q = query(collection(db, 'wardrobeInventory'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setCostumes(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
    }, (error) => {
      console.warn("WardrobeManager - Query wardrobeInventory warning:", error?.message || error);
    });
    return () => unsubscribe();
  }, [groupId, canListen]);

  // 3. Récupérer Couture Projects
  useEffect(() => {
    if (!groupId || !canListen) return undefined;
    const q = query(collection(db, 'coutureProjects'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setProjects(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
    }, (error) => {
      console.warn("WardrobeManager - Query coutureProjects warning:", error?.message || error);
    });
    return () => unsubscribe();
  }, [groupId, canListen]);

  // Costume Piece handlers
  const handleCostumeSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!costumeForm.type.trim()) return;
    setSaving(true);
    try {
      const borrower = allUsers.find(u => u.id === costumeForm.emprunteurId);
      const payload = {
        groupId: groupId || '',
        type: (costumeForm.type || '').trim(),
        taille: costumeForm.taille || 'M',
        etat: costumeForm.etat || 'Bon',
        statut: costumeForm.statut || 'local',
        emprunteurId: costumeForm.statut === 'emprunte' ? (costumeForm.emprunteurId || '') : '',
        emprunteurNom: costumeForm.statut === 'emprunte' && borrower ? `${borrower.prenom || ''} ${borrower.nom || ''}`.trim() : ''
      };

      await saveWardrobePiece({
        groupId,
        pieceId: editingCostume?.id || null,
        pieceData: payload
      });

      setCostumeForm({ type: '', taille: 'M', etat: 'Bon', statut: 'local', emprunteurId: '' });
      setShowCostumeForm(false);
      setEditingCostume(null);
    } catch (err) {
      console.error("Error saving costume piece:", err);
      showToast(t('costumerie.erreurLorsDeLEnregistrement'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEditCostume = (piece) => {
    setEditingCostume(piece);
    setCostumeForm({
      type: piece.type,
      taille: piece.taille || 'M',
      etat: piece.etat || 'Bon',
      statut: piece.statut || 'local',
      emprunteurId: piece.emprunteurId || ''
    });
    setShowCostumeForm(true);
  };

  const handleDeleteCostume = async (id) => {
    const isOk = await confirm({
      title: t('wardrobeUi.deletePieceTitle'),
      message: t('wardrobeUi.deletePieceMessage'),
      confirmText: t('wardrobeUi.confirmDeleteBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!isOk) return;
    try {
      await deleteWardrobePiece({ groupId, pieceId: id });
    } catch (err) {
      console.error("Error deleting costume piece:", err);
      showToast(t('costumerie.erreurDeSuppression'), 'error');
    }
  };

  // Couture Project handlers
  const handleProjectSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!projectForm.name.trim()) return;

    try {
      if (editingProject) {
        await updateCoutureProject({
          groupId,
          projectId: editingProject.id,
          updates: { ...projectForm, cost: parseFloat(projectForm.cost) || 0 }
        });
      } else {
        await createCoutureProject({
          groupId,
          projectData: {
            ...projectForm,
            groupId,
            cost: parseFloat(projectForm.cost) || 0,
            createdAt: new Date().toISOString()
          }
        });
      }
      setShowProjectForm(false);
      setEditingProject(null);
    } catch (err) {
      console.error("Error saving project:", err);
      showToast(t('costumerie.erreurDEnregistrement'), 'error');
    }
  };

  const handleEditProject = (proj) => {
    setEditingProject(proj);
    setProjectForm({
      name: proj.name,
      needs: proj.needs || '',
      cost: proj.cost || 0,
      status: proj.status || 'a_commencer'
    });
    setShowProjectForm(true);
  };

  const handleDeleteProject = async (id) => {
    const isOk = await confirm({
      title: t('wardrobeUi.deleteProjectTitle'),
      message: t('wardrobeUi.deleteProjectMessage'),
      confirmText: t('wardrobeUi.confirmDeleteBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!isOk) return;
    try {
      await deleteCoutureProject({ groupId, projectId: id });
    } catch (err) {
      console.error("Error deleting project:", err);
      showToast(t('costumerie.erreurDeSuppression'), 'error');
    }
  };

  if (!isAuthorized) {
    return (
      <div className="flex flex-col gap-4 text-left select-none w-full max-w-3xl mx-auto mt-4">
        <CordelCard variant="default" useExtremeBorder={true} className="p-8">
          <h2 className="text-sm font-black text-red-700 uppercase tracking-widest">
            {t('costumerie.accesRefuse')}
          </h2>
          <p className="text-xs opacity-75 mt-3 leading-relaxed">
            {t('costumerie.vousNAvezPasAcces')}
          </p>
          <div className="mt-6 flex justify-center">
            <CordelButton variant="default" onClick={onBack} className="text-xs">
              {t('costumerie.btnBackArrow')}
            </CordelButton>
          </div>
        </CordelCard>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 text-left w-full max-w-none select-none">
      {/* Top Header Bar */}
      <div className="flex justify-between items-center border-b-2 border-dashed border-cordel-master-dark/30 pb-2">
        <CordelButton variant="default" onClick={onBack} className="px-3 py-1 text-xs">
          {t('costumerie.btnBackArrowSimple')}
        </CordelButton>
        <span className="panel-title text-base font-extrabold tracking-wider text-cordel-wood uppercase">
          {t('costumerie.gestionDeLaCostumerie')}
        </span>
        <div className="w-12"></div>
      </div>

      {/* Navigation interne par onglets sous forme de ruban défilant */}
      {shouldShowSubTabs && (
        <WardrobeSubTabsBar
          currentActiveTab={currentActiveTab}
          onSelectTab={setLocalTab}
          t={t}
        />
      )}

      {/* TAB 1: COSTUME INVENTORY */}
      {currentActiveTab === 'inventory' && (
        <div className="flex flex-col gap-6">
          <div className="mb-2">
            <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="flex flex-col gap-2">
              <WardrobeBlock 
                formData={formData}
                handleChange={handleChange}
                saving={savingSettings}
              />
              <div className="flex justify-end">
                <CordelButton type="submit" variant="ocre" disabled={savingSettings} className="px-6 py-2 uppercase font-black tracking-wider text-xs shadow-[2px_2px_0px_0px_#181716]">
                  {savingSettings ? t('common.saving') : `💾 ${t('costumerie.btnSaveConfig')}`}
                </CordelButton>
              </div>
            </form>
          </div>

          {/* Section 1: Costumes & Pièces Management */}
          <div data-tour="costumerie-pieces-assign">
            <CostumesAdminManager
              user={user}
              groupId={groupId}
              role={role}
              isSystemAdmin={isSystemAdmin}
              hasAccessCostumerie={hasAccessCostumerie}
              profileData={profileData}
              permissionsMatrice={permissionsMatrice}
              effectiveUserTags={effectiveUserTags}
              tagsDisponibles={tagsDisponibles}
              breakGlassActive={breakGlassActive}
              associationConfig={associationConfig || formData}
              onBack={onBack}
            />
          </div>

          {/* Section 2: Physical Items Inventory & CSV Export */}
          <div data-tour="costumerie-pieces-table">
            <WardrobePhysicalStockSection
              costumes={costumes}
              allUsers={allUsers}
              showCostumeForm={showCostumeForm}
              setShowCostumeForm={setShowCostumeForm}
              editingCostume={editingCostume}
              setEditingCostume={setEditingCostume}
              costumeForm={costumeForm}
              setCostumeForm={setCostumeForm}
              saving={saving}
              handleCostumeSubmit={handleCostumeSubmit}
              handleEditCostume={handleEditCostume}
              handleDeleteCostume={handleDeleteCostume}
              t={t}
            />
          </div>
        </div>
      )}

      {/* ONGLET 2 : PROJETS COUTURE */}
      {currentActiveTab === 'couture' && (
        <WardrobeCoutureProjectsSection
          projects={projects}
          showProjectForm={showProjectForm}
          setShowProjectForm={setShowProjectForm}
          editingProject={editingProject}
          setEditingProject={setEditingProject}
          projectForm={projectForm}
          setProjectForm={setProjectForm}
          saving={saving}
          handleProjectSubmit={handleProjectSubmit}
          handleEditProject={handleEditProject}
          handleDeleteProject={handleDeleteProject}
          formatAmount={formatAmount}
          currencySymbol={currencySymbol}
          t={t}
        />
      )}

      {/* TAB 3: MEMBERS SIZES TABLE */}
      {currentActiveTab === 'sizes' && (
        <div className="w-full">
          <CostumeSizesTable
            allUsers={allUsers}
            profileData={profileData}
            permissionsMatrice={permissionsMatrice}
            effectiveUserTags={effectiveUserTags}
            tagsDisponibles={tagsDisponibles}
            breakGlassActive={breakGlassActive}
          />
        </div>
      )}
      {/* TAB 4: MATIERES PREMIERES */}
      {currentActiveTab === 'supplies' && (
        <div className="flex flex-col gap-6">
          <SuppliesListView 
            supplies={supplies} 
            loading={suppliesLoading} 
            addSupply={addSupply} 
            updateSupply={updateSupply} 
            deleteSupply={deleteSupply} 
            adjustSupplyStock={adjustSupplyStock}
            domaine="costumerie"
          />
        </div>
      )}

      {/* TAB 5: OUTILLAGE */}
      {currentActiveTab === 'tools' && (
        <div className="flex flex-col gap-6">
          <WorkshopToolsListView 
            tools={tools} 
            loading={suppliesLoading} 
            addTool={addTool} 
            updateTool={updateTool} 
            deleteTool={deleteTool} 
            domaine="costumerie"
          />
        </div>
      )}
      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}
