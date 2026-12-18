import React from 'react';
import { useTranslation } from '../LanguageContext';
import {
  extractValidationTagId,
  formatValidationTagDisplay,
  foldValidationTag
} from '../../utils/studioValidationPolicyUtils';
import StudioValidationChannelCreator from './StudioValidationChannelCreator';

const STATUTORY_LOCKED = ['bureau', 'ca', 'c.a', 'c.a.', 'conseil', "conseil d'administration"];

/**
 * Champs 1 (badges équipe écriture & validation) et 2 (salon Porte-Voix + création rapide)
 * de la modale de configuration du circuit Studio Social.
 */
export default function StudioValidationBadgeChannelFields({
  groupId,
  reviewerTags = [],
  onToggleBadge,
  tagsDisponibles = [],
  forumChannels = [],
  channelId = '',
  onChangeChannelId,
  showNewChannelForm = false,
  onToggleNewChannelForm,
  onNotify
}) {
  const { t } = useTranslation();

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
          1. {t('studioSocial.validationBadgesSectionLabel')}
        </label>
        <p className="text-[11px] text-cordel-master-dark/80 font-medium">
          {t('studioSocial.validationBadgesSectionHelp')}
        </p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {tagsDisponibles.map((tag) => {
            const id = extractValidationTagId(tag);
            if (!id) return null;
            const active = reviewerTags.includes(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onToggleBadge(id)}
                className={`px-2.5 py-1 text-[11px] font-bold rounded border cursor-pointer transition-all ${
                  active
                    ? 'bg-[var(--color-cordel-vert)] text-white border-encre-noire shadow-2xs'
                    : 'bg-white text-encre-noire border-cordel-master-dark/30 hover:bg-cordel-bg-light'
                }`}
              >
                {active ? '✓ ' : ''}{formatValidationTagDisplay(tag, tagsDisponibles)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark">
            2. {t('studioSocial.validationChannelSectionLabel')}
          </label>
          <button
            type="button"
            onClick={onToggleNewChannelForm}
            className="text-[10px] font-extrabold text-cordel-wood underline cursor-pointer"
          >
            ➕ {t('studioSocial.validationCreateChannelBtn')}
          </button>
        </div>
        <select
          value={channelId}
          onChange={(e) => onChangeChannelId(e.target.value)}
          className="theme-input text-xs font-bold bg-white"
        >
          <option value="">{t('studioSocial.validationAutoChannelOption')}</option>
          {forumChannels.map((chan) => {
            const isLocked = STATUTORY_LOCKED.includes(foldValidationTag(chan.name));
            return (
              <option key={chan.id} value={chan.id}>
                {chan.name}{isLocked ? ` (${t('studioSocial.validationChannelRestrictedNote')})` : ''}
              </option>
            );
          })}
        </select>

        {showNewChannelForm && (
          <StudioValidationChannelCreator
            groupId={groupId}
            selectedReviewerTags={reviewerTags}
            onNotify={onNotify}
            onCreated={(newId) => {
              onChangeChannelId(newId);
              onToggleNewChannelForm();
            }}
          />
        )}
      </div>
    </>
  );
}
