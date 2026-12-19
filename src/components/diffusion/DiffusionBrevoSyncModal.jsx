import React, { useState, useMemo } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';
import { createDiffusionBrevoList, syncDiffusionContactsToBrevo } from '../../services/diffusionBrevoService';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BREVO_TEMPLATE_TAGS = [
  '{{ contact.STRUCTURE }}',
  '{{ contact.CONTACT }}',
  '{{ contact.VILLE }}',
  '{{ contact.TYPE_STRUCTURE }}',
  '{{ contact.RELATION_DIRECTE }}',
  '{{ contact.STATUT_PROSPECT }}',
  '{{ contact.MOIS_CIBLE }}',
  '{{ contact.HISTORIQUE_RELATION }}',
  '{{ contact.ANNEES_HISTORIQUE }}'
];
const BREVO_GREETING_SNIPPET = {
  fr: 'Bonjour{% if contact.RELATION_DIRECTE == "true" and contact.CONTACT %} {{ contact.CONTACT }}{% endif %},',
  pt: 'Olá{% if contact.RELATION_DIRECTE == "true" and contact.CONTACT %} {{ contact.CONTACT }}{% endif %},'
};

/**
 * Modale de synchronisation des contacts organisateurs filtrés vers la liste Brevo Diffusion
 * (`brevoDiffusionListId`), avec création automatique de liste et rappel des balises de template.
 */
