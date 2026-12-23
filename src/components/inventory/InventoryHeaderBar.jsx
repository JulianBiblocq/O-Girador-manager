import React from 'react';
import { XiloCaixa, XiloChisel } from '../XiloIcons';
import TroupeDiapasonBadge from '../lutherie/TroupeDiapasonBadge';

const DIAPASON_VISIBLE_TABS = new Set(['instruments', 'lutherie', 'parts', 'projects', 'supplies', 'tools']);

/**
 * Barre d'en-tête compacte du gestionnaire d'inventaire & lutherie.
 * Intègre le badge temps réel du diapason Cloud sur les onglets `instruments` et lutherie.
 */
export default function InventoryHeaderBar({ groupId, activeTab, saving, onBack, t }) {
  const showDiapasonBadge = DIAPASON_VISIBLE_TABS.has(activeTab);

  const renderTitle = () => {
    if (activeTab === 'pupitres') return <><XiloCaixa size={14} /> {t('poles.tabLogisticsPupitres')}</>;
    if (activeTab === 'kits') return <>🎒 {t('poles.tabLogisticsKits')}</>;
    if (activeTab === 'carpool') return <>🚗 {t('poles.tabLogisticsCarpool')}</>;
    if (activeTab === 'projects') return <><XiloChisel size={14} /> {t('poles.tabInventoryProjects')}</>;
    if (activeTab === 'parts') return <><XiloChisel size={14} /> {t('poles.tabInventoryParts')}</>;
    if (activeTab === 'supplies') return <><XiloChisel size={14} /> {t('poles.tabInventorySupplies')}</>;
    if (activeTab === 'tools') return <><XiloChisel size={14} /> {t('poles.tabWorkshopTools')}</>;
    return <><XiloCaixa size={14} /> {t('poles.tabInventory') || t('inventory.title')}</>;
  };

  return (
    <div className="flex flex-wrap justify-between items-center gap-2 pb-2 border-b-2 border-dashed border-cordel-master-dark/30 select-none">
      <button
        type="button"
        onClick={onBack}
        disabled={saving}
        className="text-[10px] font-black uppercase tracking-widest bg-cordel-bg border border-encre-noire px-3 py-1 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-95 cursor-pointer disabled:opacity-50 flex items-center justify-center"
      >
        ← {t('common.back')}
      </button>

      <div className="flex items-center gap-2 flex-wrap justify-end">
        {showDiapasonBadge && <TroupeDiapasonBadge groupId={groupId} />}
        <h2 className="text-sm font-extrabold tracking-widest text-cordel-wood uppercase flex items-center gap-1">
          {renderTitle()}
        </h2>
      </div>
    </div>
  );
}
