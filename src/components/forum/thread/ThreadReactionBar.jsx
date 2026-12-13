import React from 'react';
import { useTranslation } from '../../LanguageContext';

const REACTION_EMOJIS = ['👍', '👎', '❤️', '👏'];

/**
 * Barre de réactions rapides sous un message du Porte-Voix (émojis, compteurs et infobulles).
 */
export default function ThreadReactionBar({
  reactions = {},
  currentUserId,
  onToggle,
  allUsers = [],
  t: propT
}) {
  const i18n = useTranslation();
  const t = propT || i18n.t;

  const getUserName = (uid) => {
    const found = allUsers.find((u) => u.id === uid || u.uid === uid);
    return found ? `${found.prenom} ${found.nom}` : t('commsUi.unknownAuthor');
  };

  return (
    <div className="flex items-center gap-1.5 mt-2 flex-wrap select-none">
      {REACTION_EMOJIS.map((emoji) => {
        const usersWhoReacted = reactions[emoji] || [];
        const count = usersWhoReacted.length;
        const hasReacted = usersWhoReacted.includes(currentUserId);

        if (count === 0) {
          return (
            <button
              key={emoji}
              type="button"
              onClick={() => onToggle(emoji)}
              className="opacity-60 hover:opacity-100 text-[14px] transition-opacity cursor-pointer p-0.5 grayscale hover:grayscale-0"
              title={t('commsUi.reactTooltip')}
            >
              {emoji}
            </button>
          );
        }

        const tooltipText = usersWhoReacted.map(getUserName).join(', ');

        return (
          <button
            key={emoji}
            type="button"
            onClick={() => onToggle(emoji)}
            className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-[12px] text-[13px] font-black border transition-all cursor-pointer shadow-xs active:translate-y-[0.5px] ${
              hasReacted
                ? 'bg-[var(--color-cordel-ocre)]/15 border-[#c05621]/40 text-[var(--color-cordel-ocre)]'
                : 'bg-white/90 border-encre-noire/30 text-encre-noire/80 hover:bg-stone-100'
            }`}
            title={tooltipText}
          >
            <span className="text-[14px]">{emoji}</span>
            <span className="text-[11px] leading-none">{count}</span>
          </button>
        );
      })}
    </div>
  );
}
