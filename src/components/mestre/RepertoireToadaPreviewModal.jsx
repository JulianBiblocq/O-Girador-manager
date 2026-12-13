/**
 * Modale d'aperçu d'une Toada (Chant & Paroles) déclenchée depuis la fiche morceau du Répertoire.
 * Extrait de `RepertoirePieceModal.jsx` pour respecter la Loi Anti-Monolithe (<= 145 lignes utiles).
 */
import React from 'react';
import { useTranslation } from '../LanguageContext';
import SongCard from '../SongCard';

export default function RepertoireToadaPreviewModal({ toada, groupId, onClose }) {
  const { t } = useTranslation();
  if (!toada) return null;

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
      <div className="relative w-full max-w-3xl max-h-[92vh] flex flex-col min-h-0 bg-[#fdfaf2] rounded-lg shadow-2xl overflow-hidden border-2 border-encre-noire text-left">
        <div className="w-full flex justify-between items-center px-4 py-2.5 border-b-2 border-dashed border-cordel-master-dark/20 shrink-0 bg-[#fdfaf2]">
          <div className="flex items-center gap-2">
            <span className="text-base">🗣️</span>
            <span className="text-xs font-black uppercase text-cordel-wood tracking-wider">
              {t('mestre.repertoire.songAndLyricsHeading')} {toada.titre ? `— ${toada.titre}` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-encre-noire text-white font-black text-sm flex items-center justify-center border-2 border-white shadow-md hover:bg-red-700 transition-colors cursor-pointer"
            title={t('common.close')}
          >
            ✕
          </button>
        </div>
        <div className="w-full flex-1 min-h-0 overflow-y-auto p-2 sm:p-4 bg-cordel-bg-light flex flex-col items-center">
          <div className="w-full max-w-full">
            <SongCard
              song={toada}
              defaultRevisionMode={false}
              groupId={groupId}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
