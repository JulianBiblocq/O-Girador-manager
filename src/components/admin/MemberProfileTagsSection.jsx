import React from 'react';
import { formatTagGender, getTagId } from '../../utils/tagUtils';
import { XiloTag } from '../XiloIcons';

/**
 * Section 6 de `MemberProfileEditModal` : sélection des badges attribués à un membre
 * avec raccourci 1 clic « Gérer / Créer des badges » vers `config-badges` pour les profils autorisés.
 */
export default function MemberProfileTagsSection({
  availableTags = [],
  selectedTags = [],
  genre = '',
  onToggleTag,
  onNavigateToBadges = null,
  t
}) {
  if (availableTags.length === 0 && !onNavigateToBadges) return null;

  return (
    <div className="border border-dashed border-cordel-master-dark/20 p-4 rounded bg-white/40 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-extrabold uppercase text-cordel-wood text-[11px] flex items-center gap-1.5">
          <XiloTag size={14} /> {t('adminMembersUi.modalSec6AssignedTags')}
        </h4>
        {onNavigateToBadges && (
          <button
            type="button"
            onClick={onNavigateToBadges}
            className="text-[9px] font-black uppercase tracking-wider bg-cordel-bg border border-encre-noire px-2.5 py-1 rounded-[4px_6px_3px_5px] shadow-[1.5px_1.5px_0px_0px_#181716] hover:brightness-95 cursor-pointer flex items-center gap-1 text-cordel-wood"
          >
            <span>🏷️</span>
            <span>{t('badges.manageOrCreateShortcut')}</span>
          </button>
        )}
      </div>

      {availableTags.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-2 mt-1">
          {availableTags.map((tag) => {
            const tagId = getTagId(tag);
            const isChecked = selectedTags.includes(tagId) || (typeof tag === 'string' && selectedTags.includes(tag));
            const formattedLabel = formatTagGender(tag, genre, false, availableTags);
            return (
              <label key={tagId} className="flex items-center gap-1.5 cursor-pointer text-xs font-bold select-none hover:opacity-80">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) => onToggleTag(tagId, e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-encre-noire text-cordel-wood focus:ring-cordel-wood"
                />
                <span className="theme-stamp-badge theme-stamp-badge-wood text-[9px] px-1.5 py-0.5 bg-transparent border border-dashed">
                  {formattedLabel}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
