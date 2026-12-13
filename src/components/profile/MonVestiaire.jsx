import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { isBlockedByOnboardingSas } from '../../utils/wardrobePoleAccessUtils';
import {
  resolveCostumeFilterTabs,
  translateCostumeTargetCategory
} from '../../utils/wardrobeDisplayUtils';
import { useTranslation } from '../LanguageContext';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import PieceTutorialModal from './PieceTutorialModal';
import CostumeVisualizer from './CostumeVisualizer';
import CostumePieceActionModal from './CostumePieceActionModal';
import PostEventCostumeReturnModal from './PostEventCostumeReturnModal';
import CollectiveWorkshopView from './CollectiveWorkshopView';

/**
 * Composant interactif du Vestiaire pour les adhérents.
 * Supporte les modes :
 * - 'personal' : mannequin visuel SVG, checklist des pièces personnelles possédées.
 * - 'collective_workshop' : confections déclaratives pour la troupe, chantiers textiles et tutoriels.
 */
export default function MonVestiaire({
  user = null,
  userId,
  groupId,
  userChecklist = {},
  userSection: _userSection = '',
  userEmail = '',
  onBack,
  wardrobeMemberMode = 'personal',
  associationData = null,
  profileData = {},
  onNavigateToTab = null,
  onNavigateToPole = null
}) {
  const { t } = useTranslation();
  const { toast, showToast, clearToast } = useAgendaToast();
  const [costumes, setCostumes] = useState([]);
  const [workshops, setWorkshops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFilter, setSelectedFilter] = useState('tous');
  const [viewMode, setViewMode] = useState('visual');

  const [activeTutorialPiece, setActiveTutorialPiece] = useState(null);
  const [activeTutorialWorkshop, setActiveTutorialWorkshop] = useState(null);
  const [actionPiece, setActionPiece] = useState(null);
  const [updatingPiece, setUpdatingPiece] = useState(null);

  const [returnEvent, setReturnEvent] = useState(null);
  const [showReturnModal, setShowReturnModal] = useState(false);

  const canListen = Boolean(user?.uid || userId || auth?.currentUser?.uid) || isDemoMode();
  const isSasBlocked = isBlockedByOnboardingSas(profileData);

  // Détection du paramètre eventId dans l'URL pour la déclaration post-prestation
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const eventIdFromUrl = searchParams.get('eventId');

    if (!eventIdFromUrl || !canListen || !groupId) {
      setReturnEvent(null);
      setShowReturnModal(false);
      return undefined;
    }

    const eventRef = doc(db, 'events', eventIdFromUrl);
    const unsub = onSnapshot(eventRef, (docSnap) => {
      if (
        docSnap.exists() &&
        String(docSnap.data()?.groupId || '').trim().toLowerCase() === String(groupId).trim().toLowerCase()
      ) {
        setReturnEvent({ id: docSnap.id, ...docSnap.data() });
        setShowReturnModal(true);
      } else {
        setReturnEvent(null);
        setShowReturnModal(false);
      }
    }, (err) => {
      console.error("MonVestiaire - Erreur écoute événement pour tenue :", err);
    });

    return () => unsub();
  }, [canListen, groupId]);

  // 1. Récupérer les costumes de l'association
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
      console.error("MonVestiaire - Error loading costumes:", err);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [groupId, canListen]);

  // 2. Récupérer les tutoriels de l'atelier couture
  useEffect(() => {
    if (!groupId || !canListen) {
      setWorkshops([]);
      return undefined;
    }
    const q = query(collection(db, 'workshops'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setWorkshops(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
    }, (err) => {
      console.error("MonVestiaire - Error loading workshops:", err);
    });
    return () => unsubscribe();
  }, [groupId, canListen]);

  // Bascule d'état de la checklist personnelle (bloqué dans le sas d'onboarding)
  const handleTogglePiece = async (costumeId, pieceId, currentValue) => {
    if (!userId || isSasBlocked) return;
    const keyPath = `${costumeId}.${pieceId}`;
    setUpdatingPiece(keyPath);

    try {
      const userRef = doc(db, 'users', userId);
      await updateDoc(userRef, {
        [`userCostumeChecklist.${keyPath}`]: !currentValue
      });
    } catch (err) {
      console.error("MonVestiaire - Error updating piece checklist:", err);
      showToast(t('wardrobeUi.updateChecklistError', { message: err?.message || String(err) }), 'error');
    } finally {
      setUpdatingPiece(null);
    }
  };

  // Ouverture de la modale tutoriel pour une pièce
  const handleOpenTutorial = (piece) => {
    const linkedWorkshop = workshops.find((ws) =>
      (piece.tutorialId && ws.id === piece.tutorialId) ||
      ws.titre?.toLowerCase().includes((piece.name || '').toLowerCase())
    );
    setActiveTutorialPiece(piece);
    setActiveTutorialWorkshop(linkedWorkshop || null);
  };

  const filterTabs = resolveCostumeFilterTabs(associationData, costumes, t);
  const filteredCostumes = (costumes || []).filter((c) => {
    if (selectedFilter === 'tous') return true;
    return (
      (c?.targetCategory || 'Tous').toLowerCase() === selectedFilter.toLowerCase() ||
      (c?.targetCategory || 'Tous') === 'Tous'
    );
  });

  // Rendu en mode 'collective_workshop' (Confection collective & Atelier)
  if (wardrobeMemberMode === 'collective_workshop') {
    return (
      <>
        <CollectiveWorkshopView
          userId={userId}
          groupId={groupId}
          profileData={profileData}
          workshops={workshops}
          costumes={costumes}
          onNavigateToTab={onNavigateToTab}
          onNavigateToPole={onNavigateToPole}
          onBack={onBack}
        />

        {showReturnModal && returnEvent && (
          <PostEventCostumeReturnModal
            event={returnEvent}
            userId={userId}
            userEmail={userEmail}
            groupId={groupId}
            profileData={profileData}
            onClose={() => setShowReturnModal(false)}
            onSuccess={() => {}}
          />
        )}
      </>
    );
  }

  const actionPieceChecked = actionPiece
    ? Boolean((userChecklist[actionPiece.costumeId] || {})[actionPiece.id])
    : false;

  return (
    <div className="flex flex-col gap-4 text-left select-none w-full max-w-none">
      {/* Barre d'en-tête */}
      <div className="flex justify-between items-center pb-2 border-b-2 border-dashed border-cordel-master-dark/30 gap-3">
        <div>
          <h2 className="text-base font-heading font-black tracking-wider text-cordel-wood uppercase">
            {t('costumerie.monVestiaireGardeRobe')}
          </h2>
          <p className="text-[10px] text-cordel-master-dark opacity-75">
            {t('costumerie.mannequinDHabillageVisuelValidation')}
          </p>
        </div>
        {onBack && (
          <CordelButton variant="default" onClick={onBack} className="px-3 py-1 text-xs font-bold uppercase">
            {t('costumerie.btnBackArrowSimple')}
          </CordelButton>
        )}
      </div>

      {/* Onglets de filtre et sélecteur de vue */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-dashed border-cordel-master-dark/15 pb-2">
        <div className="flex flex-wrap gap-1.5">
          {filterTabs.map((flt) => (
            <button
              key={flt.id}
              type="button"
              onClick={() => setSelectedFilter(flt.id)}
              className={`px-3 py-1 text-[10px] font-black uppercase tracking-wider rounded border transition-all cursor-pointer ${
                selectedFilter === flt.id
                  ? 'bg-cordel-wood text-white border-encre-noire shadow-[1px_1px_0px_0px_#181716]'
                  : 'bg-cordel-bg text-cordel-master-dark border-cordel-master-dark/30 hover:bg-white/40'
              }`}
            >
              {flt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 bg-white/40 p-1 rounded border border-cordel-master-dark/20 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('visual')}
            className={`px-2.5 py-1 text-[9px] font-black uppercase tracking-wider rounded transition-all cursor-pointer ${
              viewMode === 'visual'
                ? 'bg-cordel-wood text-white shadow-sm'
                : 'text-cordel-master-dark hover:bg-white/60'
            }`}
          >
            {t('costumerie.mannequin')}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`px-2.5 py-1 text-[9px] font-black uppercase tracking-wider rounded transition-all cursor-pointer ${
              viewMode === 'list'
                ? 'bg-cordel-wood text-white shadow-sm'
                : 'text-cordel-master-dark hover:bg-white/60'
            }`}
          >
            {t('costumerie.liste')}
          </button>
        </div>
      </div>

      {/* Affichage des costumes */}
      {loading ? (
        <div className="flex justify-center items-center py-12">
          <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">
            {t('costumerie.chargementDeVotreVestiaire')}
          </span>
        </div>
      ) : filteredCostumes.length === 0 ? (
        <CordelCard variant="default" useExtremeBorder={false} className="p-8 text-center bg-cordel-bg">
          <p className="text-xs italic text-cordel-master-dark/70">
            {costumes.length === 0
              ? t('wardrobeUi.noCostumeConfigured')
              : t('wardrobeUi.noCostumeInCategory')}
          </p>
        </CordelCard>
      ) : (
        <div className="flex flex-col gap-6">
          {filteredCostumes.map((costume) => {
            const pieces = costume.pieces || [];
            const mandatoryPieces = pieces.filter((p) => p.isMandatory !== false);
            const costumeChecklist = userChecklist[costume.id] || {};
            const checkedMandatoryCount = mandatoryPieces.filter((p) => Boolean(costumeChecklist[p.id])).length;
            const checkedTotalCount = pieces.filter((p) => Boolean(costumeChecklist[p.id])).length;
            const totalMandatory = mandatoryPieces.length;
            const isFullyValidated = totalMandatory > 0
              ? checkedMandatoryCount === totalMandatory
              : (pieces.length > 0 && checkedTotalCount === pieces.length);
            const progressPct = totalMandatory > 0
              ? Math.round((checkedMandatoryCount / totalMandatory) * 100)
              : (pieces.length > 0 ? Math.round((checkedTotalCount / pieces.length) * 100) : 0);

            return (
              <CordelCard
                key={costume.id}
                variant="default"
                useExtremeBorder={true}
                className={`p-4 flex flex-col gap-4 transition-all bg-cordel-bg ${
                  isFullyValidated ? 'ring-2 ring-emerald-600/80 bg-emerald-50/20' : ''
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-dashed border-cordel-master-dark/15 pb-2.5">
                  <div className="flex flex-col text-left">
                    <div className="flex items-center gap-2">
                      <h3 className="font-heading font-black text-sm text-encre-noire uppercase tracking-wider">
                        🎭 {costume.title}
                      </h3>
                      <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] uppercase">
                        {translateCostumeTargetCategory(costume.targetCategory || 'Tous', t)}
                      </span>
                    </div>
                    {costume.description && (
                      <p className="text-[10px] text-cordel-master-dark opacity-75 mt-0.5">
                        {costume.description}
                      </p>
                    )}
                  </div>

                  {isFullyValidated ? (
                    <div className="animate-bounce flex items-center gap-1.5 self-start sm:self-center">
                      <span className="theme-stamp-badge bg-emerald-700 text-white text-[10px] px-3 py-1 font-black uppercase tracking-widest border border-emerald-900 shadow-[2px_2px_0px_0px_#064e3b]">
                        {t('costumerie.costumeValide')}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[10px] font-extrabold text-cordel-wood self-start sm:self-center">
                      {t('costumerie.progression')} {checkedMandatoryCount}/{totalMandatory} {t('costumerie.obligatoireS')}
                    </div>
                  )}
                </div>

                {/* Barre de progression */}
                <div className="w-full bg-cordel-master-dark/10 h-2.5 rounded-full overflow-hidden border border-cordel-master-dark/20 relative">
                  <div
                    className={`h-full transition-all duration-500 ${
                      isFullyValidated ? 'bg-emerald-600' : 'bg-cordel-wood'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {viewMode === 'visual' ? (
                  <div className="flex flex-col items-center gap-3">
                    <CostumeVisualizer
                      costume={costume}
                      checklist={costumeChecklist}
                      onSelectPiece={(piece) => setActionPiece({ ...piece, costumeId: costume.id })}
                    />
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 mt-1">
                    <span className="text-[9px] font-black uppercase tracking-widest text-cordel-master-dark opacity-70">
                      {t('costumerie.piecesRequises')}{pieces.length}) :
                    </span>

                    {pieces.length === 0 ? (
                      <span className="text-[10px] italic opacity-60">{t('costumerie.aucunePieceDefiniePourCe')}</span>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {pieces.map((piece) => {
                          const isChecked = Boolean(costumeChecklist[piece.id]);
                          const isUpdating = updatingPiece === `${costume.id}.${piece.id}`;

                          return (
                            <div
                              key={piece.id}
                              className={`p-2.5 rounded border border-dashed flex items-center justify-between gap-2 text-left transition-all ${
                                isChecked
                                  ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-600/40'
                                  : 'bg-white/40 dark:bg-black/10 border-cordel-master-dark/20'
                              }`}
                            >
                              <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={isUpdating || isSasBlocked}
                                  onChange={() => handleTogglePiece(costume.id, piece.id, isChecked)}
                                  className="h-4 w-4 accent-cordel-wood cursor-pointer shrink-0"
                                />
                                <div className="flex flex-col min-w-0">
                                  <span
                                    className={`text-xs font-bold truncate ${
                                      isChecked ? 'line-through opacity-60 text-encre-noire' : 'text-encre-noire'
                                    }`}
                                  >
                                    {piece.name}
                                  </span>
                                  {(piece.description || piece.tutorialNotes) && (
                                    <span className="text-[9px] text-cordel-wood font-semibold truncate opacity-90">
                                      {piece.description || piece.tutorialNotes}
                                    </span>
                                  )}
                                  <span className="text-[8px] font-semibold text-cordel-master-dark opacity-70">
                                    {piece.isMandatory !== false ? t('costumerie.obligatoire') : t('costumerie.optionnel')}
                                  </span>
                                </div>
                              </label>

                              <button
                                type="button"
                                onClick={() => handleOpenTutorial(piece)}
                                className="text-[9px] font-black uppercase tracking-wider bg-cordel-wood text-white hover:bg-cordel-wood/90 border border-encre-noire px-2.5 py-1 rounded shadow-[1.5px_1.5px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer shrink-0 flex items-center gap-1"
                                title={t('costumerie.voirLeTutorielDeFabrication')}
                              >
                                {t('costumerie.tutorielDeFabrication')}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </CordelCard>
            );
          })}
        </div>
      )}

      {/* Modale d'action pièce sur le mannequin */}
      <CostumePieceActionModal
        actionPiece={actionPiece}
        isChecked={actionPieceChecked}
        isSasBlocked={isSasBlocked}
        onTogglePiece={handleTogglePiece}
        onOpenTutorial={handleOpenTutorial}
        onClose={() => setActionPiece(null)}
        t={t}
      />

      {/* Modale tutoriel */}
      {activeTutorialPiece && (
        <PieceTutorialModal
          groupId={groupId}
          piece={activeTutorialPiece}
          workshop={activeTutorialWorkshop}
          onClose={() => {
            setActiveTutorialPiece(null);
            setActiveTutorialWorkshop(null);
          }}
        />
      )}

      {/* Modale de déclaration de retour de costume post-événement */}
      {showReturnModal && returnEvent && (
        <PostEventCostumeReturnModal
          event={returnEvent}
          userId={userId}
          userEmail={userEmail}
          groupId={groupId}
          profileData={profileData}
          onClose={() => setShowReturnModal(false)}
          onSuccess={() => {}}
        />
      )}

      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}
