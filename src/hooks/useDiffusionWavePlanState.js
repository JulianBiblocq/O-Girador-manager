/**
 * Hook d'état et de calcul en temps réel du plan de tranches Diffusion :
 * charge les templates Brevo actifs, filtre les fiches éligibles, partitionne par `mois_cible`
 * et produit le `wavePlan` prêt à être prévisualisé ou exécuté.
 */

import { useState, useMemo, useEffect } from 'react';
import {
  buildContactPipelineIndex,
  getCurrentMonthCode,
  matchesQuickProspectFilter,
  splitEligibleContactsIntoWaves
} from '../utils/diffusionProspectUtils';
import {
  DEFAULT_BATCH_SIZE,
  formatDateIso,
  partitionContactsByTargetMonth,
  buildWavePlan
} from '../utils/diffusionWaveScheduleUtils';
import { listDiffusionBrevoTemplates } from '../services/diffusionBrevoService';

export function useDiffusionWavePlanState({
  groupId,
  contacts = [],
  selectedContacts = [],
  allContacts = [],
  gigs = []
}) {
  const [scope, setScope] = useState(() => (selectedContacts.length > 0 ? 'selected' : 'current'));
  const [batchSize, setBatchSize] = useState(DEFAULT_BATCH_SIZE);
  const [startDate, setStartDate] = useState(() => formatDateIso(new Date()));
  const [sendTime, setSendTime] = useState('09:30');
  const [cadenceMode, setCadenceMode] = useState('tue_thu');
  const [modelKey, setModelKey] = useState('contact_1');
  const [templateId, setTemplateId] = useState('');
  const [templates, setTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [mismatchPolicy, setMismatchPolicy] = useState('defer_to_target_month');

  useEffect(() => {
    let active = true;
    if (!groupId) return undefined;
    const loadTemplates = async () => {
      setLoadingTemplates(true);
      try {
        const res = await listDiffusionBrevoTemplates({ groupId });
        if (active) setTemplates(Array.isArray(res?.templates) ? res.templates : []);
      } catch {
        // Le contenu illustré automatique reste disponible même sans templates Brevo
      } finally {
        if (active) setLoadingTemplates(false);
      }
    };
    loadTemplates();
    return () => { active = false; };
  }, [groupId]);

  const pipelineIndex = useMemo(() => buildContactPipelineIndex(gigs), [gigs]);
  const currentMonth = useMemo(() => getCurrentMonthCode(), []);

  const sourceContacts = useMemo(() => {
    if (scope === 'selected' && selectedContacts.length > 0) return selectedContacts;
    if (scope === 'due_this_month') {
      return allContacts.filter((c) => matchesQuickProspectFilter(c, 'due_this_month', { pipelineIndex, currentMonth, gigs }));
    }
    return contacts;
  }, [scope, selectedContacts, allContacts, contacts, pipelineIndex, currentMonth, gigs]);

  const preSplit = useMemo(
    () => splitEligibleContactsIntoWaves(sourceContacts, { waveSize: batchSize, pipelineIndex }),
    [sourceContacts, batchSize, pipelineIndex]
  );

  const plannedMonth = (startDate || '').slice(5, 7) || currentMonth;
  const partition = useMemo(
    () => partitionContactsByTargetMonth(preSplit.eligibleContacts, plannedMonth),
    [preSplit.eligibleContacts, plannedMonth]
  );

  const wavePlan = useMemo(
    () => buildWavePlan({
      readyNow: partition.readyNow,
      mismatchedByMonth: partition.mismatchedByMonth,
      mismatchPolicy,
      batchSize,
      startDate,
      sendTime,
      cadenceMode,
      pipelineIndex
    }),
    [partition, mismatchPolicy, batchSize, startDate, sendTime, cadenceMode, pipelineIndex]
  );

  const selectedTemplate = useMemo(
    () => templates.find((tpl) => String(tpl.id) === String(templateId)) || null,
    [templates, templateId]
  );

  return {
    scope,
    setScope,
    batchSize,
    setBatchSize,
    startDate,
    setStartDate,
    sendTime,
    setSendTime,
    cadenceMode,
    setCadenceMode,
    modelKey,
    setModelKey,
    templateId,
    setTemplateId,
    templates,
    loadingTemplates,
    mismatchPolicy,
    setMismatchPolicy,
    preSplit,
    partition,
    wavePlan,
    selectedTemplate
  };
}
