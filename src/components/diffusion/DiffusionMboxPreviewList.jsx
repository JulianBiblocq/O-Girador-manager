import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';
import { exportMboxDigestJson, buildExternalAnalysisPrompt } from '../../utils/mbox/mboxExternalDigestUtils.js';

/**
 * Aperçu interactif des structures détectées depuis une archive `.mbox` ou `.json` :
 * compteurs synthétiques, passerelle d'export condensé / consigne d'analyse externe
 * et cases à cocher par fiche avant fusion non destructive.
 */
export default function DiffusionMboxPreviewList({
  candidates = [],
  selectedKeys = new Set(),
  existingContacts = [],
  groupMeta = {},
  onToggleKey,
  onToggleAll,
  onNotice
}) {
  const { t, locale } = useTranslation();
  const [promptCopied, setPromptCopied] = useState(false);

  const stats = candidates.reduce((acc, cand) => {
    const c = cand.contact || {};
    if (cand.action === 'create') acc.created += 1;
    else acc.updated += 1;
    if (c.historique_relation === 'deja_joue') acc.played += 1;
    if (c.historique_relation === 'deja_echange') acc.exchanged += 1;
    if (c.a_verifier) acc.verify += 1;
    if (typeof c.dernier_tarif_pratique === 'number' && c.dernier_tarif_pratique > 0) acc.priced += 1;
    return acc;
  }, { created: 0, updated: 0, played: 0, exchanged: 0, verify: 0, priced: 0 });

  const allSelected = candidates.length > 0 && selectedKeys.size === candidates.length;
  const currency = groupMeta.currency || 'EUR';
  const currencySymbol = currency === 'BRL' ? 'R$' : '€';

  const handleExportDigest = () => {
    const { filename } = exportMboxDigestJson(candidates, existingContacts, groupMeta);
    if (onNotice) onNotice(t('diffusion.crm.mboxDigestExported', { filename }));
  };

  const handleCopyPrompt = async () => {
    const prompt = buildExternalAnalysisPrompt(locale, currency);
    try {
      await navigator.clipboard.writeText(prompt);
      setPromptCopied(true);
      if (onNotice) onNotice(t('diffusion.crm.mboxPromptCopied'));
      setTimeout(() => setPromptCopied(false), 3000);
    } catch {
      if (onNotice) onNotice(t('diffusion.crm.mboxPromptCopyError'));
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
        {[
          { val: stats.created, label: t('diffusion.crm.mboxStatNew'), cls: 'text-[var(--color-cordel-vert)] border-emerald-300 bg-emerald-50' },
          { val: stats.updated, label: t('diffusion.crm.mboxStatUpdated'), cls: 'text-[var(--color-cordel-ocre)] border-amber-300 bg-amber-50' },
          { val: stats.played, label: t('diffusion.crm.mboxStatPlayed'), cls: 'text-[var(--color-cordel-vert)] border-emerald-200 bg-cordel-card-bg' },
          { val: stats.exchanged, label: t('diffusion.crm.mboxStatExchanged'), cls: 'text-[var(--encre-noire)] border-stone-300 bg-cordel-card-bg' },
          { val: stats.verify, label: t('diffusion.crm.mboxStatVerify'), cls: 'text-[var(--color-cordel-rouge)] border-red-200 bg-red-50' },
          { val: stats.priced, label: t('diffusion.crm.mboxStatPriced'), cls: 'text-[var(--color-cordel-vert)] border-emerald-200 bg-cordel-card-bg' }
        ].map((item) => (
          <div key={item.label} className={`p-2 rounded border ${item.cls}`}>
            <div className="text-base font-black leading-none">{item.val}</div>
            <div className="text-[9px] font-extrabold uppercase mt-1 leading-tight">{item.label}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded border border-dashed border-stone-300 bg-stone-50">
        <label className="flex items-center gap-2 text-xs font-extrabold cursor-pointer text-[var(--encre-noire)]">
          <input type="checkbox" checked={allSelected} onChange={onToggleAll} className="accent-[var(--color-cordel-vert)] cursor-pointer" />
          <span>{t('diffusion.crm.mboxSelectAll', { selected: selectedKeys.size, total: candidates.length })}</span>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportDigest}
            className="px-2.5 py-1 text-[10px] font-extrabold uppercase rounded border border-stone-300 bg-cordel-card-bg text-[var(--encre-noire)] hover:border-encre-noire cursor-pointer"
          >
            📦 {t('diffusion.crm.mboxBtnExportDigest')}
          </button>
          <button
            type="button"
            onClick={handleCopyPrompt}
            className="px-2.5 py-1 text-[10px] font-extrabold uppercase rounded border border-[var(--color-cordel-ocre)] bg-amber-50 text-[var(--color-cordel-ocre)] hover:brightness-95 cursor-pointer"
          >
            📋 {promptCopied ? t('diffusion.crm.mboxPromptCopiedBtn') : t('diffusion.crm.mboxBtnCopyPrompt')}
          </button>
        </div>
      </div>

      <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
        {candidates.map((cand) => {
          const c = cand.contact || {};
          const checked = selectedKeys.has(cand.candidateKey);
          const pendingPdfCount = (c.prestations_historiques || []).filter((p) => p.montant === null).length;
          return (
            <label
              key={cand.candidateKey}
              className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${checked ? 'border-[var(--color-cordel-vert)] bg-emerald-50/40' : 'border-stone-200 bg-cordel-card-bg'}`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggleKey(cand.candidateKey)}
                className="mt-1 accent-[var(--color-cordel-vert)] cursor-pointer shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-black text-[var(--encre-noire)] truncate">{c.nom_structure || c.nom_contact}</span>
                  <span className={`px-1.5 py-0.5 text-[9px] font-black uppercase rounded border ${cand.action === 'create' ? 'bg-emerald-50 text-[var(--color-cordel-vert)] border-emerald-300' : 'bg-amber-50 text-[var(--color-cordel-ocre)] border-amber-300'}`}>
                    {cand.action === 'create' ? t('diffusion.crm.mboxBadgeNew') : t('diffusion.crm.mboxBadgeUpdate')}
                  </span>
                  <span className="px-1.5 py-0.5 text-[9px] font-black uppercase rounded border border-stone-300 bg-stone-50 text-stone-700">
                    {t(`diffusion.crm.mboxRel.${c.historique_relation || 'aucun'}`)}
                  </span>
                  {c.a_verifier && (
                    <span className="px-1.5 py-0.5 text-[9px] font-black uppercase rounded border border-red-300 bg-red-50 text-[var(--color-cordel-rouge)]">
                      ⚠️ {t('diffusion.crm.mboxBadgeVerify')}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-stone-700 flex flex-wrap gap-x-3 gap-y-0.5">
                  <span>{c.nom_contact || '—'} · {c.email || '—'}</span>
                  {c.ville && <span>📍 {c.ville}</span>}
                  {c.annees_historique && <span>🗓️ {c.annees_historique}</span>}
                  {typeof c.dernier_tarif_pratique === 'number' && c.dernier_tarif_pratique > 0 && (
                    <span className="font-bold text-[var(--color-cordel-vert)]">💶 {c.dernier_tarif_pratique} {currencySymbol}</span>
                  )}
                  {pendingPdfCount > 0 && (
                    <span className="font-bold text-[var(--color-cordel-ocre)]">📎 {t('diffusion.crm.mboxPendingPdf', { count: pendingPdfCount })}</span>
                  )}
                </div>
                {Array.isArray(c.interlocuteurs_historiques) && c.interlocuteurs_historiques.length > 0 && (
                  <p className="text-[10px] text-stone-600">
                    👥 {t('diffusion.crm.mboxOldContactsLabel', {
                      list: c.interlocuteurs_historiques.map((i) => `${i.nom || i.email}${i.annee ? ` (${i.annee})` : ''}`).join(', ')
                    })}
                  </p>
                )}
                {c.motif_verification && (
                  <p className="text-[10px] font-bold text-[var(--color-cordel-rouge)]">⚠️ {c.motif_verification}</p>
                )}
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}
