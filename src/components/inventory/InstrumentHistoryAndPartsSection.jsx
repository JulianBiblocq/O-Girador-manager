import React from 'react';

/**
 * Sections « Nomenclature des pièces détachées » et « Historique des mouvements »
 * pour la modale d'édition complète d'un instrument.
 */
export default function InstrumentHistoryAndPartsSection({
  formData,
  setFormData,
  inventoryParts = [],
  usersList = [],
  saving = false,
  dateLocale = 'fr-FR',
  t
}) {
  const availableParts = (inventoryParts || []).filter(
    (p) => p.status === 'En stock' || (formData.nomenclature || []).includes(p.id)
  );

  return (
    <>
      {/* Nomenclature (Pièces détachées assignées) */}
      <div className="flex flex-col gap-1 border-t border-dashed border-cordel-master-dark/15 pt-2">
        <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
          {t('logistics.nomenclatureAssignedParts')}
        </label>
        <div className="max-h-32 overflow-y-auto border border-dashed border-encre-noire/25 rounded p-2 flex flex-col gap-1.5 bg-[#fdfaf2] dark:bg-[#201d1a]">
          {availableParts.length === 0 ? (
            <span className="text-[10px] opacity-60 font-semibold">{t('logistics.noPartAvailableInStock')}</span>
          ) : (
            availableParts.map((part) => {
              const isSelected = (formData.nomenclature || []).includes(part.id);
              return (
                <label
                  key={part.id}
                  className={`flex items-center justify-between gap-2 p-1.5 rounded text-[10px] font-bold cursor-pointer transition-colors border ${
                    isSelected
                      ? 'bg-cordel-wood/10 border-cordel-wood text-cordel-wood'
                      : 'bg-transparent border-transparent hover:bg-black/5 text-encre-noire'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => {
                        const nom = formData.nomenclature || [];
                        const newNom = e.target.checked
                          ? [...nom, part.id]
                          : nom.filter((id) => id !== part.id);
                        if (setFormData) {
                          setFormData((prev) => ({ ...prev, nomenclature: newNom }));
                        }
                      }}
                      disabled={saving}
                      className="w-3.5 h-3.5 text-cordel-wood rounded cursor-pointer"
                    />
                    <span>{part.nom}</span>
                  </div>
                  <span className="px-1.5 py-0.5 bg-white/50 dark:bg-stone-800/50 border border-encre-noire/20 rounded text-[8px] uppercase tracking-wider opacity-80">
                    {part.typePiece}
                  </span>
                </label>
              );
            })
          )}
        </div>
      </div>

      {/* Historique des mouvements et prêts de l'instrument */}
      {formData.historiqueMouvements && formData.historiqueMouvements.length > 0 && (
        <div className="flex flex-col gap-1 border-t border-dashed border-cordel-master-dark/15 pt-2">
          <label className="text-[8px] uppercase font-bold tracking-wider text-cordel-master-dark">
            {t('logistics.movementHistoryPrefix', { count: formData.historiqueMouvements.length })}
          </label>
          <div className="max-h-28 overflow-y-auto border border-dashed border-encre-noire/25 rounded p-2 flex flex-col gap-1.5 bg-[#fdfaf2] dark:bg-[#201d1a]">
            {formData.historiqueMouvements.slice().reverse().map((mvt, mIdx) => {
              const fromUser = usersList.find((u) => u.id === mvt.fromUserId);
              const toUser = usersList.find((u) => u.id === mvt.toUserId);
              const dateStr = mvt.date
                ? new Date(mvt.date).toLocaleDateString(dateLocale, { day: '2-digit', month: '2-digit', year: 'numeric' })
                : '';
              return (
                <div key={mIdx} className="text-[9px] flex items-center justify-between gap-1 p-1 bg-white/70 dark:bg-stone-800 rounded border border-encre-noire/10">
                  <span className="font-bold text-cordel-wood">{mvt.action || t('logisticsUi.movementDefaultAction')}</span>
                  <span className="text-stone-600 truncate max-w-[200px]">
                    {toUser ? `${toUser.prenom} ${toUser.nom}` : fromUser ? t('logisticsUi.movementFromUser', { name: `${fromUser.prenom} ${fromUser.nom}` }) : ''}
                  </span>
                  <span className="text-[8px] text-stone-400 font-mono shrink-0">{dateStr}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
