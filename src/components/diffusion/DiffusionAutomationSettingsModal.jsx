import React, { useState, useEffect } from 'react';
import CordelButton from '../CordelButton';
import DiffusionModalShell from './DiffusionModalShell';
import DiffusionAutomationSettingsFields from './DiffusionAutomationSettingsFields';
import { useTranslation } from '../LanguageContext';
import { normalizeDiffusionAutomationSettings } from '../../utils/diffusionFollowUpUtils';
import {
  listDiffusionBrevoTemplates,
  saveDiffusionAutomationSettings
} from '../../services/diffusionBrevoService';

/**
 * Modale de réglage par association des relances Diffusion, de la synchro quotidienne Brevo
 * et du seuil d'alerte de cumul quotidien (compatible Mode Démo et RBAC Pôle Diffusion).
 */
export default function DiffusionAutomationSettingsModal({
  isOpen = true,
  onClose,
  groupId,
  associationSettings = {},
  onSaved
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => normalizeDiffusionAutomationSettings(associationSettings));
  const [templates, setTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !groupId) return undefined;
    let active = true;
    const loadTemplates = async () => {
      setLoadingTemplates(true);
      try {
        const res = await listDiffusionBrevoTemplates({ groupId });
        if (active) setTemplates(Array.isArray(res?.templates) ? res.templates : []);
      } catch {
        // Saisie ou choix vide toujours utilisable même sans clé Brevo configurée
      } finally {
        if (active) setLoadingTemplates(false);
      }
    };
    loadTemplates();
    return () => { active = false; };
  }, [isOpen, groupId]);

  if (!isOpen) return null;

  const handlePatch = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const handleSave = async () => {
    if (saving || !groupId) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const res = await saveDiffusionAutomationSettings({ groupId, settings: form });
      if (onSaved) onSaved(res?.settings || normalizeDiffusionAutomationSettings(form));
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || t('diffusion.crm.automationSettingsSaveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DiffusionModalShell
      icon="⚙️"
      title={t('diffusion.crm.automationSettingsTitle')}
      subtitle={t('diffusion.crm.automationSettingsSubtitle')}
      maxWidth="max-w-lg"
      onClose={onClose}
      closeDisabled={saving}
      footerEnd={(
        <>
          <CordelButton type="button" variant="default" onClick={onClose} disabled={saving} className="text-xs">
            {t('diffusion.common.cancel')}
          </CordelButton>
          <CordelButton type="button" variant="vert" onClick={handleSave} disabled={saving} className="text-xs font-extrabold">
            {saving ? t('diffusion.common.saving') : t('diffusion.crm.automationSettingsSaveBtn')}
          </CordelButton>
        </>
      )}
    >
      <DiffusionAutomationSettingsFields
        form={form}
        onPatch={handlePatch}
        templates={templates}
        loadingTemplates={loadingTemplates}
        disabled={saving}
      />
      {errorMsg && (
        <div className="p-2.5 rounded border border-red-300 bg-red-50 text-[var(--color-cordel-rouge)] text-xs font-bold">
          ❌ {errorMsg}
        </div>
      )}
    </DiffusionModalShell>
  );
}
