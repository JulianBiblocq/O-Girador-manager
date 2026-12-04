/**
 * Bandeau accordéon Cordel « Repères & Atelier » affiché en haut d'un salon Quilombo :
 * - Rendu nul (0 boîte vide) si aucune playlist YouTube ni fiche/modèle de lutherie n'existe
 * - Replié par défaut sur mobile, chargement différé (lazy) de l'iframe YouTube à l'ouverture (< 140 lignes).
 */

import React, { useState } from 'react';
import { useTranslation } from '../../LanguageContext';
import useQuilomboSalonResources from '../../../hooks/useQuilomboSalonResources';
import FabricationCard from '../../FabricationCard';
import InstrumentModelCard from '../../InstrumentModelCard';
import DocumentViewerModal from '../../documents/DocumentViewerModal';

export default function QuilomboHeaderBanner({ groupId, pupitreId, pupitresList = [], linkedInstruments = [], profileData = null }) {
  const { t } = useTranslation();
  const { playlist, lutherieDocs, models, totalCount } = useQuilomboSalonResources(groupId, pupitreId, pupitresList, linkedInstruments);

  const [isOpen, setIsOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 768 : false));
  const [hasOpenedOnce, setHasOpenedOnce] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 768 : false));
  const [selectedModel, setSelectedModel] = useState(null);
  const [selectedFabDoc, setSelectedFabDoc] = useState(null);
  const [selectedViewerDoc, setSelectedViewerDoc] = useState(null);
  const [activeSection, setActiveSection] = useState('videos');

  if (!pupitreId || totalCount === 0) return null;

  const hasLutherie = models.length > 0 || lutherieDocs.length > 0;
  const effectiveSection = (activeSection === 'videos' && !playlist)
    ? 'lutherie'
    : (activeSection === 'lutherie' && !hasLutherie ? 'videos' : activeSection);

  const handleToggle = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (next) setHasOpenedOnce(true);
  };

  const handleOpenLutherieDoc = (docItem) => {
    const isRichFab = Boolean(docItem.contenuFabrication || (Array.isArray(docItem.etapesFabrication) && docItem.etapesFabrication.length > 0));
    if (isRichFab) setSelectedFabDoc(docItem);
    else setSelectedViewerDoc(docItem);
  };

  return (
    <>
      <div className="rounded-[8px_6px_10px_7px] border-2 border-encre-noire bg-cordel-bg-light shadow-[2px_2px_0px_0px_var(--encre-noire)] overflow-hidden select-none text-left">
        <button
          type="button" onClick={handleToggle} aria-expanded={isOpen}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 bg-cordel-bg hover:bg-cordel-hover transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm shrink-0">🧭</span>
            <span className="text-xs font-black uppercase tracking-wider text-cordel-wood truncate">
              {t('quilombo.bannerTitle')}
            </span>
            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-[var(--color-cordel-ocre)]/20 text-cordel-wood border border-cordel-wood/30 shrink-0">
              {totalCount}
            </span>
          </div>
          <span className="text-[10px] font-black text-encre-noire shrink-0">{isOpen ? '▲' : '▼'}</span>
        </button>

        {isOpen && (
          <div className="p-3 border-t border-dashed border-encre-noire/25 flex flex-col gap-3">
            {playlist && hasLutherie && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button" onClick={() => setActiveSection('videos')}
                  className={`px-2.5 py-1 rounded text-[10px] font-black uppercase tracking-wider border cursor-pointer transition-all ${
                    effectiveSection === 'videos' ? 'bg-cordel-wood text-white border-encre-noire' : 'bg-cordel-bg text-encre-noire border-encre-noire/30 hover:bg-cordel-hover'
                  }`}
                >
                  {t('quilombo.referenceVideosTab')}
                </button>
                <button
                  type="button" onClick={() => setActiveSection('lutherie')}
                  className={`px-2.5 py-1 rounded text-[10px] font-black uppercase tracking-wider border cursor-pointer transition-all ${
                    effectiveSection === 'lutherie' ? 'bg-cordel-wood text-white border-encre-noire' : 'bg-cordel-bg text-encre-noire border-encre-noire/30 hover:bg-cordel-hover'
                  }`}
                >
                  {t('quilombo.lutherieTab')} ({models.length + lutherieDocs.length})
                </button>
              </div>
            )}

            {effectiveSection === 'videos' && playlist && (hasOpenedOnce || isOpen) && (
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-cordel-wood">
                  🎬 {playlist.label || t('quilombo.referenceVideosTab')}
                </span>
                <div className="relative w-full max-w-2xl aspect-video rounded-md overflow-hidden border-2 border-encre-noire bg-black/95">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(playlist.playlistId)}`}
                    title={playlist.label || pupitreId}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full border-0"
                  />
                </div>
              </div>
            )}

            {effectiveSection === 'lutherie' && hasLutherie && (
              <div className="flex flex-wrap items-center gap-2">
                {models.map((m) => (
                  <button
                    key={`mod_${m.id}`} type="button" onClick={() => setSelectedModel(m)}
                    className="px-3 py-1.5 rounded-[4px_7px_5px_6px] bg-cordel-bg hover:bg-cordel-hover border-2 border-encre-noire text-xs font-extrabold text-encre-noire shadow-[1.5px_1.5px_0px_0px_var(--encre-noire)] cursor-pointer flex items-center gap-1.5"
                  >
                    <span>🪓</span><span>{m.nom || m.type}</span>
                  </button>
                ))}
                {lutherieDocs.map((d) => (
                  <button
                    key={`doc_${d.id}`} type="button" onClick={() => handleOpenLutherieDoc(d)}
                    className="px-3 py-1.5 rounded-[4px_7px_5px_6px] bg-cordel-bg hover:bg-cordel-hover border-2 border-encre-noire text-xs font-extrabold text-encre-noire shadow-[1.5px_1.5px_0px_0px_var(--encre-noire)] cursor-pointer flex items-center gap-1.5"
                  >
                    <span>🛠️</span><span>{d.titre || d.instrumentConcerne}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {selectedModel && <InstrumentModelCard model={selectedModel} profileData={profileData} onClose={() => setSelectedModel(null)} />}
      {selectedFabDoc && <FabricationCard fabrication={selectedFabDoc} onClose={() => setSelectedFabDoc(null)} />}
      {selectedViewerDoc && <DocumentViewerModal document={selectedViewerDoc} onClose={() => setSelectedViewerDoc(null)} />}
    </>
  );
}
