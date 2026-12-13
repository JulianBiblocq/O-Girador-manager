import React, { useState, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useTranslation } from './LanguageContext';
import EventReportSection from './event-details/EventReportSection';

/**
 * Modale de consultation d'une réunion et de son compte-rendu.
 * Charge automatiquement les paramètres réels de l'association si non fournis en prop.
 */
export default function ReunionViewModal({ event, user, profileData, associationSettings = null, onClose }) {
  const { t } = useTranslation();
  const [loadedEntry, setLoadedEntry] = useState(null);
  const resolvedGroupId = event?.groupId || profileData?.groupId || '';

  useEffect(() => {
    if (associationSettings || !resolvedGroupId) return undefined;
    let cancelled = false;
    getDoc(doc(db, 'associations', resolvedGroupId))
      .then((snap) => {
        if (!cancelled && snap.exists()) {
          setLoadedEntry({ groupId: resolvedGroupId, data: snap.data() });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [associationSettings, resolvedGroupId]);

  if (!event) return null;

  const loadedSettings = loadedEntry?.groupId === resolvedGroupId ? loadedEntry.data : null;
  const effectiveSettings = associationSettings || loadedSettings || event?.associationSettings || { nom: 'O Girador' };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="absolute inset-0 cursor-pointer" onClick={onClose} />
      <div className="relative flex flex-col w-full max-w-4xl max-h-[90dvh] bg-[var(--cordel-bg)] text-[var(--cordel-text)] rounded-xl shadow-2xl animate-scale-up border-2 border-cordel-master-dark overflow-hidden mt-2 sm:mt-0">
        {/* Étage 1 : En-tête fixe */}
        <div className="shrink-0 flex items-start justify-between gap-3 p-4 border-b-2 border-cordel-master-dark bg-[var(--cordel-bg)]">
          <div className="flex-1 min-w-0 pr-2">
            <h2 className="text-xl md:text-2xl font-bold font-heading tracking-wider text-cordel-master-dark break-words">
              {event.title || event.titre || t('lot2.reunionModal.defaultTitle')} - {new Date(event.date).toLocaleDateString('fr-FR')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -mt-2 rounded-lg text-cordel-rouge hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer shrink-0 select-none touch-manipulation"
            title={t('lot2.reunionModal.close')}
            aria-label={t('lot2.reunionModal.close')}
          >
            <span className="text-xl font-black leading-none pointer-events-none">✕</span>
          </button>
        </div>

        {/* Étage 2 : Corps scrollable sécurisé */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain varal-scrollbar p-2 md:p-4 pb-safe">
          <EventReportSection
            key={event.id}
            event={event}
            user={user}
            profileData={profileData}
            associationSettings={effectiveSettings}
          />
        </div>
      </div>
    </div>
  );
}
