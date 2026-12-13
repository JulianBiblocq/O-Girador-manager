import React from 'react';
import CordelCard from '../../CordelCard';
import CordelButton from '../../CordelButton';

/**
 * Carte de création et gestion des pupitres composés (instruments liés).
 */
export default function LinkedPupitresCard({
  instrumentsDisponibles = [],
  linkedInstruments = [],
  newPupitreName,
  setNewPupitreName,
  selectedInstrumentsForLink = [],
  setSelectedInstrumentsForLink,
  handleLinkInstruments,
  handleRemoveLink,
  saving,
  tFunc
}) {
  return (
    <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5 mt-4">
      <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-3">
        🔗 {tFunc('settings.organization.instrumentsCatalogBlock.instrumentsLiesPupitres')}
      </h3>

      <div className="flex flex-col gap-3 pb-3 border-b border-dashed border-cordel-master-dark/15 text-xs">
        <div className="flex flex-col gap-2 text-left">
          <div className="flex flex-col gap-1">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
              {tFunc('settings.organization.instrumentsCatalogBlock.nomDuPupitreOptionnel')}
            </label>
            <input
              type="text"
              value={newPupitreName}
              onChange={(e) => setNewPupitreName(e.target.value)}
              placeholder={tFunc('settings.organization.instrumentsCatalogBlock.nomDuPupitreOptionnel')}
              className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full"
            />
          </div>

          <div className="flex flex-col gap-1 mt-1">
            <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark mb-1">
              {tFunc('settings.organization.instrumentsCatalogBlock.selectionnerLesInstrumentsDuPupitre')}
            </label>
            <div className="flex flex-wrap gap-2 p-3 border-2 border-dashed border-[var(--cordel-border)] rounded-[4px_8px_3px_6px] bg-[var(--cordel-master-bg)] max-h-40 overflow-y-auto">
              {instrumentsDisponibles.map((inst) => {
                const isSelected = selectedInstrumentsForLink.includes(inst);
                return (
                  <label
                    key={inst}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[4px_8px_3px_6px] border border-[var(--cordel-border)] cursor-pointer select-none text-[10px] font-bold transition-all ${
                      isSelected
                        ? 'bg-[var(--cordel-wood)] text-white shadow-sm'
                        : 'bg-[var(--cordel-bg)] text-[var(--cordel-text)] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {
                        if (isSelected) {
                          setSelectedInstrumentsForLink((prev) => prev.filter((i) => i !== inst));
                        } else {
                          setSelectedInstrumentsForLink((prev) => [...prev, inst]);
                        }
                      }}
                      className="hidden"
                    />
                    {inst}
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <CordelButton
            type="button"
            variant="ocre"
            useExtremeBorder={true}
            onClick={handleLinkInstruments}
            disabled={saving || selectedInstrumentsForLink.length < 2}
            className="py-1.5 text-[10px] px-3 uppercase tracking-widest font-black shrink-0"
          >
            {tFunc('settings.organization.instrumentsCatalogBlock.creerLePupitre')}
          </CordelButton>
        </div>
      </div>

      <div className="flex flex-col gap-2 mt-3 text-left">
        <span className="text-[10px] font-bold uppercase tracking-wider text-cordel-master-dark mb-1">
          {tFunc('settings.organization.instrumentsCatalogBlock.pupitresConfigures')}
        </span>
        {linkedInstruments.length === 0 ? (
          <span className="text-[10px] italic opacity-60">
            {tFunc('settings.organization.instrumentsCatalogBlock.aucunPupitreConfigurePourLe')}
          </span>
        ) : (
          <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
            {linkedInstruments.map((group, index) => {
              const instrumentsArray = group.instruments || (Array.isArray(group) ? group : [group.inst1, group.inst2]);
              const groupLabel = group.name
                ? `${group.name} (${instrumentsArray.join(' + ')})`
                : instrumentsArray.join(' + ');
              return (
                <span
                  key={index}
                  className="theme-stamp-badge theme-stamp-badge-wood text-[9px] px-2 py-0.5 border-dashed flex items-center gap-1.5"
                >
                  {groupLabel}
                  <button
                    type="button"
                    onClick={() => handleRemoveLink(index)}
                    className="text-[9px] hover:text-red-500 font-bold ml-1 cursor-pointer select-none"
                    title={tFunc('settings.organization.instrumentsCatalogBlock.supprimer')}
                  >
                    ✕
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </div>
    </CordelCard>
  );
}
