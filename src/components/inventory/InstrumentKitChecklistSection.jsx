import React from 'react';
import { findMatchingLogisticsKit } from './inventoryConstants';

/** Section dynamique des accessoires de kit associés à la famille physique d'un instrument. */
export default function InstrumentKitChecklistSection({
  formData = {},
  setFormData,
  logisticsKits = [],
  supplies = [],
  saving = false,
  t
}) {
  const activeKit = findMatchingLogisticsKit(formData.type, logisticsKits);
  const kitAccessories = activeKit?.accessories || [];
  const checkedKitItems = formData.kitChecklist || [];

  return (
    <div className="flex flex-col gap-1 pt-1 border-t border-dashed border-cordel-master-dark/15">
      <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark mb-1 flex items-center justify-between">
        <span>{t('logistics.kitAssociatedAccessories')}</span>
        {kitAccessories.length > 0 && (
          <span className="text-[9px] bg-cordel-master-dark/10 px-1 rounded text-cordel-master-dark font-bold">
            {checkedKitItems.filter((accId) =>
              kitAccessories.some((k) => (typeof k === 'string' ? k === accId : k.supplyId === accId))
            ).length}/{kitAccessories.length}
          </span>
        )}
      </label>

      <div className="flex flex-col gap-1.5 p-2 bg-cordel-bg-light/50 border border-encre-noire/10 rounded">
        {kitAccessories.length === 0 ? (
          <span className="text-[9px] text-stone-500 italic mt-1">
            {t('logistics.noKitConfiguredForPupitre')}
          </span>
        ) : (
          <div className="flex flex-wrap gap-1.5 mt-1">
            {kitAccessories.map((acc) => {
              const supplyId = typeof acc === 'string' ? acc : acc.supplyId;
              const fallbackName = typeof acc === 'string' ? acc : acc.name;
              const isChecked = checkedKitItems.includes(supplyId);
              const supplyInfo = supplies.find((s) => s.id === supplyId);
              const supplyName = supplyInfo ? supplyInfo.nom : fallbackName;
              const stockCount = supplyInfo ? supplyInfo.quantiteStock : '?';

              return (
                <label
                  key={supplyId}
                  className={`flex items-center gap-1.5 p-1 px-1.5 rounded text-[10px] font-bold cursor-pointer transition-colors border ${
                    isChecked
                      ? 'bg-cordel-master-light/20 border-cordel-master-dark/30 text-cordel-wood shadow-xs'
                      : 'bg-white dark:bg-stone-800 border-encre-noire/15 text-encre-noire/70 hover:bg-stone-50'
                  }`}
                  title={supplyInfo ? t('logisticsUi.stockAvailableTitle', { count: stockCount }) : ''}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => {
                      const newChecked = e.target.checked
                        ? [...checkedKitItems, supplyId]
                        : checkedKitItems.filter((id) => id !== supplyId);
                      if (setFormData) {
                        setFormData((prev) => ({ ...prev, kitChecklist: newChecked }));
                      }
                    }}
                    disabled={saving}
                    className="w-3.5 h-3.5 text-cordel-wood rounded cursor-pointer"
                  />
                  <span>{supplyName}</span>
                  {!isChecked && supplyInfo && (
                    <span className={`text-[8px] opacity-70 ${stockCount <= 0 ? 'text-red-600 font-black' : ''}`}>
                      ({stockCount})
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
