import React, { useState, useEffect } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { saveStudioValidationConfig } from '../../services/commsStudioVitrineService';
import StudioValidationBadgeChannelFields from './StudioValidationBadgeChannelFields';

const AUTO_DELAY_OPTIONS = [0, 24, 48, 72, 168];

/**
 * Modale de réglage du circuit de validation pair-à-pair Studio Social :
 * badges valideurs, salon Porte-Voix dédié, mode d'approbation et délai d'auto-validation.
 */
export default function StudioValidationSettingsModal({
  isOpen,
  onClose,
  groupId,
  validationConfig,
  tagsDisponibles = [],
  forumChannels = [],
  onNotify
}) {
  const { t } = useTranslation();
  const [reviewerTags, setReviewerTags] = useState([]);
  const [channelId, setChannelId] = useState('');
  const [approvalMode, setApprovalMode] = useState('unanimity');
  const [autoValidateHours, setAutoValidateHours] = useState(48);
  const [showNewChannelForm, setShowNewChannelForm] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setReviewerTags(Array.isArray(validationConfig?.reviewerTags) ? validationConfig.reviewerTags : []);
    setChannelId(validationConfig?.channelId || '');
    setApprovalMode(validationConfig?.approvalMode === 'first_peer' ? 'first_peer' : 'unanimity');
    setAutoValidateHours(Number(validationConfig?.autoValidateHours ?? 48));
    setShowNewChannelForm(false);
  }, [isOpen, validationConfig]);

  if (!isOpen) return null;

  const toggleBadge = (tagId) => {
    setReviewerTags((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!groupId || saving) return;
    setSaving(true);
    try {
      await saveStudioValidationConfig({
        groupId,
        studioValidationConfig: {
          reviewerTags,
          channelId,
          approvalMode,
          autoValidateHours: Number(autoValidateHours)
        }
      });
      if (typeof onNotify === 'function') onNotify(t('studioSocial.validationSettingsSavedToast'), 'success');
      onClose();
    } catch (err) {
      console.error('StudioValidationSettingsModal - Erreur sauvegarde :', err);
      if (typeof onNotify === 'function') {
        onNotify(t('studioSocial.validationSettingsSaveError', { error: err?.message || err }), 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const formatDelayOption = (hours) => {
    if (hours === 0) return t('studioSocial.validationDelayDisabled');
    if (hours === 48) return t('studioSocial.validationDelay48h');
    if (hours === 72) return t('studioSocial.validationDelay72h');
    if (hours === 168) return t('studioSocial.validationDelay7d');
    return t('studioSocial.validationDelayHours', { hours });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-encre-noire/70 backdrop-blur-sm">
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <CordelCard variant="default" useExtremeBorder={true} className="p-5 flex flex-col gap-4 text-left bg-cordel-bg">
          <div className="flex justify-between items-start border-b-2 border-dashed border-cordel-master-dark/25 pb-2">
            <h3 className="font-heading font-black text-sm uppercase tracking-wider text-encre-noire">
              ⚙️ {t('studioSocial.validationModalTitle')}
            </h3>
            <button type="button" onClick={onClose} className="text-base font-extrabold text-cordel-wood cursor-pointer">
              ✕
            </button>
          </div>

          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <StudioValidationBadgeChannelFields
              groupId={groupId}
              reviewerTags={reviewerTags}
              onToggleBadge={toggleBadge}
              tagsDisponibles={tagsDisponibles}
              forumChannels={forumChannels}
              channelId={channelId}
              onChangeChannelId={setChannelId}
              showNewChannelForm={showNewChannelForm}
              onToggleNewChannelForm={() => setShowNewChannelForm((prev) => !prev)}
              onNotify={onNotify}
            />

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
                3. {t('studioSocial.validationApprovalModeLabel')}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'unanimity', label: t('studioSocial.validationModeUnanimity') },
                  { id: 'first_peer', label: t('studioSocial.validationModeFirstPeer') }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setApprovalMode(opt.id)}
                    className={`px-3 py-2 text-[11px] font-extrabold rounded border cursor-pointer text-center ${
                      approvalMode === opt.id
                        ? 'bg-[var(--color-cordel-vert)] text-white border-encre-noire shadow-2xs'
                        : 'bg-white text-encre-noire border-cordel-master-dark/30'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
                4. {t('studioSocial.validationAutoDelayLabel')}
              </label>
              <select
                value={autoValidateHours}
                onChange={(e) => setAutoValidateHours(Number(e.target.value))}
                className="theme-input text-xs font-bold bg-white"
              >
                {AUTO_DELAY_OPTIONS.map((hours) => (
                  <option key={hours} value={hours}>
                    {formatDelayOption(hours)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-dashed border-cordel-master-dark/25">
              <CordelButton type="button" variant="default" onClick={onClose} className="text-xs px-3 py-1.5">
                {t('common.cancel')}
              </CordelButton>
              <CordelButton type="submit" variant="vert" disabled={saving} useExtremeBorder={true} className="text-xs px-4 py-1.5 font-black uppercase">
                {saving ? '...' : t('common.save')}
              </CordelButton>
            </div>
          </form>
        </CordelCard>
      </div>
    </div>
  );
}
