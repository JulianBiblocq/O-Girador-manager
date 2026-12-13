import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { isBlockedByOnboardingSas } from '../../utils/wardrobePoleAccessUtils';
import { recordCraftedCostumePiece } from '../../services/wardrobeDomainService';
import { useTranslation } from '../LanguageContext';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import { useAssociationCurrency } from '../../hooks/useAssociationCurrency';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import PieceTutorialModal from './PieceTutorialModal';
import CollectiveCraftCounterCard from './CollectiveCraftCounterCard';
import CollectiveTutorialsGrid from './CollectiveTutorialsGrid';
import { getDefaultCoutureTutos } from '../../utils/atelierCoutureUtils';

/**
 * Vue adaptée pour le Vestiaire en mode 'collective_workshop' (Confection collective & Atelier).
 * Affiche le récapitulatif déclaratif des pièces confectionnées, le chantier collectif textile
 * de la troupe (`coutureProjects`) et les fiches tutoriels multi-univers.
 */
export default function CollectiveWorkshopView({
  userId,
  groupId,
  profileData = {},
  workshops = [],
  costumes: _costumes = [],
  onNavigateToTab,
  onNavigateToPole,
  onBack
}) {
  const { t } = useTranslation();
  const { toast, showToast, clearToast } = useAgendaToast();
  const { formatAmount } = useAssociationCurrency(groupId);

  const initialCount = profileData?.piecesConfectionneesCount || 0;
  const [piecesCount, setPiecesCount] = useState(initialCount);
  const [updatingCount, setUpdatingCount] = useState(false);
  const [isEditingCount, setIsEditingCount] = useState(false);
  const [manualCountInput, setManualCountInput] = useState(String(initialCount));

  const [coutureProjects, setCoutureProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [activeTutorial, setActiveTutorial] = useState(null);

  useEffect(() => {
    const count = profileData?.piecesConfectionneesCount || 0;
    setPiecesCount(count);
    setManualCountInput(String(count));
  }, [profileData?.piecesConfectionneesCount]);

  const canListen = Boolean(userId || auth?.currentUser?.uid) || isDemoMode();
  const isSasBlocked = isBlockedByOnboardingSas(profileData);

  // Écoute en temps réel des projets de confection collective de la troupe
  useEffect(() => {
    if (!groupId || !canListen) {
      setCoutureProjects([]);
      setLoadingProjects(false);
      return undefined;
    }

    const q = query(collection(db, 'coutureProjects'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      fetched.sort((a, b) => {
        if (a.status === 'en_cours' && b.status !== 'en_cours') return -1;
        if (b.status === 'en_cours' && a.status !== 'en_cours') return 1;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
      setCoutureProjects(fetched);
      setLoadingProjects(false);
    }, (error) => {
      console.warn("CollectiveWorkshopView - Erreur snapshot coutureProjects :", error);
      setLoadingProjects(false);
    });

    return () => unsubscribe();
  }, [groupId, canListen]);

  // Mise à jour du compteur déclaratif via callable sécurisée
  const handleUpdatePiecesCount = async (newVal) => {
    if (!userId || isSasBlocked) return;
    const sanitizedVal = Math.max(0, parseInt(newVal, 10) || 0);
    setPiecesCount(sanitizedVal);
    setUpdatingCount(true);

    try {
      await recordCraftedCostumePiece({
        groupId,
        targetUserId: userId,
        count: sanitizedVal
      });
    } catch (err) {
      console.error("CollectiveWorkshopView - Erreur recordCraftedCostumePiece :", err);
      setPiecesCount(profileData?.piecesConfectionneesCount || 0);
      showToast(t('wardrobeUi.saveContributionError', { message: err?.message || String(err) }), 'error');
    } finally {
      setUpdatingCount(false);
      setIsEditingCount(false);
    }
  };

  // Liste combinée des tutoriels (workshops Firestore ou fiches génériques multi-univers)
  const allTutorials = workshops && workshops.length > 0 ? workshops : getDefaultCoutureTutos(t);

  return (
    <div className="flex flex-col gap-4 text-left select-none w-full max-w-none">
      {/* 1. En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b-2 border-dashed border-cordel-master-dark/30 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-heading font-black tracking-wider text-cordel-wood uppercase">
              {t('costumerie.atelierCostumesConfections')}
            </h2>
            <span className="theme-stamp-badge bg-emerald-800 text-white text-[8px] uppercase tracking-wider">
              {t('costumerie.parcMutualise')}
            </span>
          </div>
          <p className="text-[10px] text-cordel-master-dark opacity-75 mt-0.5">
            {t('costumerie.costumesConfectionnesPourLeStock')}
          </p>
        </div>
        {onBack && (
          <CordelButton variant="default" onClick={onBack} className="px-3 py-1 text-xs font-bold uppercase self-start sm:self-center">
            {t('costumerie.btnBackArrowSimple')}
          </CordelButton>
        )}
      </div>

      {/* 2. Raccourcis d'accès aux tutoriels et patrons (Varal & Atelier) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            if (onNavigateToTab) onNavigateToTab('atelier');
            else if (onNavigateToPole) onNavigateToPole('mon-espace', 'atelier');
          }}
          className="p-3 rounded-[var(--theme-border-radius,6px_8px_5px_7px)] border-2 border-cordel-wood/30 bg-cordel-bg hover:bg-white/60 hover:border-cordel-wood transition-all flex items-center justify-between gap-3 shadow-[1.5px_1.5px_0px_0px_#181716] group cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-2xl group-hover:scale-110 transition-transform shrink-0">🪡</span>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-black uppercase text-encre-noire tracking-wide">
                {t('costumerie.fichesTechniquesAtelier')}
              </span>
              <span className="text-[9px] text-cordel-master-dark/75 font-semibold truncate">
                {t('costumerie.tutorielsPasAPasVideos')}
              </span>
            </div>
          </div>
          <span className="text-xs text-cordel-wood font-extrabold shrink-0 group-hover:translate-x-0.5 transition-transform">
            {t('costumerie.ouvrir')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onNavigateToTab) onNavigateToTab('varal');
            else if (onNavigateToPole) onNavigateToPole('mon-espace', 'varal');
          }}
          className="p-3 rounded-[var(--theme-border-radius,6px_8px_5px_7px)] border-2 border-cordel-master-dark/20 bg-cordel-bg hover:bg-white/60 hover:border-cordel-master-dark transition-all flex items-center justify-between gap-3 shadow-[1.5px_1.5px_0px_0px_#181716] group cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-2xl group-hover:scale-110 transition-transform shrink-0">📁</span>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-black uppercase text-encre-noire tracking-wide">
                {t('costumerie.patronsDocumentsVaral')}
              </span>
              <span className="text-[9px] text-cordel-master-dark/75 font-semibold truncate">
                {t('costumerie.patronsDeCoutureTelechargeablesPdf')}
              </span>
            </div>
          </div>
          <span className="text-xs text-cordel-wood font-extrabold shrink-0 group-hover:translate-x-0.5 transition-transform">
            {t('costumerie.consulter')}
          </span>
        </button>
      </div>

      {/* 3. Compteur déclaratif : Pièces confectionnées par le membre */}
      <CollectiveCraftCounterCard
        piecesCount={piecesCount}
        isEditingCount={isEditingCount}
        setIsEditingCount={setIsEditingCount}
        manualCountInput={manualCountInput}
        setManualCountInput={setManualCountInput}
        updatingCount={updatingCount}
        onUpdatePiecesCount={handleUpdatePiecesCount}
        t={t}
      />

      {/* 4. Progression du chantier collectif textile de la troupe */}
      <CordelCard variant="default" useExtremeBorder={false} className="p-4 bg-cordel-bg">
        <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-dashed border-cordel-master-dark/15">
          <div className="flex items-center gap-1.5">
            <span className="text-base">🪡</span>
            <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood">
              {t('costumerie.chantierCollectifDeLaTroupe')}
            </h3>
          </div>
          <span className="text-[9px] uppercase font-bold text-cordel-master-dark/70">
            {coutureProjects.length} {t('costumerie.projetSEnregistreS')}
          </span>
        </div>

        {loadingProjects ? (
          <div className="py-4 text-center text-xs opacity-60 animate-pulse">
            {t('costumerie.chargementDesProjetsTextiles')}
          </div>
        ) : coutureProjects.length === 0 ? (
          <div className="p-4 rounded border border-dashed border-cordel-master-dark/20 text-center bg-white/40">
            <p className="text-xs italic text-cordel-master-dark/80">
              {t('costumerie.aucunChantierCoutureSpecifiqueN')}
            </p>
            <p className="text-[9.5px] text-cordel-master-dark/60 mt-1">
              {t('costumerie.lesConfectionsLibresSontLes')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {coutureProjects.map((proj) => {
              const isEnCours = proj.status === 'en_cours';
              const isTermine = proj.status === 'termine';

              return (
                <div
                  key={proj.id}
                  className={`p-3 rounded border transition-all text-left flex flex-col justify-between ${
                    isEnCours
                      ? 'bg-white border-amber-600/40 shadow-xs'
                      : isTermine
                        ? 'bg-emerald-50/50 border-emerald-600/30 opacity-80'
                        : 'bg-white/40 border-stone-200'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h4 className="text-xs font-black uppercase text-encre-noire leading-snug">
                        {proj.name}
                      </h4>
                      <span
                        className={`text-[8px] font-black uppercase px-2 py-0.5 rounded tracking-wide shrink-0 ${
                          isEnCours
                            ? 'bg-amber-700 text-white'
                            : isTermine
                              ? 'bg-emerald-800 text-white'
                              : 'bg-stone-300 text-stone-800'
                        }`}
                      >
                        {isEnCours
                          ? t('wardrobeUi.projectBadgeInProgress')
                          : isTermine
                            ? t('wardrobeUi.projectBadgeDone')
                            : t('wardrobeUi.projectBadgeToStart')}
                      </span>
                    </div>

                    {proj.needs && (
                      <p className="text-[10px] text-cordel-master-dark font-medium leading-relaxed mt-1">
                        <strong className="text-encre-noire">{t('costumerie.besoins')}</strong> {proj.needs}
                      </p>
                    )}
                  </div>

                  {proj.cost > 0 && (
                    <div className="mt-2 pt-1.5 border-t border-dashed border-cordel-master-dark/15 text-[9px] font-bold text-cordel-wood flex justify-between items-center">
                      <span>{t('costumerie.budgetPrevu')}</span>
                      <span>{formatAmount(proj.cost)}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CordelCard>

      {/* 5. Tutoriels de confection & Patrons disponibles */}
      <CollectiveTutorialsGrid
        tutorials={allTutorials}
        formatAmount={formatAmount}
        onSelectTutorial={setActiveTutorial}
        t={t}
      />

      {/* Modale de consultation d'un tutoriel */}
      {activeTutorial && (
        <PieceTutorialModal
          groupId={groupId}
          piece={{ name: activeTutorial.titre, tutorialNotes: activeTutorial.content }}
          workshop={activeTutorial}
          onClose={() => setActiveTutorial(null)}
        />
      )}

      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}
