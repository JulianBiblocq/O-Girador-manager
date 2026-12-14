import React, { useState, useRef, useEffect, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { useViewSimulator } from '../../context/ViewSimulatorContext';
import { useTranslation } from '../LanguageContext';

/**
 * Icône SVG d'œil style Cordel (gravure sur bois / traits d'encre noire).
 */
export function CordelEyeIcon({ size = 18, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M2 12C4.5 7 8.5 4.5 12 4.5C15.5 4.5 19.5 7 22 12C19.5 17 15.5 19.5 12 19.5C8.5 19.5 4.5 17 2 12Z" />
      <circle cx="12" cy="12" r="3.6" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      <line x1="12" y1="2" x2="12" y2="4" strokeWidth="1.8" />
      <line x1="7" y1="3" x2="8" y2="5" strokeWidth="1.5" />
      <line x1="17" y1="3" x2="16" y2="5" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * Bouton et Menu Popover Cordel pour le Simulateur de Vue (Mode Impersonation / Test de vue).
 * Réservé exclusivement aux Super-Administrateurs et Mestres réels.
 * Intègre un positionnement clampé anti-débordement sur petits écrans et dans les tiroirs.
 */
export default function ViewSimulatorSelector() {
  const { t } = useTranslation();
  const {
    isSimulating, simulationTarget, realProfileData, tagsDisponibles = [],
    availableMembers = [], loadingMembers, startSimulation, stopSimulation
  } = useViewSimulator();

  const [isOpen, setIsOpen] = useState(false);
  const [selectedTagId, setSelectedTagId] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [popoverStyle, setPopoverStyle] = useState({});
  const buttonRef = useRef(null);
  const popoverRef = useRef(null);

  // Visibilité conditionnelle stricte : Super-Admin ou Mestre réel uniquement
  const isAuthorized = Boolean(
    realProfileData?.isSystemAdmin === true || realProfileData?.isMestre === true ||
    (realProfileData?.role || '').toLowerCase() === 'super-admin' ||
    (realProfileData?.role || '').toLowerCase() === 'mestre'
  );

  // Recalcul géométrique précis : ancré au-dessus / à droite du bouton de pied de barre latérale avec clamping strict
  const updatePosition = useCallback(() => {
    if (!buttonRef.current || typeof window === 'undefined') return;

    const rect = buttonRef.current.getBoundingClientRect();
    const screenWidth = window.innerWidth;
    const screenHeight = window.innerHeight;
    const targetWidth = Math.min(320, Math.max(260, screenWidth - 16));

    // Placement à droite de la barre latérale sur Desktop, ou centré/clampé sur Mobile
    const canOpenRightOfSidebar = rect.right + 8 + targetWidth <= screenWidth - 8;
    let left = canOpenRightOfSidebar ? rect.right + 8 : rect.left;
    const minLeft = 8;
    const maxLeft = Math.max(8, screenWidth - targetWidth - 8);
    left = Math.max(minLeft, Math.min(left, maxLeft));

    const spaceBelow = screenHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const nextStyle = {
      position: 'fixed',
      left: `${Math.round(left)}px`,
      width: `${Math.round(targetWidth)}px`,
    };

    if (canOpenRightOfSidebar) {
      nextStyle.bottom = `${Math.round(Math.max(8, screenHeight - rect.bottom))}px`;
      nextStyle.maxHeight = `${Math.round(Math.min(520, Math.max(220, rect.bottom - 16)))}px`;
    } else if (spaceAbove >= spaceBelow || spaceBelow < 280) {
      nextStyle.bottom = `${Math.round(Math.max(8, screenHeight - rect.top + 8))}px`;
      nextStyle.maxHeight = `${Math.round(Math.min(520, Math.max(180, rect.top - 16)))}px`;
    } else {
      nextStyle.top = `${Math.round(rect.bottom + 8)}px`;
      nextStyle.maxHeight = `${Math.round(Math.min(520, spaceBelow))}px`;
    }

    setPopoverStyle(nextStyle);
  }, []);

  // Recalcul en temps réel lors de l'ouverture, du redimensionnement et du défilement
  useLayoutEffect(() => {
    if (!isOpen) return;

    updatePosition();

    const handleUpdate = () => {
      updatePosition();
    };

    window.addEventListener('resize', handleUpdate);
    window.addEventListener('scroll', handleUpdate, true);

    return () => {
      window.removeEventListener('resize', handleUpdate);
      window.removeEventListener('scroll', handleUpdate, true);
    };
  }, [isOpen, updatePosition]);

  // Fermeture au clic à l'extérieur ou sur touche Échap
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event) {
      if (!event || !event.target || !event.target.isConnected) return;
      if (buttonRef.current && buttonRef.current.contains(event.target)) {
        return;
      }
      if (popoverRef.current && popoverRef.current.contains(event.target)) {
        return;
      }
      setIsOpen(false);
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!isAuthorized) return null;

  // 1. Activation de la simulation Adhérent standard
  const handleSimulateStandard = () => {
    startSimulation({
      type: 'standard',
      label: 'Adhérent standard',
      role: 'membre',
      tags: []
    });
    setIsOpen(false);
  };

  // 2. Activation de la simulation par Badge / Étiquette
  const handleSimulateTag = (e) => {
    e.preventDefault();
    if (!selectedTagId) return;

    const tagObj = tagsDisponibles.find(t => {
      const id = typeof t === 'string' ? t : (t.id || t.name || t.nomM || t.nomF);
      return id === selectedTagId;
    });

    const tagLabel = tagObj
      ? (typeof tagObj === 'string' ? tagObj : (tagObj.nomM || tagObj.name || tagObj.nomF || tagObj.id))
      : selectedTagId;

    const tagIdentifier = typeof tagObj === 'string' ? tagObj : (tagObj?.id || tagObj?.name || tagObj?.nomM || selectedTagId);

    startSimulation({
      type: 'tag',
      label: tagLabel,
      role: 'membre',
      tags: [tagIdentifier]
    });
    setIsOpen(false);
  };

  // 3. Activation de la simulation par Adhérent précis
  const handleSimulateUser = (e) => {
    e.preventDefault();
    if (!selectedUserId) return;

    const memberObj = availableMembers.find(m => m.id === selectedUserId);
    if (!memberObj) return;

    const memberName = memberObj.surnom
      ? `${memberObj.prenom || ''} ${memberObj.nom || ''} « ${memberObj.surnom} »`.trim()
      : `${memberObj.prenom || ''} ${memberObj.nom || ''}`.trim() || 'Membre';

    startSimulation({
      type: 'user',
      label: memberName,
      role: memberObj.role || 'membre',
      tags: Array.isArray(memberObj.tags) ? memberObj.tags : [],
      simulatedUser: memberObj
    });
    setIsOpen(false);
  };

  return (
    <div className="relative w-full">
      {/* Bouton pleine largeur de déclenchement en pied de barre latérale */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (!isOpen) updatePosition();
          setIsOpen(!isOpen);
        }}
        className={`w-full py-1.5 px-2 border-2 rounded-[6px_9px_5px_8px] transition-all cursor-pointer flex items-center justify-center gap-1.5 text-[11px] leading-tight font-black uppercase tracking-wide select-none ${
          isSimulating
            ? 'bg-amber-400 text-amber-950 border-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716]'
            : 'border-encre-noire/35 hover:border-encre-noire bg-cordel-bg-light hover:bg-white text-encre-noire shadow-[1.5px_1.5px_0px_0px_#181716]'
        } active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none`}
        title={
          isSimulating
            ? t('lot9Ui.simActiveTooltip', { label: simulationTarget?.label || '' })
            : t('lot9Ui.simDefaultTooltip')
        }
      >
        <CordelEyeIcon size={13} className="shrink-0" />
        <span className="truncate">
          {isSimulating
            ? `${t('lot9Ui.simTestPrefix')} ${simulationTarget?.label || ''}`
            : t('lot9Ui.simTriggerBtn')}
        </span>
      </button>

      {/* Popover Cordel déporté via Portal avec z-[9999] */}
      {isOpen && typeof document !== 'undefined' && document.body && createPortal(
        <>
          {/* Arrière-plan semi-transparent tactile */}
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-xs z-[9998] animate-fade-in"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />

          <div 
            ref={popoverRef}
            style={popoverStyle}
            className="fixed p-3 sm:p-4 bg-cordel-bg border-2 border-encre-noire rounded-[8px_12px_9px_11px] shadow-[4px_4px_0px_0px_#181716] z-[9999] text-encre-noire animate-scale-up select-none flex flex-col overflow-hidden overflow-x-hidden w-full max-w-full"
            role="dialog"
            aria-label={t('lot9Ui.simAria')}
          >
            {/* En-tête du Popover */}
            <div className="flex items-start justify-between pb-2 mb-2.5 border-b-2 border-dashed border-cordel-master-dark/20 shrink-0">
              <div>
                <div className="flex items-center gap-1.5 font-black text-xs uppercase tracking-wide">
                  <CordelEyeIcon size={14} />
                  <span>{t('lot9Ui.simHeading')}</span>
                </div>
                <div className="text-[10px] text-cordel-master-dark/75 font-medium">
                  {t('lot9Ui.simSubtitle')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-xs font-black text-cordel-master-dark hover:text-cordel-wood p-1 cursor-pointer"
                title={t('common.close')}
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-3 text-xs overflow-y-auto overflow-x-hidden w-full max-w-full pr-0.5 custom-scrollbar">
              {/* 1. Option Adhérent standard */}
              <div className="flex flex-col gap-1 p-2 bg-cordel-bg-light border border-encre-noire/30 rounded-[5px_7px_4px_6px] w-full max-w-full overflow-x-hidden">
                <div className="font-extrabold text-[11px] flex items-center gap-1">
                  <span>🌱</span>
                  <span>{t('lot9Ui.simStandardTitle')}</span>
                </div>
                <p className="text-[9.5px] text-cordel-master-dark/70">
                  {t('lot9Ui.simStandardDesc')}
                </p>
                <button
                  type="button"
                  onClick={handleSimulateStandard}
                  className="mt-1 w-full py-1.5 px-2 bg-white hover:bg-neutral-100 border border-encre-noire rounded font-black text-[10px] uppercase tracking-wider text-center cursor-pointer shadow-[1px_1px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px]"
                >
                  {t('lot9Ui.simStandardBtn')}
                </button>
              </div>

              {/* 2. Option Par Badge */}
              <form onSubmit={handleSimulateTag} className="flex flex-col gap-1.5 p-2 bg-cordel-bg-light border border-encre-noire/30 rounded-[5px_7px_4px_6px] w-full max-w-full overflow-x-hidden">
                <div className="font-extrabold text-[11px] flex items-center gap-1">
                  <span>🏷️</span>
                  <span>{t('lot9Ui.simByBadgeTitle')}</span>
                </div>
                <p className="text-[9.5px] text-cordel-master-dark/70">
                  {t('lot9Ui.simByBadgeDesc')}
                </p>
                <div className="flex flex-col gap-2.5 w-full max-w-full min-w-0 mt-0.5">
                  <select
                    value={selectedTagId}
                    onChange={(e) => setSelectedTagId(e.target.value)}
                    className="w-full min-w-0 text-[10px] font-bold p-1.5 bg-white border border-encre-noire rounded cursor-pointer truncate"
                    required
                  >
                    <option value="">{t('lot9Ui.simChooseBadgePlaceholder')}</option>
                    {tagsDisponibles.map((tag) => {
                      const tagId = typeof tag === 'string' ? tag : (tag.id || tag.name || tag.nomM || tag.nomF);
                      const baseM = typeof tag === 'string' ? tag : (tag.nomM || tag.name || tag.id);
                      const tagLabel = typeof tag === 'string'
                        ? tag
                        : (tag.nomF && tag.nomF !== baseM ? `${baseM} / ${tag.nomF}` : baseM);
                      return (
                        <option key={tagId} value={tagId}>
                          {tagLabel}
                        </option>
                      );
                    })}
                  </select>
                  <button
                    type="submit"
                    disabled={!selectedTagId}
                    className="w-full sm:w-auto self-end shrink-0 py-1.5 px-3 bg-cordel-bg hover:bg-white border border-encre-noire rounded font-black text-[10px] uppercase tracking-wider cursor-pointer disabled:opacity-40 shadow-[1px_1px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px]"
                  >
                    {t('lot9Ui.simApplyBtn')}
                  </button>
                </div>
              </form>

              {/* 3. Option Par Adhérent précis */}
              <form onSubmit={handleSimulateUser} className="flex flex-col gap-1.5 p-2 bg-cordel-bg-light border border-encre-noire/30 rounded-[5px_7px_4px_6px] w-full max-w-full overflow-x-hidden">
                <div className="font-extrabold text-[11px] flex items-center gap-1">
                  <span>👤</span>
                  <span>{t('lot9Ui.simByMemberTitle')}</span>
                </div>
                <p className="text-[9.5px] text-cordel-master-dark/70">
                  {t('lot9Ui.simByMemberDesc')}
                </p>
                <div className="flex flex-col gap-2.5 w-full max-w-full min-w-0 mt-0.5">
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    disabled={loadingMembers}
                    className="w-full min-w-0 text-[10px] font-bold p-1.5 bg-white border border-encre-noire rounded cursor-pointer truncate"
                    required
                  >
                    <option value="">
                      {loadingMembers ? t('lot9Ui.simLoadingMembers') : t('lot9Ui.simChooseMemberPlaceholder')}
                    </option>
                    {availableMembers.map((m) => {
                      const fullName = `${m.prenom || ''} ${m.nom || ''}`.trim() || t('lot9Ui.simUnnamedMember');
                      const detail = m.surnom ? `« ${m.surnom} »` : (m.instrumentPrincipal || m.role || '');
                      return (
                        <option key={m.id} value={m.id}>
                          {fullName} {detail ? `(${detail})` : ''}
                        </option>
                      );
                    })}
                  </select>
                  <button
                    type="submit"
                    disabled={!selectedUserId || loadingMembers}
                    className="w-full sm:w-auto self-end shrink-0 py-1.5 px-3 bg-cordel-bg hover:bg-white border border-encre-noire rounded font-black text-[10px] uppercase tracking-wider cursor-pointer disabled:opacity-40 shadow-[1px_1px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px]"
                  >
                    {t('lot9Ui.simAdoptBtn')}
                  </button>
                </div>
              </form>

              {/* 4. Bouton Quitter (si simulation active) */}
              {isSimulating && (
                <div className="pt-2 border-t border-dashed border-cordel-master-dark/20">
                  <button
                    type="button"
                    onClick={() => {
                      stopSimulation();
                      setIsOpen(false);
                    }}
                    className="w-full py-1.5 px-3 bg-cordel-wood text-cordel-bg-light hover:brightness-110 border-2 border-encre-noire rounded-[5px_7px_4px_6px] font-black text-[10px] uppercase tracking-wider shadow-[1.5px_1.5px_0px_0px_#181716] cursor-pointer active:translate-x-[0.5px] active:translate-y-[0.5px]"
                  >
                    {t('lot9Ui.simQuitFullBtn')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}
