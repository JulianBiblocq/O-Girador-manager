import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { useTranslation } from '../LanguageContext';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import useConfirm from '../../hooks/useConfirm';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import CostumeEditorModal from './CostumeEditorModal';
import CostumeModelCard from './CostumeModelCard';
import { canAccessLot6Costumerie } from '../../utils/wardrobePoleAccessUtils';
import { getDefaultCostumeTargetCategory } from '../../utils/wardrobeDisplayUtils';
import {
  createCostumeModel,
  updateCostumeModel,
  deleteCostumeModel
} from '../../services/wardrobeDomainService';

/**
 * CostumesAdminManager Component
 * Admin tool for creating Costumes and adding/configuring Pièces (Obligatoire/Optionnelle)
 * and linking them to Atelier Couture tutorial notes or workshops.
 */
export default function CostumesAdminManager({
  user = null,
  groupId,
  role,
  isSystemAdmin,
  hasAccessCostumerie,
  profileData = null,
  permissionsMatrice = null,
  effectiveUserTags = [],
  tagsDisponibles = [],
  breakGlassActive = false,
  associationConfig = null,
  onBack = null
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const [costumes, setCostumes] = useState([]);
  const [workshops, setWorkshops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const canListen = Boolean(user?.uid || auth?.currentUser?.uid) || isDemoMode();
  const isAuthorized = canAccessLot6Costumerie({
    profileData: profileData || { groupId, role, isSystemAdmin, hasAccessCostumerie },
    permissionsMatrice,
    effectiveUserTags,
    tagsDisponibles,
    breakGlassActive,
    targetGroupId: groupId,
    tabId: 'wardrobe-models',
    hasAccessCostumerie
  });

  const defaultTargetCategory = getDefaultCostumeTargetCategory(associationConfig);

  // État du formulaire de modèle de costume
  const [showCostumeModal, setShowCostumeModal] = useState(false);
  const [editingCostume, setEditingCostume] = useState(null);
  const [costumeForm, setCostumeForm] = useState({
    title: '',
    targetCategory: defaultTargetCategory,
    description: '',
    pieces: []
  });

  // New Piece Form State inside modal
  const [pieceForm, setPieceForm] = useState({
    id: null,
    name: '',
    emplacement: 'torse',
    isMandatory: true,
    description: '',
    tutorialId: ''
  });

  // Récupérer costumes
  useEffect(() => {
    if (!groupId || !canListen) {
      setCostumes([]);
      setLoading(false);
      return undefined;
    }
    const q = query(collection(db, 'costumes'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      fetched.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
      setCostumes(fetched);
      setLoading(false);
    }, (err) => {
      console.error("CostumesAdminManager - Erreur récupération costumes :", err);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [groupId, canListen]);

  // Récupérer workshops for tutorial linking
  useEffect(() => {
    if (!groupId || !canListen) {
      setWorkshops([]);
      return undefined;
    }
    const q = query(collection(db, 'workshops'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setWorkshops(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
    }, (err) => console.error(err));
    return () => unsubscribe();
  }, [groupId, canListen]);

  const handleOpenAddCostume = () => {
    setEditingCostume(null);
    setCostumeForm({ title: '', targetCategory: defaultTargetCategory, description: '', pieces: [] });
    setPieceForm({ id: null, name: '', emplacement: 'torse', isMandatory: true, description: '', tutorialId: '' });
    setShowCostumeModal(true);
  };

  const handleOpenEditCostume = (costume) => {
    setEditingCostume(costume);
    setCostumeForm({
      title: costume.title || '',
      targetCategory: costume.targetCategory || defaultTargetCategory,
      description: costume.description || '',
      pieces: costume.pieces || []
    });
    setPieceForm({ id: null, name: '', emplacement: 'torse', isMandatory: true, description: '', tutorialId: '' });
    setShowCostumeModal(true);
  };

  const handleAddPieceToCostume = () => {
    if (!pieceForm.name.trim()) return;
    const newPiece = {
      id: pieceForm.id || ('p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4)),
      name: pieceForm.name.trim(),
      emplacement: pieceForm.emplacement || 'torse',
      isMandatory: pieceForm.isMandatory,
      description: pieceForm.description.trim(),
      tutorialId: pieceForm.tutorialId || ''
    };

    setCostumeForm(prev => {
      const safePieces = Array.isArray(prev.pieces) ? prev.pieces : [];
      return pieceForm.id
        ? { ...prev, pieces: safePieces.map(p => p.id === pieceForm.id ? newPiece : p) }
        : { ...prev, pieces: [...safePieces, newPiece] };
    });

    setPieceForm({ id: null, name: '', emplacement: 'torse', isMandatory: true, description: '', tutorialId: '' });
  };

  const handleEditPiece = (piece) => {
    setPieceForm({
      id: piece.id,
      name: piece.name || '',
      emplacement: piece.emplacement || 'torse',
      isMandatory: piece.isMandatory !== false,
      description: piece.description || '',
      tutorialId: piece.tutorialId || ''
    });
  };

  const handleRemovePieceFromCostume = (pieceId) => {
    setCostumeForm(prev => ({
      ...prev,
      pieces: (prev.pieces || []).filter(p => p.id !== pieceId)
    }));
  };

  const handleSaveCostume = async (e) => {
    e.preventDefault();
    if (!costumeForm.title.trim()) {
      showToast(t('costumerie.veuillezSaisirUnTitrePour'), 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        groupId,
        title: costumeForm.title.trim(),
        targetCategory: costumeForm.targetCategory,
        description: costumeForm.description.trim(),
        pieces: costumeForm.pieces
      };

      if (editingCostume) {
        await updateCostumeModel({ groupId, costumeId: editingCostume.id, updates: payload });
      } else {
        await createCostumeModel({ groupId, costumeData: payload });
      }

      setShowCostumeModal(false);
    } catch (err) {
      console.error("Error saving costume:", err);
      showToast(t('wardrobeUi.saveCostumeError', { message: err?.message || String(err) }), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCostume = async (costumeId) => {
    const isOk = await confirm({
      title: t('wardrobeUi.deleteCostumeTitle'),
      message: t('wardrobeUi.deleteCostumeMessage'),
      confirmText: t('wardrobeUi.confirmDeleteBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!isOk) return;
    try {
      await deleteCostumeModel({ groupId, costumeId });
    } catch (err) {
      console.error("Error deleting costume:", err);
      showToast(t('wardrobeUi.deleteCostumeError', { message: err?.message || String(err) }), 'error');
    }
  };

  if (!isAuthorized) {
    return (
      <CordelCard variant="default" useExtremeBorder={true} className="p-8 max-w-3xl mx-auto mt-4 text-left">
        <h2 className="text-sm font-black text-red-700 uppercase tracking-widest">{t('costumerie.accesRefuse')}</h2>
        <p className="text-xs opacity-75 mt-3 leading-relaxed">{t('costumerie.vousNAvezPasAcces')}</p>
        {onBack && (
          <div className="mt-6 flex justify-center">
            <CordelButton variant="default" onClick={onBack} className="text-xs">{t('costumerie.btnBackArrow')}</CordelButton>
          </div>
        )}
      </CordelCard>
    );
  }

  return (
    <div className="flex flex-col gap-4 text-left select-none w-full">
      <div className="flex justify-between items-center pb-2 border-b border-dashed border-cordel-master-dark/15">
        <div>
          <h3 className="font-heading font-black text-sm text-cordel-wood uppercase tracking-wider">
            {t('costumerie.gestionDesCostumesPieces')}
          </h3>
          <p className="text-[10px] text-cordel-master-dark opacity-75">
            {t('costumerie.definissezLesCostumesDeLa')}
          </p>
        </div>
        <CordelButton
          type="button"
          variant="ocre"
          useExtremeBorder={true}
          onClick={handleOpenAddCostume}
          className="text-[10px] px-3 py-1.5 font-black uppercase tracking-wider shrink-0"
        >
          {t('costumerie.creerUnCostume')}
        </CordelButton>
      </div>

      {loading ? (
        <div className="py-8 text-center text-xs opacity-60 animate-pulse">{t('costumerie.chargementDesCostumes')}</div>
      ) : costumes.length === 0 ? (
        <CordelCard variant="default" useExtremeBorder={false} className="p-6 text-center bg-cordel-bg">
          <p className="text-xs italic text-cordel-master-dark/70">
            {t('costumerie.aucunCostumeCreeCliquezSur')}
          </p>
        </CordelCard>
      ) : (
        <div data-tour="costumerie-models-cards" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {costumes.map((costume) => (
            <CostumeModelCard
              key={costume.id}
              costume={costume}
              onEdit={handleOpenEditCostume}
              onDelete={handleDeleteCostume}
              t={t}
            />
          ))}
        </div>
      )}

      {showCostumeModal && (
        <CostumeEditorModal
          editingCostume={editingCostume}
          costumeForm={costumeForm}
          setCostumeForm={setCostumeForm}
          pieceForm={pieceForm}
          setPieceForm={setPieceForm}
          workshops={workshops}
          associationConfig={associationConfig}
          saving={saving}
          onAddPiece={handleAddPieceToCostume}
          onEditPiece={handleEditPiece}
          onRemovePiece={handleRemovePieceFromCostume}
          onSave={handleSaveCostume}
          onClose={() => setShowCostumeModal(false)}
          t={t}
        />
      )}

      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}
