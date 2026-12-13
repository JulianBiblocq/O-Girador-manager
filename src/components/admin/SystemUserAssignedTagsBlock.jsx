import React from 'react';
import { formatTagGender, getTagId } from '../../utils/tagUtils';

/**
 * Bloc d'attribution des badges dans la carte membre de `SystemUserList`
 * incluant le raccourci 1 clic « Gérer / Créer des badges » vers `config-badges`.
 */
export default function SystemUserAssignedTagsBlock({
  userItem,
  availableTags = [],
  activeTags = [],
  currentTags = [],
  saving = false,
  onTagToggle,
  onNavigateToBadges = null,
  t
}) {
  if (availableTags.length === 0 && !onNavigateToBadges) return null;

  return (
    <div className="flex flex-col gap-1 border-t border-dashed border-cordel-master-dark/10 pt-2.5 mt-1 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
          {t('systemAdmin.assignedTags')}
        </label>
        {onNavigateToBadges && (
          <button
            type="button"
            onClick={onNavigateToBadges}
            className="text-[8.5px] font-black uppercase tracking-wider bg-cordel-bg border border-encre-noire px-2 py-0.5 rounded-[3px_5px_3px_4px] shadow-[1px_1px_0px_0px_#181716] hover:brightness-95 cursor-pointer flex items-center gap-1 text-cordel-wood"
          >
            <span>🏷️</span>
            <span>{t('badges.manageOrCreateShortcut')}</span>
          </button>
        )}
      </div>

      {availableTags.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-0.5">
          {availableTags.map((tag) => {
            const tagId = getTagId(tag);
            const isChecked = activeTags.includes(tagId) || (typeof tag === 'string' && activeTags.includes(tag));
            const formattedLabel = formatTagGender(tag, userItem.genre, false, availableTags);
            return (
              <label key={tagId} className="flex items-center gap-1.5 cursor-pointer text-[10px] font-bold select-none hover:opacity-80">
                <input
                  type="checkbox"
                  checked={isChecked}
                  disabled={saving}
                  onChange={(e) => onTagToggle(userItem.id, tagId, e.target.checked, currentTags)}
                  className="rounded border-encre-noire text-cordel-wood focus:ring-cordel-wood w-3 h-3 cursor-pointer"
                />
                <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] px-1 py-0.5 normal-case tracking-normal rotate-0 bg-transparent shadow-none border-dashed border">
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
