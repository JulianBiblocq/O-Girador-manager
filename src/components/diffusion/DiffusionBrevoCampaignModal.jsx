import React, { useState, useEffect } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import DiffusionBrevoCampaignIdentityFields from './DiffusionBrevoCampaignIdentityFields';
import DiffusionBrevoCampaignContentFields from './DiffusionBrevoCampaignContentFields';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS, DIFFUSION_PANEL_CLASS } from './diffusionUiTokens';
import { buildDiffusionCampaignPrefill } from '../../utils/diffusionCampaignPrefillUtils';
import { listDiffusionBrevoTemplates, createDiffusionBrevoCampaignDraft } from '../../services/diffusionBrevoService';

/**
 * Modale de création d'un brouillon de campagne Brevo (`status: "draft"`, zéro envoi automatique) :
 * mode e-mail illustré pré-rempli depuis la configuration du groupe ou sélection d'un template Brevo.
 */
export default function DiffusionBrevoCampaignModal({
  onClose,
  groupId,
  associationSettings = {},
  initialOverride = null,
  onDraftCreated
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => buildDiffusionCampaignPrefill({ groupId, associationSettings, t, override: initialOverride }));
  const [mode, setMode] = useState('builder');
  const [templateId, setTemplateId] = useState('');
  const [templates, setTemplates] = useState([]);
  const [senders, setSenders] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    const loadMeta = async () => {
      setLoadingMeta(true);
      try {
        const res = await listDiffusionBrevoTemplates({ groupId });
        if (!active) return;
        setTemplates(Array.isArray(res?.templates) ? res.templates : []);
        setSenders(Array.isArray(res?.senders) ? res.senders : []);
      } catch {
        // Chargement silencieux : le mode générateur illustré reste disponible même sans templates listés
      } finally {
        if (active) setLoadingMeta(false);
      }
    };
    if (groupId) loadMeta();
    return () => { active = false; };
  }, [groupId]);

  const updateField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));
  const hasListId = /^\d+$/.test(form.listId.trim()) && Number(form.listId.trim()) > 0;
  const canSubmit = !submitting && hasListId && form.name.trim() && form.subject.trim()
    && (mode === 'builder' || Boolean(templateId));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setErrorMsg('');
    setResult(null);
    try {
      const payload = {
        groupId,
        listId: form.listId.trim(),
        name: form.name.trim(),
        subject: form.subject.trim(),
        previewText: form.previewText.trim(),
        senderName: form.senderName.trim(),
        senderEmail: form.senderEmail.trim(),
        replyToEmail: form.replyToEmail.trim(),
        phone: form.phone.trim(),
        ...(mode === 'template'
          ? { templateId: Number(templateId) }
          : {
              bodyText: form.bodyText,
              vitrineUrl: form.vitrineUrl.trim(),
              videoUrl: form.videoUrl.trim(),
              brochureUrl: form.brochureUrl.trim(),
              primaryCtaLabel: form.primaryCtaLabel.trim(),
              brochureCtaLabel: form.brochureCtaLabel.trim()
            })
      };
      const res = await createDiffusionBrevoCampaignDraft(payload);
      setResult(res);
      if (onDraftCreated) onDraftCreated(res);
    } catch (err) {
      setErrorMsg(err?.message || t('diffusion.crm.campaignCreateError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DiffusionModalShell
      icon="✉️"
      title={t('diffusion.crm.campaignModalTitle')}
      subtitle={t('diffusion.crm.campaignModalSubtitle')}
      maxWidth="max-w-2xl"
      onClose={onClose}
      closeDisabled={submitting}
      onSubmit={handleSubmit}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={submitting} className="text-xs">
            {t('diffusion.common.cancel')}
          </CordelButton>
          <CordelButton type="submit" variant="vert" disabled={!canSubmit} className="text-xs font-extrabold">
            {submitting ? t('diffusion.crm.campaignCreating') : t('diffusion.crm.campaignCreateBtn')}
          </CordelButton>
        </>
      )}
    >
      {initialOverride?.listId && (
        <div className="p-2.5 rounded border border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)] text-xs font-bold">
          📦 {t('diffusion.crm.campaignWaveTargetNotice', { listId: initialOverride.listId, label: initialOverride.waveLabel || '', count: initialOverride.waveCount || 0 })}
        </div>
      )}

      {!hasListId && (
        <div className="p-2.5 rounded border border-amber-300 bg-amber-50 text-[var(--color-cordel-ocre)] text-xs font-bold">
          ⚠️ {t('diffusion.crm.campaignNoListIdWarning')}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {['builder', 'template'].map((m) => (
          <button
            key={m}
            type="button"
            disabled={submitting}
            onClick={() => setMode(m)}
            className={`p-2.5 rounded-lg border text-left cursor-pointer text-xs font-extrabold ${mode === m ? 'border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)]' : 'border-stone-300 bg-cordel-card-bg text-[var(--encre-noire)]'}`}
          >
            {m === 'builder' ? `🎨 ${t('diffusion.crm.campaignModeBuilder')}` : `📑 ${t('diffusion.crm.campaignModeTemplate')}`}
          </button>
        ))}
      </div>

      <DiffusionBrevoCampaignIdentityFields form={form} senders={senders} onChange={updateField} disabled={submitting} />

      {mode === 'template' ? (
        <div className={`${DIFFUSION_PANEL_CLASS} flex flex-col gap-1.5`}>
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.crm.campaignTemplateSelectLabel')}</label>
          <select value={templateId} onChange={(e) => setTemplateId(e.target.value)} disabled={submitting || loadingMeta} className={DIFFUSION_INPUT_CLASS}>
            <option value="">{loadingMeta ? t('diffusion.crm.campaignLoadingTemplates') : t('diffusion.crm.campaignTemplatePlaceholder')}</option>
            {templates.map((tpl) => <option key={tpl.id} value={tpl.id}>#{tpl.id} — {tpl.name}</option>)}
          </select>
        </div>
      ) : (
        <DiffusionBrevoCampaignContentFields form={form} onChange={updateField} disabled={submitting} />
      )}

      {errorMsg && (
        <div className="p-2.5 rounded border border-red-300 bg-red-50 text-[var(--color-cordel-rouge)] text-xs font-bold">
          ❌ {errorMsg}
        </div>
      )}

      {result?.ok && (
        <div className="p-3 rounded border border-emerald-400 bg-emerald-50 text-[var(--color-cordel-vert)] text-xs font-bold space-y-1">
          <div>✅ {t('diffusion.crm.campaignDraftCreated', { id: result.campaignId })}</div>
          <div className="text-[11px] font-semibold">{t('diffusion.crm.campaignDraftSafetyNote')}</div>
          {result.demo && <div className="text-[10px] opacity-80">{t('diffusion.crm.brevoDemoNotice')}</div>}
        </div>
      )}
    </DiffusionModalShell>
  );
}
