import React, { useState, useEffect } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { deletePedagogyNote, pushNotesToRehearsal } from '../../services/mestriaPedagogyService';
import { useTranslation } from '../LanguageContext';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import {
  fetchUpcomingRehearsals,
  buildNormalizedSetlistItem,
  resolveEventDateIso
} from '../../utils/rehearsalSetlistBridge';

/**
 * Bloc-notes pédagogique du Mestre relié à l'Agenda des répétitions (< 170 lignes utiles).
 */
export default function MestrePedagogyNotepad({ groupId }) {
  const { t, locale } = useTranslation();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedNotes, setSelectedNotes] = useState(new Set());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [pushing, setPushing] = useState(false);

  const dateLocale = locale === 'pt' ? 'pt-BR' : 'fr-FR';

  useEffect(() => {
    const hasAuthUid = Boolean(auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuthUid) {
      setNotes([]);
      setLoading(false);
      return undefined;
    }
    const colRef = collection(db, 'associations', groupId, 'blocNotes');
    const unsubscribe = onSnapshot(
      colRef,
      (snap) => {
        const fetched = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        setNotes(fetched);
        setLoading(false);
      },
      (err) => {
        console.warn('MestrePedagogyNotepad - Erreur lecture bloc-notes :', err);
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [groupId]);

  const toggleNote = (noteId) => {
    const next = new Set(selectedNotes);
    if (next.has(noteId)) next.delete(noteId);
    else next.add(noteId);
    setSelectedNotes(next);
  };

  const handleOpenProgramModal = async () => {
    if (selectedNotes.size === 0) return;
    setIsModalOpen(true);
    try {
      const upcoming = await fetchUpcomingRehearsals(db, groupId);
      setEvents(upcoming);
      setSelectedEventId(upcoming[0]?.id || '');
    } catch (err) {
      console.error('Erreur chargement répétitions bloc-notes :', err);
      setEvents([]);
    }
  };

  const handlePushToEvent = async () => {
    if (!selectedEventId || selectedNotes.size === 0) return;
    setPushing(true);
    try {
      const noteIds = Array.from(selectedNotes);
      const items = noteIds.map((noteId) => {
        const note = notes.find((n) => n.id === noteId) || {};
        return buildNormalizedSetlistItem(note, t('mestre.pedagogy.noteToWorkPrefix'));
      });
      await pushNotesToRehearsal({ groupId, eventId: selectedEventId, items, noteIds });
      setSelectedNotes(new Set());
      setIsModalOpen(false);
    } catch (err) {
      console.error("Erreur lors de l'ajout à la répétition :", err);
    } finally {
      setPushing(false);
    }
  };

  const handleDeleteNote = async (noteId) => {
    try {
      await deletePedagogyNote({ groupId, noteId });
      const next = new Set(selectedNotes);
      next.delete(noteId);
      setSelectedNotes(next);
    } catch (e) {
      console.error('Erreur suppression note', e);
    }
  };

  const modalSummaryText = selectedNotes.size > 1
    ? t('mestre.pedagogy.notepadTransferSummaryPlural', { count: selectedNotes.size })
    : t('mestre.pedagogy.notepadTransferSummarySingular', { count: selectedNotes.size });

  return (
    <CordelCard variant="default" className="flex flex-col h-full bg-[#fdfaf2] border-2 border-encre-noire relative overflow-hidden">
      <div className="bg-cordel-wood text-[#fdfaf2] p-4 text-center border-b-2 border-encre-noire">
        <h3 className="font-heading text-2xl tracking-widest uppercase">
          {t('mestre.pedagogy.notepadTitle')}
        </h3>
        <p className="text-[10px] font-black uppercase tracking-widest opacity-80 mt-1">
          {t('mestre.pedagogy.toWorkInRehearsalSubtitle')}
        </p>
      </div>

      <div className="p-4 flex-1 overflow-y-auto flex flex-col gap-3 min-h-[300px]">
        {loading ? (
          <div className="text-center opacity-50 font-black text-xs animate-pulse p-4">{t('mestre.pedagogy.loadingGeneric')}</div>
        ) : notes.length === 0 ? (
          <div className="text-center opacity-50 font-medium text-xs p-4 flex flex-col items-center gap-2">
            <span className="text-2xl">🌱</span>
            {t('mestre.pedagogy.noPinnedPoints')}
          </div>
        ) : (
          notes.map((note) => (
            <div
              key={note.id}
              className={`p-3 border-2 border-dashed rounded relative transition-all ${
                selectedNotes.has(note.id)
                  ? 'border-cordel-vert bg-cordel-vert/10'
                  : 'border-cordel-master-dark/30 hover:bg-white'
              }`}
            >
              <div className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={selectedNotes.has(note.id)}
                  onChange={() => toggleNote(note.id)}
                  className="mt-1 cursor-pointer"
                />
                <div className="flex-1 flex flex-col gap-1 cursor-pointer" onClick={() => toggleNote(note.id)}>
                  <h4 className="text-xs font-black uppercase text-encre-noire">{note.titre}</h4>
                  <p className="text-[11px] font-medium leading-snug text-encre-noire/80">{note.contenu}</p>
                  <span className="text-[9px] font-black uppercase tracking-widest text-cordel-master-dark/40 mt-1">
                    {t('mestre.pedagogy.pinnedByPrefix')} {note.createdBy}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleDeleteNote(note.id); }}
                  className="text-cordel-master-dark/40 hover:text-cordel-rouge transition-colors cursor-pointer"
                  title={t('mestre.pedagogy.deleteNoteTitle')}
                >
                  ✕
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {notes.length > 0 && (
        <div className="p-4 border-t-2 border-encre-noire/10 bg-white">
          <CordelButton
            variant="primary"
            onClick={handleOpenProgramModal}
            disabled={selectedNotes.size === 0}
            className="w-full text-xs"
          >
            {t('mestre.pedagogy.programCountPrefix')}{selectedNotes.size})
          </CordelButton>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <CordelCard className="w-full max-w-md p-6 flex flex-col gap-4 animate-scale-in">
            <h3 className="text-lg font-black uppercase tracking-widest text-cordel-wood border-b-2 border-dashed border-cordel-wood/30 pb-2 flex items-center gap-2">
              <span>📅</span>
              <span>{t('mestre.pedagogy.addToRehearsalHeading')}</span>
            </h3>
            <p className="text-xs font-medium text-encre-noire/80 leading-relaxed">{modalSummaryText}</p>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="w-full p-2 border-2 border-encre-noire rounded text-sm font-bold bg-[#fdfaf2] text-encre-noire cursor-pointer"
            >
              {events.length === 0 ? (
                <option value="" disabled>{t('mestre.pedagogy.noUpcomingRehearsalsFound')}</option>
              ) : (
                <>
                  <option value="" disabled>{t('mestre.pedagogy.chooseRehearsalPlaceholder')}</option>
                  {events.map((ev) => {
                    const evDate = resolveEventDateIso(ev);
                    const formattedDate = evDate
                      ? new Date(`${evDate}T12:00:00`).toLocaleDateString(dateLocale)
                      : t('mestre.pedagogy.undefinedDateLabel');
                    return (
                      <option key={ev.id} value={ev.id}>
                        {formattedDate} - {ev.titre || ev.title || t('pedagogy.admin.repetition')}
                      </option>
                    );
                  })}
                </>
              )}
            </select>
            <div className="flex gap-2 justify-end mt-4">
              <CordelButton variant="secondary" onClick={() => setIsModalOpen(false)}>
                {t('mestre.pedagogy.cancelBtn')}
              </CordelButton>
              <CordelButton variant="primary" onClick={handlePushToEvent} disabled={pushing || !selectedEventId}>
                {pushing ? t('pedagogy.admin.ajout') : t('pedagogy.admin.valider')}
              </CordelButton>
            </div>
          </CordelCard>
        </div>
      )}
    </CordelCard>
  );
}
