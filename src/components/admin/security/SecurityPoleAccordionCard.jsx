import React from 'react';
import {
  countAssignedTabsInPole,
  resolveSecurityTabText
} from './securityPermissionPolesConfig';

/**
 * Carte accordéon d'un pôle RBAC dans la matrice de sécurité (`TabSecurity.jsx`).
 * Affiche l'accès global au pôle entier ainsi que les autorisations par onglet/action.
 */
export default function SecurityPoleAccordionCard({
  pole,
  isOpen,
  permissionsMatrice,
  saving,
  tFunc,
  onToggleAccordion,
  onToggleAllTabBadges,
  renderTagCheckboxes
}) {
  const { poleAssignedCount, tabRestrictedCount } = countAssignedTabsInPole(pole, permissionsMatrice);
  const poleLabel = pole.labelKey ? (tFunc(pole.labelKey) || pole.label) : pole.label;
  const poleDesc = pole.descKey ? (tFunc(pole.descKey) || pole.desc) : pole.desc;

  return (
    <div
      className="border-2 border-encre-noire rounded-[6px_10px_6px_8px] overflow-hidden bg-cordel-bg-light shadow-[2px_2px_0px_0px_#181716] transition-all"
    >
      {/* En-tête de l'accordéon */}
      <button
        type="button"
        onClick={() => onToggleAccordion(pole.id)}
        className="w-full px-3 py-2.5 bg-cordel-master-light/20 hover:bg-cordel-master-light/35 flex items-center justify-between cursor-pointer border-b border-encre-noire/15 select-none text-left"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-black text-encre-noire">{poleLabel}</span>

          {poleAssignedCount > 0 && (
            <span className="text-[8.5px] font-extrabold px-2 py-0.5 rounded-full bg-[var(--color-cordel-vert,#2d6a4f)]/15 text-[var(--color-cordel-vert,#2d6a4f)] border border-[var(--color-cordel-vert,#2d6a4f)]/30 flex items-center gap-1">
              <span>🏛️</span>
              <span>{(tFunc('tabSecurity.entirePoleBadges') || '{count} badge(s) pôle entier').replace('{count}', poleAssignedCount)}</span>
            </span>
          )}

          <span className="text-[8.5px] font-bold px-2 py-0.5 rounded-full bg-cordel-wood/15 text-cordel-wood border border-cordel-wood/30">
            {(tFunc('tabSecurity.configuredTabs') || '{count} / {total} onglet(s) configuré(s)')
              .replace('{count}', tabRestrictedCount)
              .replace('{total}', pole.tabs.length)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-cordel-wood">
            {isOpen ? '▲' : '▼'}
          </span>
        </div>
      </button>

      {/* Corps de l'accordéon */}
      {isOpen && (
        <div className="p-3 bg-white/50 dark:bg-black/10 flex flex-col gap-3.5">
          <p className="text-[9.5px] italic text-cordel-master-dark/60 font-medium">
            {poleDesc}
          </p>

          {/* BLOC 1 : Accès Global au Pôle Entier */}
          <div className="p-3 border-2 border-stone-800/80 bg-amber-50/70 dark:bg-stone-900/60 rounded-[6px] flex flex-col gap-2.5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm">🏛️</span>
                  <span className="text-xs font-black uppercase tracking-wider text-stone-900 dark:text-stone-100">
                    {(tFunc('tabSecurity.globalPoleAccess') || 'Accès Global au Pôle Entier ({pole})').replace('{pole}', poleLabel)}
                  </span>
                </div>
                <p className="text-[9px] text-stone-600 dark:text-stone-400 font-medium mt-0.5">
                  {tFunc('settings.security.tabSecurity.cochezUneEtiquetteIciPour') || tFunc('tabSecurity.globalPoleDesc') || "Cochez une étiquette ici pour lui accorder l'accès d'office à l'ensemble du pôle et à tous ses onglets en une seule fois."}
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-[8px] font-extrabold shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleAllTabBadges(pole.id, true)}
                  disabled={saving}
                  className="px-2 py-1 rounded bg-[var(--color-cordel-vert,#2d6a4f)] text-white hover:brightness-110 active:scale-95 transition-all cursor-pointer shadow-2xs flex items-center gap-1"
                  title={tFunc('settings.security.tabSecurity.accorderLAccesATout') || "Accorder l'accès à tout le pôle pour toutes les étiquettes"}
                >
                  <span>✓</span>
                  <span>{tFunc('settings.security.tabSecurity.toutLePole') || tFunc('tabSecurity.entirePoleBtn') || "Tout le Pôle"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleAllTabBadges(pole.id, false)}
                  disabled={saving}
                  className="px-2 py-1 rounded bg-stone-200 text-stone-700 border border-stone-300 hover:bg-stone-300 active:scale-95 transition-all cursor-pointer"
                  title={tFunc('settings.security.tabSecurity.retirerLesAccesGlobauxAccordes') || "Retirer les accès globaux accordés à ce pôle"}
                >
                  {tFunc('settings.security.tabSecurity.aucun') || tFunc('tabSecurity.noneBtn') || "Aucun"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-dashed border-stone-400/30">
              {renderTagCheckboxes(pole.id)}
            </div>
          </div>

          {/* SÉPARATEUR : Onglets & actions spécifiques */}
          <div className="flex items-center gap-2 pt-1 border-t border-dashed border-cordel-master-dark/15">
            <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood">
              📑 {tFunc('settings.security.tabSecurity.restrictionsParOngletSpecifique') || tFunc('tabSecurity.tabRestrictionsTitle') || "Restrictions par Onglet Spécifique"}
            </span>
            <span className="text-[8.5px] text-stone-500 italic hidden sm:inline">
              {tFunc('settings.security.tabSecurity.pourAttribuerUnAccesPartiel') || tFunc('tabSecurity.tabRestrictionsDesc') || "(Pour attribuer un accès partiel aux membres n'ayant pas l'accès global au pôle)"}
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {pole.tabs.map((tab) => (
              <div
                key={tab.id}
                className="p-2.5 border border-dashed border-cordel-master-dark/20 rounded bg-cordel-bg/40 flex flex-col gap-2"
              >
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-[10.5px] font-extrabold text-encre-noire">
                      {tab.isActionPermission ? '📸 ' : '📑 '}
                      {resolveSecurityTabText(tFunc, tab.labelKey, tab.label)}
                    </span>
                    {(tab.descKey || tab.desc) && (
                      <span className="text-[8.5px] text-cordel-master-dark/65 block font-medium">
                        {resolveSecurityTabText(tFunc, tab.descKey, tab.desc)}
                      </span>
                    )}
                  </div>

                  <div className="flex gap-1.5 text-[8px] font-extrabold">
                    <button
                      type="button"
                      onClick={() => onToggleAllTabBadges(tab.id, true)}
                      className="px-1.5 py-0.5 rounded bg-cordel-wood/10 text-cordel-wood border border-cordel-wood/20 hover:bg-cordel-wood/20 cursor-pointer"
                      title={tFunc('settings.security.tabSecurity.cocherTousLesBadgesPour') || "Cocher tous les badges pour cet onglet"}
                    >
                      {tFunc('settings.security.tabSecurity.tous') || tFunc('tabSecurity.allBtn') || "Tous"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleAllTabBadges(tab.id, false)}
                      className="px-1.5 py-0.5 rounded bg-neutral-200 text-neutral-700 border border-neutral-300 hover:bg-neutral-300 cursor-pointer"
                      title={tFunc('settings.security.tabSecurity.decocherTousLesBadgesPour') || "Décocher tous les badges pour cet onglet"}
                    >
                      {tFunc('settings.security.tabSecurity.aucun') || tFunc('tabSecurity.noneBtn') || "Aucun"}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1 border-t border-dashed border-cordel-master-dark/10">
                  {renderTagCheckboxes(tab.id, pole.id)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
