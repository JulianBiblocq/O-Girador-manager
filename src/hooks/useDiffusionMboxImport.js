import { useState, useRef, useEffect } from 'react';
import { readMboxSources } from '../utils/mbox/mboxStreamReader.js';
import { resolveAssociationIdentity, classifyDiffusionMessage } from '../utils/mbox/mboxDiffusionFilter.js';
import { aggregateDiffusionMboxMessages } from '../utils/mbox/mboxContactAggregator.js';
import { parseEnrichedArchiveJson } from '../utils/mbox/mboxExternalDigestUtils.js';
import { buildDemoMboxSample } from '../utils/mbox/mboxDemoSample.js';
import { commitDiffusionArchiveMerge } from '../services/diffusionArchiveMergeService.js';
import { resolveCurrencyCode } from '../utils/treasuryMathUtils.js';

/**
 * Hook métier de la modale d'import d'archives mail (`.mbox` multi-fichiers / `.json` enrichi) :
 * lecture streaming annulable, agrégation chronologique, sélection et fusion Firestore.
 */
export function useDiffusionMboxImport({
  isOpen,
  onClose,
  groupId,
  associationSettings = {},
  existingContacts = [],
  onImported,
  locale = 'fr',
  t
}) {
  const abortRef = useRef(null);
  const defaultInternal = [associationSettings?.email, associationSettings?.emailReplyTo].filter(Boolean).join(', ');
  const [internalEmails, setInternalEmails] = useState(defaultInternal);
  const [scanning, setScanning] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [progress, setProgress] = useState({ bytesRead: 0, totalBytes: 0, messagesScanned: 0 });
  const [candidates, setCandidates] = useState([]);
  const [selectedKeys, setSelectedKeys] = useState(new Set());
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');
  const [sourceSummary, setSourceSummary] = useState('');

  useEffect(() => {
    if (isOpen) {
      setInternalEmails([associationSettings?.email, associationSettings?.emailReplyTo].filter(Boolean).join(', '));
    }
    return () => { abortRef.current?.abort(); };
  }, [isOpen, associationSettings?.email, associationSettings?.emailReplyTo]);

  const currency = resolveCurrencyCode(associationSettings || 'EUR');
  const applyCandidates = (list, summaryText) => {
    setCandidates(list);
    setSelectedKeys(new Set(list.map((c) => c.candidateKey)));
    setSourceSummary(summaryText);
  };

  const runMboxAnalysis = async (sources, label) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setScanning(true);
    setErrorMsg('');
    setNoticeMsg('');
    setProgress({ bytesRead: 0, totalBytes: 0, messagesScanned: 0 });
    try {
      const identity = resolveAssociationIdentity(associationSettings, internalEmails);
      const qualified = [];
      const res = await readMboxSources(sources, {
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
        onMessage: (msg) => {
          const classification = classifyDiffusionMessage(msg, { associationIdentity: identity, existingContacts });
          if (classification.keep) qualified.push({ msg, classification });
        }
      });
      if (controller.signal.aborted) {
        setNoticeMsg(t('diffusion.crm.mboxScanCancelled'));
        return;
      }
      const aggregated = aggregateDiffusionMboxMessages(qualified, existingContacts, { defaultCurrency: currency, lang: locale });
      applyCandidates(aggregated, t('diffusion.crm.mboxScanSummary', { label, scanned: res.messagesScanned, kept: qualified.length, structures: aggregated.length }));
      if (!aggregated.length) setNoticeMsg(t('diffusion.crm.mboxNoMatches'));
    } catch (err) {
      setErrorMsg(err?.message || t('diffusion.crm.mboxReadError'));
    } finally {
      setScanning(false);
    }
  };

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter(Boolean);
    if (!files.length) return;
    setErrorMsg('');
    setNoticeMsg('');
    const jsonFile = files.find((f) => /\.json$/i.test(f.name));
    if (jsonFile) {
      try {
        const res = parseEnrichedArchiveJson(await jsonFile.text(), existingContacts, currency);
        if (res.errors.includes('invalid_json') || res.errors.includes('missing_contacts_array')) {
          setErrorMsg(t('diffusion.crm.mboxJsonInvalidError'));
          return;
        }
        applyCandidates(res.candidates, t('diffusion.crm.mboxJsonSummary', { name: jsonFile.name, count: res.candidates.length }));
      } catch (err) {
        setErrorMsg(err?.message || t('diffusion.crm.mboxReadError'));
      }
      return;
    }
    await runMboxAnalysis(files, files.map((f) => f.name).join(', '));
  };

  const handleLoadDemoSample = () => {
    runMboxAnalysis([buildDemoMboxSample(locale)], t('diffusion.crm.mboxDemoSampleLabel'));
  };

  const handleCancelScan = () => abortRef.current?.abort();

  const handleToggleKey = (key) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleToggleAll = () => {
    setSelectedKeys((prev) => (prev.size === candidates.length ? new Set() : new Set(candidates.map((c) => c.candidateKey))));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const chosen = candidates.filter((c) => selectedKeys.has(c.candidateKey));
    if (!groupId || !chosen.length) return;
    setCommitting(true);
    setErrorMsg('');
    try {
      const summary = await commitDiffusionArchiveMerge({ groupId, selectedCandidates: chosen, defaultCurrency: currency, lang: locale });
      if (onImported) onImported(summary);
      setCandidates([]);
      setSelectedKeys(new Set());
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || t('diffusion.crm.mboxMergeError'));
    } finally {
      setCommitting(false);
    }
  };

  const pct = progress.totalBytes > 0 ? Math.min(100, Math.round((progress.bytesRead / progress.totalBytes) * 100)) : 0;

  return {
    currency,
    internalEmails,
    setInternalEmails,
    scanning,
    committing,
    progress,
    pct,
    candidates,
    selectedKeys,
    errorMsg,
    noticeMsg,
    setNoticeMsg,
    sourceSummary,
    handleFiles,
    handleLoadDemoSample,
    handleCancelScan,
    handleToggleKey,
    handleToggleAll,
    handleSubmit
  };
}
