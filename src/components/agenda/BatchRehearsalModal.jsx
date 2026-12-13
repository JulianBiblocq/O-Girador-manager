import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { auth } from '../../firebase';
import { batchCreateAgendaEvents } from '../../services/agendaEventService';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { getCurrentSeason, getSeasonDateRange, DEFAULT_SEASON_START_MONTH } from '../../utils/seasonUtils';
import { notifyBatchRehearsalsCreated } from '../../utils/agendaNotificationUtils';
import {
  computeRehearsalOccurrences,
  buildBatchRehearsalEventDoc,
  buildInitialBatchRehearsalTemplate
} from '../../utils/batchRehearsalUtils';
import BatchRehearsalTemplateForm from './BatchRehearsalTemplateForm';
import BatchRehearsalDateSelector from './BatchRehearsalDateSelector';

/**
 * Modale Cordel : Générateur de séances groupées dans l'agenda (Multi-Univers & Bilingue).
 */
export default function BatchRehearsalModal({
  isOpen,
  onClose,
  groupId,
  lieuxImportants = [],
  defaultLocationsByEventType = {},
  adresseLocal = '',
  saisonDebutMois = DEFAULT_SEASON_START_MONTH,
  onSuccess
}) {
  const { t } = useTranslation();
  const [selectedDay, setSelectedDay] = useState(4);
  const [saving, setSaving] = useState(false);
  const [sendPushNotification, setSendPushNotification] = useState(true);
  const [notice, setNotice] = useState(null);
  const closeTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(closeTimerRef.current), []);

  const [dateRange, setDateRange] = useState(() => {
    const today = new Date();
    const range = getSeasonDateRange(getCurrentSeason(saisonDebutMois), saisonDebutMois);
    return {
      start: today.toISOString().split('T')[0],
      end: range?.endDate || `${today.getFullYear() + 1}-06-30`
    };
  });

  const [template, setTemplate] = useState(() =>
    buildInitialBatchRehearsalTemplate({ defaultLocationsByEventType, lieuxImportants, adresseLocal })
  );

  const occurrences = useMemo(
    () => computeRehearsalOccurrences(dateRange.start, dateRange.end, selectedDay),
    [dateRange.start, dateRange.end, selectedDay]
  );

  const [excludedDates, setExcludedDates] = useState([]);
  const selectedDates = useMemo(
    () => occurrences.filter((d) => !excludedDates.includes(d)),
    [occurrences, excludedDates]
  );
  const setSelectedDates = (next) => {
    const resolved = typeof next === 'function' ? next(selectedDates) : next;
    const nextSet = new Set(Array.isArray(resolved) ? resolved : []);
    setExcludedDates(occurrences.filter((d) => !nextSet.has(d)));
  };

  if (!isOpen) return null;

  const handleBatchCreate = async () => {
    if (!groupId) return;
    setNotice(null);
    if (selectedDates.length === 0) {
      setNotice({ type: 'error', text: t('lot2.batchRehearsal.errNoDates') });
      return;
    }

    setSaving(true);
    try {
      const CHUNK_SIZE = 400;
      const createdIds = [];

      for (let i = 0; i < selectedDates.length; i += CHUNK_SIZE) {
        const chunk = selectedDates.slice(i, i + CHUNK_SIZE);
        const eventsPayload = chunk.map((dateStr) =>
          buildBatchRehearsalEventDoc({ groupId, dateStr, template, sendPushNotification })
        );
        const batchRes = await batchCreateAgendaEvents({ groupId, events: eventsPayload });
        if (Array.isArray(batchRes?.createdIds)) {
          createdIds.push(...batchRes.createdIds);
        }
      }

      const count = selectedDates.length;
      await notifyBatchRehearsalsCreated({
        groupId,
        creatorId: auth?.currentUser?.uid || null,
        titre: (template.titre || t('agenda.typeRepetition')).trim(),
        count,
        firstDateStr: selectedDates[0] || '',
        firstCreatedEventId: createdIds[0] || null,
        sendPush: Boolean(sendPushNotification)
      });

      setNotice({ type: 'success', text: t('lot2.batchRehearsal.okCreated', { count }) });
      if (onSuccess) onSuccess();
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => onClose(), 1500);
    } catch (err) {
      console.error('Erreur lors de la création en lot des séances :', err);
      setNotice({ type: 'error', text: t('lot2.batchRehearsal.errCreate') });
    } finally {
      setSaving(false);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-fade-in select-none">
      <CordelCard
        variant="default"
        useExtremeBorder={true}
        className="w-full max-w-3xl max-h-[92vh] flex flex-col p-4 sm:p-6 bg-cordel-card-bg border-2 border-encre-noire shadow-[4px_6px_0px_0px_var(--theme-shadow,rgba(0,0,0,0.85))] overflow-hidden"
      >
        <div className="flex items-center justify-between border-b-2 border-dashed border-cordel-master-dark/25 pb-3 mb-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">⚡</span>
            <div>
              <h3 className="text-base sm:text-lg font-black uppercase tracking-wider text-cordel-wood">
                {t('lot2.batchRehearsal.title')}
              </h3>
              <p className="text-[11px] font-bold text-cordel-master-dark/75">
                {t('lot2.batchRehearsal.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="w-8 h-8 rounded-full border-2 border-encre-noire bg-white hover:bg-neutral-100 flex items-center justify-center text-sm font-black cursor-pointer shadow-2xs"
            aria-label={t('lot2.batchRehearsal.close')}
          >
            ✕
          </button>
        </div>

        {notice?.type === 'error' && (
          <div className="mb-3 p-2.5 rounded border border-[var(--color-cordel-rouge)] bg-red-50 text-xs font-bold text-[var(--color-cordel-rouge)] flex items-center justify-between">
            <span>⚠️ {notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-xs font-black px-1 cursor-pointer">✕</button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-4 scrollbar-thin">
          <BatchRehearsalTemplateForm template={template} setTemplate={setTemplate} lieuxImportants={lieuxImportants} />
          <BatchRehearsalDateSelector
            selectedDay={selectedDay}
            setSelectedDay={setSelectedDay}
            dateRange={dateRange}
            setDateRange={setDateRange}
            occurrences={occurrences}
            selectedDates={selectedDates}
            setSelectedDates={setSelectedDates}
          />
          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer text-cordel-wood pt-1">
            <input
              type="checkbox"
              checked={sendPushNotification}
              onChange={(e) => setSendPushNotification(e.target.checked)}
              disabled={saving}
              className="w-4 h-4 border border-encre-noire rounded accent-cordel-wood cursor-pointer"
            />
            <span>🔔 {t('lot2.batchRehearsal.pushLabel')}</span>
          </label>
        </div>

        <div className="mt-4 pt-3 border-t-2 border-dashed border-cordel-master-dark/20 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <span className="text-xs font-bold text-cordel-master-dark/80">
            {selectedDates.length > 0
              ? t('lot2.batchRehearsal.summaryCount', { count: selectedDates.length })
              : t('lot2.batchRehearsal.summaryEmpty')}
          </span>
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <CordelButton variant="outline" onClick={onClose} disabled={saving} className="flex-1 sm:flex-none text-xs px-4 py-2 font-bold uppercase tracking-wider">
              {t('lot2.batchRehearsal.cancel')}
            </CordelButton>
            <button
              type="button"
              onClick={handleBatchCreate}
              disabled={saving || selectedDates.length === 0}
              className={`flex-1 sm:flex-none px-5 py-2 text-xs font-black uppercase tracking-wider rounded-[4px_6px_3px_5px] border-2 border-encre-noire transition-all cursor-pointer shadow-[2px_2px_0px_0px_var(--theme-shadow,rgba(0,0,0,0.85))] flex items-center justify-center gap-2 ${
                saving || selectedDates.length === 0
                  ? 'bg-neutral-300 text-neutral-500 border-neutral-400 cursor-not-allowed shadow-none'
                  : 'bg-[var(--color-cordel-vert)] text-white hover:brightness-110'
              }`}
            >
              {saving ? `⏳ ${t('lot2.batchRehearsal.creating')}` : `⚡ ${t('lot2.batchRehearsal.submit', { count: selectedDates.length })}`}
            </button>
          </div>
        </div>

        {notice?.type === 'success' && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-[var(--color-cordel-vert)] text-white text-xs font-black uppercase tracking-wider rounded-lg border-2 border-encre-noire shadow-[3px_3px_0px_0px_var(--theme-shadow,rgba(0,0,0,0.85))] animate-bounce">
            ✓ {notice.text}
          </div>
        )}
      </CordelCard>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
