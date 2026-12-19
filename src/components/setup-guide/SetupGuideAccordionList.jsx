import React, { useState } from 'react';
import { resolveLocalizedGuideText } from '../../config/poleGuides';

/**
 * Liste de tiroirs accordéons dépliables pas-à-pas au style Cordel
 * (frise d'inscription en 4 étapes, solutions Photos/Vidéos et options E-mails/Brevo).
 */
export default function SetupGuideAccordionList({
  groups = [],
  isPt = false,
  canAccessDestination = null,
  onTriggerAction = null
}) {
  const [openIds, setOpenIds] = useState(() => {
    const firstId = groups?.[0]?.items?.[0]?.id;
    return firstId ? { [firstId]: true } : {};
  });

  if (!Array.isArray(groups) || groups.length === 0) return null;

  const toggleItem = (itemId) => {
    setOpenIds((prev) => ({
      ...prev,
      [itemId]: !prev[itemId]
    }));
  };

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group.id} className="space-y-2">
          <h4 className="text-xs font-black uppercase tracking-wider text-cordel-wood border-b border-dashed border-encre-noire/25 pb-1">
            {resolveLocalizedGuideText(group.title, isPt)}
          </h4>

          <div className="space-y-2">
            {(group.items || []).map((item) => {
              const isOpen = Boolean(openIds[item.id]);
              return (
                <div
                  key={item.id}
                  className="bg-cordel-bg-light border-2 border-encre-noire/80 rounded-[6px_9px_7px_8px] shadow-[2px_2px_0px_0px_var(--color-encre-noire)] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleItem(item.id)}
                    aria-expanded={isOpen}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-cordel-bg/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <span className="text-base shrink-0">{item.icon}</span>
                      {item.badge && (
                        <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border border-encre-noire/40 bg-cordel-bg text-cordel-wood shrink-0">
                          {resolveLocalizedGuideText(item.badge, isPt)}
                        </span>
                      )}
                      <span className="text-xs font-black text-encre-noire leading-snug">
                        {resolveLocalizedGuideText(item.title, isPt)}
                      </span>
                    </div>
                    <span className="text-xs font-black text-encre-noire/70 shrink-0">
                      {isOpen ? '▾' : '▸'}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-3.5 pb-3 pt-1.5 border-t border-dashed border-encre-noire/20 bg-cordel-card-bg/60 space-y-2">
                      {(item.steps || []).map((step, idx) => (
                        <p
                          key={`${item.id}-step-${idx}`}
                          className="text-xs text-encre-noire/90 leading-relaxed font-medium"
                        >
                          {resolveLocalizedGuideText(step, isPt)}
                        </p>
                      ))}
                      {item.action && onTriggerAction && (!canAccessDestination || canAccessDestination(item.action)) && (
                        <button
                          type="button"
                          onClick={() => onTriggerAction(item.action)}
                          className="mt-1 px-2.5 py-1 text-[11px] font-black rounded border-2 border-encre-noire theme-bg-ocre text-encre-noire hover:brightness-105 cursor-pointer"
                        >
                          {item.action.icon} {resolveLocalizedGuideText(item.action.label, isPt)} →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