export default function DiffusionBrevoSyncModal({
  onClose,
  groupId,
  associationSettings = {},
  contacts = [],
  onSynced
}) {
  const { t, locale } = useTranslation();
  const [listId, setListId] = useState(() => String(associationSettings?.brevoDiffusionListId || '').trim());
  const [creatingList, setCreatingList] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const { validContacts, skippedNoEmail, skippedBlocked } = useMemo(() => {
    const valid = [];
    let skipped = 0;
    let blocked = 0;
    (Array.isArray(contacts) ? contacts : []).forEach((c) => {
      if (c.ne_pas_relancer === true) {
        blocked++;
        return;
      }
      const mail = String(c.email || '').trim();
      if (mail && EMAIL_RE.test(mail)) valid.push(c);
      else skipped++;
    });
    return { validContacts: valid, skippedNoEmail: skipped, skippedBlocked: blocked };
  }, [contacts]);

  const busy = creatingList || syncing;
  const hasListId = /^\d+$/.test(listId.trim()) && Number(listId.trim()) > 0;

  const handleCreateList = async () => {
    setCreatingList(true);
    setErrorMsg('');
    try {
      const res = await createDiffusionBrevoList({
        groupId,
        associationName: associationSettings?.nom || associationSettings?.associationName || ''
      });
      if (res?.listId) setListId(String(res.listId));
    } catch (err) {
      setErrorMsg(err?.message || t('diffusion.crm.brevoCreateListError'));
    } finally {
      setCreatingList(false);
    }
  };

  const handleSync = async (e) => {
    e.preventDefault();
    if (!hasListId) {
      setErrorMsg(t('diffusion.crm.brevoMissingListId'));
      return;
    }
    setSyncing(true);
    setErrorMsg('');
    setResult(null);
    try {
      const res = await syncDiffusionContactsToBrevo({
        groupId,
        contactIds: contacts.map((c) => c.id).filter(Boolean),
        listId: listId.trim(),
        demoValidCount: validContacts.length,
        demoSkippedCount: skippedNoEmail,
        demoBlockedCount: skippedBlocked
      });
      setResult(res);
      if (onSynced) onSynced(res);
    } catch (err) {
      setErrorMsg(err?.message || t('diffusion.crm.brevoSyncError'));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <DiffusionModalShell
      icon="⚡"
      title={t('diffusion.crm.brevoModalTitle')}
      maxWidth="max-w-xl"
      onClose={onClose}
      closeDisabled={busy}
      onSubmit={handleSync}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={busy} className="text-xs">
            {t('diffusion.common.cancel')}
          </CordelButton>
          <CordelButton type="submit" variant="vert" disabled={busy || !hasListId || validContacts.length === 0} className="text-xs font-extrabold">
            {syncing ? t('diffusion.crm.brevoSyncing') : t('diffusion.crm.brevoSyncStartBtn', { count: validContacts.length })}
          </CordelButton>
        </>
      )}
    >
      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div className="p-2.5 rounded border border-emerald-300 bg-emerald-50">
          <div className="text-lg font-black text-[var(--color-cordel-vert)]">{validContacts.length}</div>
          <div className="text-[10px] font-bold uppercase text-stone-700">{t('diffusion.crm.brevoReadyContacts')}</div>
        </div>
        <div className="p-2.5 rounded border border-amber-300 bg-amber-50">
          <div className="text-lg font-black text-[var(--color-cordel-ocre)]">{skippedNoEmail}</div>
          <div className="text-[10px] font-bold uppercase text-stone-700">{t('diffusion.crm.brevoSkippedNoEmail')}</div>
        </div>
        <div className="p-2.5 rounded border border-red-200 bg-red-50">
          <div className="text-lg font-black text-[var(--color-cordel-rouge)]">{skippedBlocked}</div>
          <div className="text-[10px] font-bold uppercase text-stone-700">{t('diffusion.crm.brevoSkippedBlocked')}</div>
        </div>
      </div>

      <div className="p-3 rounded border border-stone-200 bg-cordel-card-bg flex flex-col gap-2.5">
        <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.brevoListIdLabel')}</label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={listId}
            onChange={(e) => setListId(e.target.value)}
            disabled={busy}
            placeholder={t('diffusion.crm.brevoListIdPlaceholder')}
            className={`${DIFFUSION_INPUT_CLASS} !w-36 font-mono font-bold`}
          />
          {!hasListId && (
            <button
              type="button"
              onClick={handleCreateList}
              disabled={busy}
              className="px-3 py-1.5 text-[11px] font-extrabold uppercase rounded border border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)] hover:brightness-95 cursor-pointer disabled:opacity-50"
            >
              {creatingList ? t('diffusion.crm.brevoCreatingList') : `✨ ${t('diffusion.crm.brevoAutoCreateListBtn')}`}
            </button>
          )}
        </div>
        <p className="text-[10px] text-stone-600 leading-relaxed">{t('diffusion.crm.brevoSeparateListHint')}</p>
      </div>

      <div className="p-3 rounded border border-dashed border-stone-300 bg-stone-50 flex flex-col gap-1.5">
        <span className="text-[10px] font-extrabold uppercase text-stone-700">🏷️ {t('diffusion.crm.brevoTemplateTagsTitle')}</span>
        <div className="flex flex-wrap gap-1.5">
          {BREVO_TEMPLATE_TAGS.map((tag) => (
            <code key={tag} className="text-[10px] font-mono px-2 py-0.5 rounded bg-cordel-card-bg border border-stone-300 text-[var(--encre-noire)]">
              {tag}
            </code>
          ))}
        </div>
        <span className="text-[10px] font-bold text-stone-600 pt-1">{t('diffusion.crm.brevoGreetingSnippetLabel')}</span>
        <code className="text-[10px] font-mono px-2 py-1 rounded bg-cordel-card-bg border border-stone-300 text-[var(--encre-noire)] break-all">
          {String(locale).startsWith('pt') ? BREVO_GREETING_SNIPPET.pt : BREVO_GREETING_SNIPPET.fr}
        </code>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded border border-red-300 bg-red-50 text-[var(--color-cordel-rouge)] text-xs font-bold">
          ❌ {errorMsg}
        </div>
      )}

      {result?.success && (
        <div className="p-3 rounded border border-emerald-400 bg-emerald-50 text-[var(--color-cordel-vert)] text-xs font-bold space-y-1">
          <div>✅ {t('diffusion.crm.brevoSyncSummaryWithBlocked', { synced: result.synced || 0, skipped: result.skippedNoEmail || 0, blocked: result.skippedBlocked || 0, errors: result.errors || 0 })}</div>
          {result.demo && <div className="text-[10px] opacity-80">{t('diffusion.crm.brevoDemoNotice')}</div>}
        </div>
      )}
    </DiffusionModalShell>
  );
}
