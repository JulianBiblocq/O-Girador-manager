import React from 'react';

/**
 * Grille d'affichage des kits d'accessoires déjà configurés par pupitre.
 */
export default function ConfiguredKitsGrid({
  kits = [],
  editingIndex,
  isUIBusy,
  onEditKit,
  onRemoveKit,
  t
}) {
  if (kits.length === 0) {
    return (
      <div className="text-center p-4 bg-cordel-bg-light/50 rounded border border-dashed border-cordel-master-dark/20 text-xs text-cordel-master-dark opacity-70 italic font-bold">
        {t('logistics.noAccessoriesKitConfigured')}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {kits.map((kit, index) => (
        <div
          key={index}
          className={`flex flex-col gap-2 p-3 border border-dashed rounded transition-colors ${
            editingIndex === index
              ? 'bg-cordel-wood/10 border-cordel-wood/50 shadow-xs'
              : 'bg-white/50 border-cordel-master-dark/30'
          }`}
        >
          <div className="flex justify-between items-start">
            <span className="text-xs font-black text-cordel-wood">{kit.pupitre}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onEditKit(index)}
                disabled={isUIBusy}
                className="text-[10px] text-blue-700 hover:text-blue-900 font-bold cursor-pointer disabled:opacity-50 px-1"
                title={t('logistics.editThisKitTitle')}
              >
                ✏️
              </button>
              <button
                type="button"
                onClick={() => onRemoveKit(index)}
                disabled={isUIBusy}
                className="text-[10px] text-red-600 hover:text-red-800 font-bold ml-1 cursor-pointer disabled:opacity-50 px-1"
                title={t('logistics.removeThisKitTitle')}
              >
                🗑️
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-1">
            {kit.accessories.map((acc, accIdx) => {
              const nomAcc = typeof acc === 'object' ? acc.name : acc;
              return (
                <span
                  key={accIdx}
                  className="bg-cordel-bg-light px-2 py-0.5 rounded text-[9px] font-bold text-encre-noire border border-encre-noire/20 shadow-sm"
                >
                  {nomAcc}
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
