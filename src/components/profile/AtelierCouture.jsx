import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { canAccessLot6Costumerie } from '../../utils/wardrobePoleAccessUtils';
import { deleteWorkshopTutorial } from '../../services/wardrobeDomainService';
import { useTranslation } from '../LanguageContext';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import WorkshopEditorModal from '../mestre/WorkshopEditorModal';
import ImageLightboxModal from '../ImageLightboxModal';
import useConfirm from '../../hooks/useConfirm';
import useHardwareBack from '../../hooks/useHardwareBack';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import { useAssociationCurrency } from '../../hooks/useAssociationCurrency';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import AtelierCoutureBookletBody from './AtelierCoutureBookletBody';

import { getEmbedVideoUrl, getFallbackCoutureTutorials } from '../../utils/atelierCoutureUtils';

export { getEmbedVideoUrl };

export default function AtelierCouture({
  user = null,
  groupId,
  activePiece,
  onClearActivePiece,
  onBack,
  profileData = null,
  role,
  isSystemAdmin,
  hasAccessCostumerie,
  permissionsMatrice = null,
  effectiveUserTags = [],
  tagsDisponibles = [],
  breakGlassActive = false
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const { formatAmount } = useAssociationCurrency(groupId);
  const [workshops, setWorkshops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState(new Set());

  // Lightbox State
  const [lightboxImage, setLightboxImage] = useState(null);

  // Editor Modal State
  const [showEditorModal, setShowEditorModal] = useState(false);
  const [editingWorkshop, setEditingWorkshop] = useState(null);

  useHardwareBack(showEditorModal, () => setShowEditorModal(false));
  useHardwareBack(!!lightboxImage, () => setLightboxImage(null));

  const canListen = Boolean(user?.uid || auth?.currentUser?.uid) || isDemoMode();
  const isAuthorized = canAccessLot6Costumerie({
    profileData: profileData || { groupId, role, isSystemAdmin, hasAccessCostumerie },
    permissionsMatrice,
    effectiveUserTags,
    tagsDisponibles,
    breakGlassActive,
    targetGroupId: groupId,
    hasAccessCostumerie
  });

  // Charger workshops from Firestore
  useEffect(() => {
    if (!groupId || !canListen) {
      setWorkshops([]);
      setLoading(false);
      return undefined;
    }
    const q = query(collection(db, 'workshops'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      fetched.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
      setWorkshops(fetched);
      setLoading(false);
    }, (err) => {
      console.error("AtelierCouture - Error loading workshops:", err);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [groupId, canListen]);

  // Gérer auto-expanding the activePiece redirect
  useEffect(() => {
    if (activePiece && !loading) {
      const matched = workshops.find(ws => 
        (ws.id === activePiece) ||
        ws.titre?.toLowerCase().includes(activePiece.toLowerCase())
      );

      if (matched) {
        setExpandedIds(new Set([matched.id]));
      } else {
        setExpandedIds(new Set([activePiece]));
      }

      const timer = setTimeout(() => {
        if (onClearActivePiece) onClearActivePiece();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [activePiece, loading, workshops]);

  const toggleExpand = (id) => {
    setExpandedIds(prev => {
      const updated = new Set(prev);
      if (updated.has(id)) {
        updated.delete(id);
      } else {
        updated.add(id);
      }
      return updated;
    });
  };

  const handleOpenAddTutorial = () => {
    setEditingWorkshop(null);
    setShowEditorModal(true);
  };

  const handleOpenEditTutorial = (ws, e) => {
    if (e) e.stopPropagation();
    setEditingWorkshop(ws);
    setShowEditorModal(true);
  };

  const handleDeleteTutorial = async (ws, e) => {
    if (e) e.stopPropagation();
    const isOk = await confirm({
      title: t('wardrobeUi.deleteTutorialTitle'),
      message: t('wardrobeUi.deleteTutorialMessage', { title: ws.titre || '' }),
      confirmText: t('wardrobeUi.confirmDeleteBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!isOk) return;

    try {
      await deleteWorkshopTutorial({ groupId, workshopId: ws.id });
    } catch (err) {
      console.error("Error deleting workshop:", err);
      showToast(t('costumerie.erreurLorsDeLaSuppression'), 'error');
    }
  };

  // Filtrer les tutoriels visibles (les adhérents ne voient que les fiches publiées)
  const visibleWorkshops = workshops.filter(ws => isAuthorized || ws.isPublished !== false);
  const fallbackTutorials = getFallbackCoutureTutorials(t);

  return (
    <div className="flex flex-col gap-4 text-left select-none w-full max-w-none">
      {/* Header */}
      <div className="flex justify-between items-center pb-2 border-b-2 border-dashed border-cordel-master-dark/30 gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-heading font-black tracking-wider text-cordel-wood uppercase">
            {t('costumerie.atelierCoutureBibliothequeDeTutoriels')}
          </h2>
          <p className="text-[10px] text-cordel-master-dark opacity-75">
            {t('costumerie.fichesTechniquesMultimediasListeDu')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isAuthorized && (
            <CordelButton
              type="button"
              variant="ocre"
              useExtremeBorder={true}
              onClick={handleOpenAddTutorial}
              className="text-[10px] px-3 py-1.5 font-black uppercase tracking-wider"
            >
              {t('costumerie.creerUnTutoriel')}
            </CordelButton>
          )}

          {onBack && (
            <CordelButton
              type="button"
              variant="default"
              onClick={onBack}
              className="text-[10px] px-3 py-1.5 font-bold uppercase tracking-wider"
            >
              {t('costumerie.btnBack')}
            </CordelButton>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-12">
          <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">{t('costumerie.chargementDesTutoriels')}</span>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {/* 1. Firestore Workshops List */}
          {visibleWorkshops.map(ws => {
            const isExpanded = expandedIds.has(ws.id);
            const embedVideo = getEmbedVideoUrl(ws.videoUrl);

            return (
              <CordelCard
                key={ws.id}
                variant="default"
                useExtremeBorder={true}
                className={`p-5 transition-all ${isExpanded ? 'ring-2 ring-cordel-wood bg-white/60 dark:bg-black/40' : 'bg-white/30 dark:bg-black/20 hover:bg-white/40'}`}
              >
                {/* Booklet Header Bar */}
                <div
                  className="flex justify-between items-start cursor-pointer select-none gap-3"
                  onClick={() => toggleExpand(ws.id)}
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-heading font-black text-sm text-encre-noire flex items-center gap-2">
                        📖 {ws.titre}
                      </h3>
                      {ws.cost > 0 && (
                        <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] font-black uppercase">
                          {t('costumerie.cout')} {formatAmount(ws.cost)}
                        </span>
                      )}
                      {isAuthorized && (
                        <span className={`theme-stamp-badge text-[8px] uppercase ${ws.isPublished !== false ? 'theme-stamp-badge-dark' : 'theme-stamp-badge-ocre'}`}>
                          {ws.isPublished !== false ? t('wardrobeUi.statusPublished') : t('wardrobeUi.statusDraft')}
                        </span>
                      )}
                    </div>

                    {ws.description && (
                      <p className="text-xs text-cordel-master-dark font-medium italic opacity-90">
                        {ws.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isAuthorized && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => handleOpenEditTutorial(ws, e)}
                          className="text-[9px] font-bold uppercase bg-amber-100 text-amber-900 px-2 py-1 rounded border border-amber-400 hover:bg-amber-200 cursor-pointer"
                          title={t('costumerie.modifierCeTutoriel')}
                        >
                          {t('costumerie.btnEditPencil')}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteTutorial(ws, e)}
                          className="text-[9px] font-bold uppercase bg-red-100 text-red-900 px-2 py-1 rounded border border-red-400 hover:bg-red-200 cursor-pointer"
                          title={t('costumerie.supprimerCeTutoriel')}
                        >
                          🗑️
                        </button>
                      </div>
                    )}

                    <span className="text-[10px] font-black uppercase text-cordel-wood bg-cordel-bg px-2.5 py-1 rounded border border-cordel-master-dark/30">
                      {isExpanded ? t('wardrobeUi.hideBooklet') : t('wardrobeUi.viewBooklet')}
                    </span>
                  </div>
                </div>

                {/* Contenu complet du livret */}
                {isExpanded && (
                  <AtelierCoutureBookletBody
                    workshop={ws}
                    embedVideo={embedVideo}
                    onSelectLightboxImage={setLightboxImage}
                    t={t}
                  />
                )}
              </CordelCard>
            );
          })}

          {/* 2. Fiches génériques intégrées de secours */}
          {Object.entries(fallbackTutorials).map(([key, value]) => {
            const hasFirestoreOverride = visibleWorkshops.some(ws =>
              (ws.titre || '').toLowerCase().includes(key.toLowerCase())
            );
            if (hasFirestoreOverride) return null;

            const isExpanded = expandedIds.has(key);

            return (
              <CordelCard
                key={key}
                variant="default"
                useExtremeBorder={true}
                className={`p-5 transition-all ${isExpanded ? 'ring-2 ring-cordel-wood bg-white/50 dark:bg-black/30' : 'bg-white/20'}`}
              >
                <div
                  className="flex justify-between items-start cursor-pointer select-none gap-3"
                  onClick={() => toggleExpand(key)}
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <h3 className="font-heading font-black text-sm text-encre-noire flex items-center gap-2">
                      {value.titre}
                    </h3>
                    <p className="text-xs text-cordel-master-dark font-medium italic opacity-90">
                      {value.description}
                    </p>
                  </div>
                  <span className="text-[10px] font-black uppercase text-cordel-wood bg-cordel-bg px-2.5 py-1 rounded border border-cordel-master-dark/30 shrink-0">
                    {isExpanded ? t('wardrobeUi.hideBooklet') : t('wardrobeUi.viewBooklet')}
                  </span>
                </div>

                {isExpanded && (
                  <div className="mt-4 pt-4 border-t-2 border-dashed border-cordel-master-dark/20 flex flex-col gap-4 text-xs text-encre-noire leading-relaxed">
                    <div className="bg-amber-50/70 p-3.5 rounded border border-dashed border-amber-600/30 flex flex-col gap-1.5">
                      <h4 className="font-heading font-black text-xs text-cordel-wood uppercase tracking-wider">
                        {t('costumerie.materielNecessaire')}
                      </h4>
                      <div className="whitespace-pre-wrap font-medium opacity-90 pl-1">
                        {value.materiel}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <h4 className="font-heading font-black text-xs text-cordel-wood uppercase tracking-wider">
                        {t('costumerie.etapesDeFabricationPasA')}
                      </h4>
                      <div className="bg-white/60 p-4 rounded border border-dashed border-cordel-master-dark/20 whitespace-pre-wrap leading-relaxed">
                        {value.content}
                      </div>
                    </div>
                  </div>
                )}
              </CordelCard>
            );
          })}
        </div>
      )}

      {/* Editor Modal */}
      {showEditorModal && (
        <WorkshopEditorModal
          groupId={groupId}
          workshop={editingWorkshop}
          onClose={() => setShowEditorModal(false)}
        />
      )}

      {/* Lightbox Modal for Patrons & Images */}
      {lightboxImage && (
        <ImageLightboxModal
          imageUrl={lightboxImage}
          onClose={() => setLightboxImage(null)}
        />
      )}

      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}
