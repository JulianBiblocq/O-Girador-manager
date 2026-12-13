import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { useTranslation } from '../LanguageContext';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import FabricationCard from '../FabricationCard';
import ArtisanatFicheCard from './ArtisanatFicheCard';
import {
  sortArtisanatDocuments,
  filterArtisanatDocuments
} from '../../utils/atelierArtisanatUtils';

/**
 * Composant AtelierArtisanat :
 * Galerie des fiches et tutoriels d'artisanat du Varal pour l'espace adhérent
 * (reliure de carnets de toadas, pochoirs, travail du cuir, accessoires).
 */
export default function AtelierArtisanat({ groupId, user, profileData: _profileData, onNavigateToVaral }) {
  const { t } = useTranslation();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFiche, setSelectedFiche] = useState(null);
  const canListen = Boolean(user?.uid || auth?.currentUser?.uid) || isDemoMode();

  // Synchronisation en temps réel des documents du groupe
  useEffect(() => {
    if (!groupId || !canListen) {
      setDocuments([]);
      setLoading(false);
      return undefined;
    }

    const q = query(collection(db, 'documents'), where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      setDocuments(sortArtisanatDocuments(fetched));
      setLoading(false);
    }, (err) => {
      console.error("AtelierArtisanat - Erreur Firestore documents :", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [groupId, canListen]);

  const artisanatFiches = useMemo(() => filterArtisanatDocuments(documents), [documents]);

  if (loading) {
    return (
      <div className="py-12 text-center text-xs font-bold text-stone-500 animate-pulse">
        {t('lutherie.loadingYourWorkshop')}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 text-left">
      {/* En-tête de section Artisanat */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-[#fdfaf2] border-2 border-encre-noire p-4 shadow-[3px_3px_0px_0px_#181716] rounded-[var(--theme-border-radius)]">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl">🎨</span>
            <h3 className="font-heading font-black text-lg text-cordel-wood uppercase tracking-wider">
              {t('workshopMember.craftsHeaderTitle')}
            </h3>
          </div>
          <p className="text-xs text-stone-600 mt-1 max-w-2xl leading-relaxed">
            {t('workshopMember.craftsHeaderSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] uppercase font-black text-cordel-master-dark bg-white border border-encre-noire px-2.5 py-1 rounded shadow-2xs">
            {t(
              artisanatFiches.length > 1 ? 'wardrobeUi.craftsCountPlural' : 'wardrobeUi.craftsCountSingular',
              { count: artisanatFiches.length }
            )}
          </span>
          {onNavigateToVaral && (
            <CordelButton
              variant="default"
              onClick={onNavigateToVaral}
              className="text-xs font-bold px-3 py-1"
            >
              {t('workshopMember.btnOpenVaral')}
            </CordelButton>
          )}
        </div>
      </div>

      {/* Galerie des fiches ou état vide */}
      {artisanatFiches.length === 0 ? (
        <CordelCard
          variant="default"
          useExtremeBorder={true}
          className="p-8 sm:p-12 text-center max-w-xl mx-auto flex flex-col items-center gap-4 bg-white/70"
        >
          <div className="w-16 h-16 rounded-full bg-amber-100/80 border-2 border-dashed border-[var(--color-cordel-wood)] flex items-center justify-center text-3xl shadow-inner">
            🎨
          </div>
          <div className="space-y-1">
            <h4 className="font-heading font-black text-base text-cordel-wood uppercase tracking-wide">
              {t('workshopMember.emptyCraftsTitle')}
            </h4>
            <p className="text-xs text-stone-600 max-w-md leading-relaxed">
              {t('workshopMember.emptyCraftsDesc')}
            </p>
          </div>
        </CordelCard>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {artisanatFiches.map((fiche) => (
            <ArtisanatFicheCard
              key={fiche.id}
              fiche={fiche}
              onSelect={setSelectedFiche}
              t={t}
            />
          ))}
        </div>
      )}

      {/* Modale standard de tutoriel pas-à-pas */}
      {selectedFiche && (
        <FabricationCard
          fabrication={selectedFiche}
          onClose={() => setSelectedFiche(null)}
        />
      )}
    </div>
  );
}
