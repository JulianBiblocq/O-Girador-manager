import React, { useState, useEffect } from 'react';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { pushNotesToRehearsal } from '../../services/mestriaPedagogyService';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import {
  fetchUpcomingRehearsals,
  buildNormalizedSetlistItem,
  resolveEventDateIso,
  resolveSetlistDisciplineType
} from '../../utils/rehearsalSetlistBridge';

/**
 * Modale Cordel pour programmer un point chaud ou morceau dans la setlist d'une répétition (< 170 lignes utiles).
 */
export default function ProgramRehearsalModal({ isOpen, onClose, groupId, item, onSuccess }) {
  const { t, locale } = useTranslation();
  const [rehearsals, setRehearsals] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [customNotes, setCustomNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const dateLocale = locale === 'pt' ? 'pt-BR' : 'fr-FR';

  useEffect(() => {
    if (!item) return;
    const baseNote = item.detail || t('mestre.pedagogy.notePriorityContent', { titre: item.rawTitle || item.titre });
    const reqSuffix = !item.detail && item.requestCount > 0
      ? ` 🙋 ${t('mestre.pedagogy.noteFlaggedByStudents', { count: item.requestCount })}`
      : '';
    setCustomNotes(`${baseNote}${reqSuffix}`);
    setErrorMsg(null);
  }, [item, t]);

  useEffect(() => {
    const hasAuthUid = Boolean(auth?.currentUser?.uid) || isDemoMode();
    if (!isOpen || !groupId || !hasAuthUid) {
      setRehearsals([]);
      setLoadingEvents(false);
      return undefined;
    }
    let active = true;
    setLoadingEvents(true);
    setErrorMsg(null);
    fetchUpcomingRehearsals(db, groupId)
      .then((list) => {
        if (!active) return;
        setRehearsals(list);
        setSelectedEventId(list[0]?.id || '');
      })
      .catch((err) => {
        console.error('Erreur chargement des répétitions :', err);
        if (active) setErrorMsg(t('mestre.pedagogy.errLoadUpcomingRehearsals'));
      })
      .finally(() => {
        if (active) setLoadingEvents(false);
      });
    return () => { active = false; };
  }, [isOpen, groupId, t]);

  if (!isOpen || !item) return null;

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!selectedEventId) {
      setErrorMsg(t('mestre.pedagogy.errSelectRehearsal'));
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const setlistItem = buildNormalizedSetlistItem(
        { ...item, notes: customNotes },
        t('mestre.pedagogy.defaultPieceToWorkLabel')
      );
      await pushNotesToRehearsal({ groupId, eventId: selectedEventId, items: [setlistItem], noteIds: [] });
      const targetedEvent = rehearsals.find((r) => r.id === selectedEventId);
      if (onSuccess) onSuccess(setlistItem, targetedEvent);
      onClose();
    } catch (err) {
      console.error('Erreur lors de la programmation en répétition :', err);
      setErrorMsg(t('mestre.pedagogy.errSaveRehearsalSetlist'));
    } finally {
      setSubmitting(false);
    }
  };

  const discType = resolveSetlistDisciplineType(item);
  const disc = discType === 'danse'
    ? { label: t('pedagogy.tabDanse'), emoji: '💃' }
    : discType === 'song'
      ? { label: t('mestre.pedagogy.disciplineChantsToadas'), emoji: '🗣️' }
      : { label: item.discipline || t('mestre.pedagogy.disciplinePercussion'), emoji: '🥁' };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <CordelCard className="w-full max-w-lg p-6 flex flex-col gap-4 animate-scale-in bg-[#fdfaf2] border-2 border-encre-noire shadow-[4px_4px_0px_0px_#181716]">
        <div className="border-b-2 border-dashed border-cordel-wood/30 pb-3 flex items-center justify-between">
          <h3 className="text-base md:text-lg font-black uppercase tracking-widest text-cordel-wood flex items-center gap-2">
            <span>⚡</span>
            <span>{t('mestre.repertoire.programInRehearsalHeading')}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-cordel-master-dark/50 hover:text-cordel-rouge font-black text-sm transition-colors cursor-pointer"
            title={t('common.close')}
          >
            ✕
          </button>
        </div>

        <div className="p-3 rounded bg-white border border-encre-noire/20 flex flex-col gap-2">
          <div className="flex justify-between items-start gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black px-2 py-0.5 rounded bg-[var(--color-cordel-ocre,#c05621)]/15 text-[var(--color-cordel-ocre,#c05621)] border border-[var(--color-cordel-ocre,#c05621)]/30 flex items-center gap-1">
                <span>{disc.emoji}</span>
                <span>{disc.label}</span>
              </span>
              {item.requestCount > 0 && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded bg-[var(--color-cordel-vert,#2d6a4f)]/15 text-[var(--color-cordel-vert,#2d6a4f)] border border-[var(--color-cordel-vert,#2d6a4f)]/30 flex items-center gap-1">
                  <span>🙋</span>
                  <span>{t('mestre.pedagogy.studentRequestsCount', { count: item.requestCount })}</span>
                </span>
              )}
            </div>
            {item.pct !== undefined && (
              <span className="text-xs font-black px-2 py-0.5 rounded bg-[var(--color-cordel-rouge,#8b2a1a)]/10 text-[var(--color-cordel-rouge,#8b2a1a)]">
                {item.pct}{t('mestre.repertoire.percentMastery')}
              </span>
            )}
          </div>
          <h4 className="font-extrabold text-sm md:text-base text-encre-noire">{item.rawTitle || item.titre}</h4>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded bg-red-100 border border-red-300 text-red-800 text-xs font-bold">
            ⚠️ {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1 text-left">
            <label className="text-[10px] uppercase font-black tracking-wider text-cordel-master-dark">
              {t('mestre.repertoire.stepChooseRehearsal')}
            </label>
            {loadingEvents ? (
              <div className="p-2 text-xs font-bold text-cordel-master-dark/60 animate-pulse bg-white border border-encre-noire/20 rounded">
                {t('mestre.repertoire.searchingUpcomingRehearsals')}
              </div>
            ) : rehearsals.length === 0 ? (
              <div className="p-3 text-xs font-bold text-[var(--color-cordel-ocre,#c05621)] bg-[var(--color-cordel-ocre,#c05621)]/10 border border-[var(--color-cordel-ocre,#c05621)]/30 rounded">
                {t('mestre.repertoire.noRehearsalsPlannedNotice')}
              </div>
            ) : (
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                disabled={submitting}
                className="w-full p-2.5 border-2 border-encre-noire rounded text-xs md:text-sm font-bold bg-white text-encre-noire cursor-pointer"
              >
                {rehearsals.map((rev) => {
                  const evDate = resolveEventDateIso(rev);
                  const formattedDate = evDate
                    ? new Date(`${evDate}T12:00:00`).toLocaleDateString(dateLocale)
                    : t('mestre.pedagogy.undefinedDateLabel');
                  return (
                    <option key={rev.id} value={rev.id}>
                      {formattedDate} — {rev.titre || rev.title || t('pedagogy.admin.repetition')}
                    </option>
                  );
                })}
              </select>
            )}
          </div>

          <div className="flex flex-col gap-1 text-left">
            <label className="text-[10px] uppercase font-black tracking-wider text-cordel-master-dark">
              {t('mestre.repertoire.stepRehearsalNote')}
            </label>
            <textarea
              rows="3"
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              disabled={submitting}
              placeholder={t('mestre.repertoire.stepRehearsalNotePlaceholder')}
              className="w-full p-2.5 border-2 border-encre-noire/40 rounded text-xs font-medium bg-white text-encre-noire focus:border-encre-noire"
            />
            <span className="text-[9px] text-encre-noire/60 italic">
              {t('mestre.repertoire.noteAppearsInRunsheetNotice')}
            </span>
          </div>

          <div className="flex gap-2 justify-end mt-2 pt-3 border-t border-dashed border-cordel-wood/20">
            <CordelButton type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              {t('common.cancel')}
            </CordelButton>
            <CordelButton type="submit" variant="primary" disabled={submitting || rehearsals.length === 0 || !selectedEventId} className="text-xs flex items-center gap-1.5">
              <span>{submitting ? t('mestre.pedagogy.savingRehearsalBtn') : t('mestre.pedagogy.validateAndInjectBtn')}</span>
            </CordelButton>
          </div>
        </form>
      </CordelCard>
    </div>
  );
}
