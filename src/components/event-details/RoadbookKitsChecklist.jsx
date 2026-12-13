import React, { useState } from 'react';
import { useCollectiveKits, calculateKitStatus } from '../../hooks/useCollectiveKits';
import { useTranslation } from '../LanguageContext';

/**
 * Section Matériel & Checklist de la Feuille de Route interactive.
 * Affiche les effectifs par pupitre et le statut en temps réel des malles régie sélectionnées.
 */
export default function RoadbookKitsChecklist({
  event = {},
  logistique = {},
  presentsByInstrument = {}
}) {
  const { t } = useTranslation();
  const { kits } = useCollectiveKits(event.groupId);
  const [openMaquillage, setOpenMaquillage] = useState(false);
  const [openSecours, setOpenSecours] = useState(false);
  const [openCustomKits, setOpenCustomKits] = useState({});

  const selectedMalles = Array.isArray(event.logistiqueMalles) && event.logistiqueMalles.length > 0
    ? event.logistiqueMalles
    : [
        logistique.maquillageRequis ? t('eventRoadbookUi.kitMakeup') : null,
        logistique.trousseSecoursBouchons ? t('eventRoadbookUi.kitFirstAid') : null,
        logistique.reserveBaguettes ? t('eventRoadbookUi.kitSticksReserve') : null,
        ...(Array.isArray(event.mallesSpecifiques) ? event.mallesSpecifiques : [])
      ].filter(Boolean);

  const maquillageRequis = Boolean(
    logistique.maquillageRequis || selectedMalles.some((m) => /maquillage|maquiagem/i.test(m))
  );
  const trousseSecoursBouchons = Boolean(
    logistique.trousseSecoursBouchons || selectedMalles.some((m) => /secours|pharmacie|socorros/i.test(m))
  );
  const reserveBaguettes = Boolean(
    logistique.reserveBaguettes || selectedMalles.some((m) => /baguette|mailloche|baqueta|maceta/i.test(m))
  );

  const kitMaquillage = kits.find((k) => k.type === 'maquillage' || /maquillage|maquiagem/i.test(k.nom || ''));
  const kitSecours = kits.find((k) => k.type === 'secours' || /secours|socorros/i.test(k.nom || ''));

  const otherMalles = selectedMalles.filter((m) => (
    !/maquillage|maquiagem|secours|pharmacie|socorros|baguette|mailloche|baqueta|maceta/i.test(m)
  ));

  const renderBadge = (statusObj) => {
    if (!statusObj) {
      return (
        <span className="text-[9px] px-1.5 py-0.5 rounded bg-neutral-200 text-neutral-600 font-bold">
          {t('eventRoadbookUi.badgeToInventory')}
        </span>
      );
    }
    if (statusObj.color === 'green') {
      return (
        <span className="text-[9px] px-2 py-0.5 rounded font-black uppercase bg-emerald-100 text-emerald-900 border border-emerald-400">
          {t('eventRoadbookUi.badgeReady')}
        </span>
      );
    }
    if (statusObj.color === 'red') {
      return (
        <span className="text-[9px] px-2 py-0.5 rounded font-black uppercase bg-red-100 text-red-900 border border-red-400">
          🚨 {statusObj.label}
        </span>
      );
    }
    return (
      <span className="text-[9px] px-2 py-0.5 rounded font-black uppercase bg-amber-100 text-amber-900 border border-amber-400">
        ⚠️ {statusObj.label}
      </span>
    );
  };

  const renderKitItems = (kit) => {
    const items = kit?.items || [];
    if (items.length === 0) {
      return <p className="text-[10px] italic text-neutral-500 pl-2">{t('eventRoadbookUi.kitNoItems')}</p>;
    }
    return (
      <div className="mt-1.5 p-2 bg-white/90 rounded border border-neutral-300 space-y-1 text-[11px]">
        {items.map((it) => (
          <div key={it.id} className="flex items-center justify-between gap-1 border-b border-dashed border-neutral-200 pb-0.5 last:border-none">
            <span className="truncate">• {it.nom}</span>
            <span className="font-bold shrink-0 ml-1 text-neutral-700">
              {it.quantiteActuelle}/{it.quantiteCible}
              {it.statut === 'a_racheter' && (
                <span className="ml-1 text-[8px] bg-red-100 text-red-800 px-1 rounded font-black">
                  {t('eventRoadbookUi.badgeToBuy')}
                </span>
              )}
            </span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="bg-[var(--color-cordel-papier-card,#f5efe6)] p-3 rounded-lg border border-[var(--theme-border-color,#181716)] text-left">
      <h3 className="font-bold text-[var(--color-cordel-encre,#181716)] mb-2 uppercase text-xs tracking-wider flex items-center justify-between">
        <span>🎒 {t('agenda.logisticsChecklist')}</span>
        <span className="text-[10px] font-normal text-neutral-500 lowercase">{t('eventRoadbookUi.stageCheckTag')}</span>
      </h3>

      {/* Effectifs présents par pupitre */}
      <div className="mb-2.5">
        <span className="text-[10px] uppercase font-bold text-[var(--color-cordel-marron,#8b5e34)] block mb-1">
          {t('eventRoadbookUi.presentHeadcountBySection')}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(presentsByInstrument).map(([inst, members]) => (
            <span key={inst} className="px-2 py-0.5 bg-white rounded border border-[var(--theme-border-color,#181716)] text-xs font-semibold">
              {inst} : {members.length}
            </span>
          ))}
        </div>
      </div>

      {/* Trousses & Mallettes collectives connectées */}
      <div className="space-y-2 pt-2 border-t border-[var(--theme-border-color,#181716)] text-xs">
        {maquillageRequis && (
          <div className="p-2 rounded bg-white/70 border border-neutral-300 transition-all">
            <div onClick={() => setOpenMaquillage(!openMaquillage)} className="flex items-center justify-between gap-2 cursor-pointer select-none">
              <div className="flex items-center gap-1.5 font-bold text-[var(--color-cordel-encre,#181716)]">
                <span>🧰</span>
                <span>{t('eventRoadbookUi.kitMakeup')}</span>
                <span className="text-[10px] text-neutral-500 font-normal">
                  {t('eventRoadbookUi.itemsCountLabel', { count: (kitMaquillage?.items || []).length })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {renderBadge(kitMaquillage ? calculateKitStatus(kitMaquillage) : null)}
                <span className="text-xs text-neutral-500">{openMaquillage ? '▲' : '▼'}</span>
              </div>
            </div>
            {openMaquillage && renderKitItems(kitMaquillage)}
          </div>
        )}

        {trousseSecoursBouchons && (
          <div className="p-2 rounded bg-white/70 border border-neutral-300 transition-all">
            <div onClick={() => setOpenSecours(!openSecours)} className="flex items-center justify-between gap-2 cursor-pointer select-none">
              <div className="flex items-center gap-1.5 font-bold text-[var(--color-cordel-encre,#181716)]">
                <span>🧰</span>
                <span>{t('eventRoadbookUi.kitFirstAid')}</span>
                <span className="text-[10px] text-neutral-500 font-normal">
                  {t('eventRoadbookUi.itemsCountLabel', { count: (kitSecours?.items || []).length })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {renderBadge(kitSecours ? calculateKitStatus(kitSecours) : null)}
                <span className="text-xs text-neutral-500">{openSecours ? '▲' : '▼'}</span>
              </div>
            </div>
            {openSecours && renderKitItems(kitSecours)}
          </div>
        )}

        {reserveBaguettes && (
          <div className="p-2 rounded bg-white/70 border border-neutral-300 flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-bold text-[var(--color-cordel-encre,#181716)]">
              <span>🧰</span>
              <span>{t('eventRoadbookUi.kitSticksReserve')}</span>
            </div>
            <span className="text-[9px] px-2 py-0.5 rounded font-black uppercase bg-emerald-100 text-emerald-900 border border-emerald-400">
              {t('eventRoadbookUi.badgePlanned')}
            </span>
          </div>
        )}

        {otherMalles.map((malleName) => {
          const matchedKit = kits.find((k) => k.nom === malleName || k.id === malleName);
          const status = matchedKit ? calculateKitStatus(matchedKit) : null;
          const isOpen = Boolean(openCustomKits[malleName]);

          return (
            <div key={malleName} className="p-2 rounded bg-white/70 border border-neutral-300 transition-all">
              <div
                onClick={() => matchedKit && setOpenCustomKits((prev) => ({ ...prev, [malleName]: !prev[malleName] }))}
                className={`flex items-center justify-between gap-2 select-none ${matchedKit ? 'cursor-pointer' : ''}`}
              >
                <div className="flex items-center gap-1.5 font-bold text-[var(--color-cordel-encre,#181716)]">
                  <span>🧰</span>
                  <span>{malleName}</span>
                  {matchedKit && (
                    <span className="text-[10px] text-neutral-500 font-normal">
                      {t('eventRoadbookUi.itemsCountLabel', { count: (matchedKit.items || []).length })}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {matchedKit ? renderBadge(status) : (
                    <span className="text-[9px] px-2 py-0.5 rounded font-bold bg-stone-100 text-stone-800 border border-stone-300">
                      {t('eventRoadbookUi.oneOffInstructionBadge')}
                    </span>
                  )}
                  {matchedKit && <span className="text-xs text-neutral-500">{isOpen ? '▲' : '▼'}</span>}
                </div>
              </div>
              {isOpen && matchedKit && renderKitItems(matchedKit)}
            </div>
          );
        })}

        {selectedMalles.length === 0 && !maquillageRequis && !trousseSecoursBouchons && !reserveBaguettes && (
          <p className="text-[11px] italic text-neutral-500">{t('eventRoadbookUi.noKitRequired')}</p>
        )}
      </div>
    </div>
  );
}
