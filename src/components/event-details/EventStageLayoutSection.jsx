import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { useTranslation } from '../LanguageContext';
import { useTerminologyContext } from '../TerminologyContext';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import XiloAvatar from '../XiloAvatar';
import { useInstrumentColor } from '../../hooks/useInstrumentColor';
import useConfirm from '../../hooks/useConfirm';
import useSaveEventStageLayout from '../../hooks/useSaveEventStageLayout';
import { resolveParticipantInstrument } from '../../utils/tagUtils';
import { resolvePupitreSpecialtiesMap } from '../../utils/pupitreSpecialtiesUtils';
import { resolveAssociationSections } from '../../utils/associationSectionsHelper';
import UserStagePositionBanner from './stage-layout/UserStagePositionBanner';
import StageVisualGrid from './stage-layout/StageVisualGrid';
import StageLayoutFullscreenModal from './stage-layout/StageLayoutFullscreenModal';
import StageVoiceSelectorPanel from './stage-layout/StageVoiceSelectorPanel';
import { isStageDancer, toggleStaggeredRow } from './stage-layout/stageLayoutUtils';
import {
  resolveParticipantStagePupitre,
  resolveStageVoicePolicy
} from './stage-layout/stageVoicePolicyUtils';
import { isMemberArchived } from '../../utils/memberUtils';
import { isPastEvent } from '../../utils/dateUtils';

const DEFAULT_LAYOUT = {
  rows: 5,
  cols: 5,
  danceRows: 1,
  danceCols: 5,
  staggeredRows: [],
  placements: {}
};

export default function EventStageLayoutSection({
  event,
  user,
  profileData,
  allUsers = [],
  canManageStageLayout = false,
  t: externalT,
  readOnly = false,
  onGoToStageLayoutEditor,
  associationSettings = null
}) {
  const { t: ctxT } = useTranslation();
  const tr = typeof externalT === 'function' ? externalT : ctxT;
  const { leaderLabel, eventLabel } = useTerminologyContext();
  const { confirm } = useConfirm();
  const effectiveGroupId = event?.groupId || profileData?.groupId || '';
  const { getColorForInstrument } = useInstrumentColor(effectiveGroupId);
  const currentUserId = user?.uid || profileData?.uid || profileData?.id;

  const [loadedAssoc, setLoadedAssoc] = useState(null);
  const [stageToast, setStageToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showStageToast = useCallback((message, tone = 'info') => {
    if (!message) return;
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setStageToast({ message, tone });
    toastTimerRef.current = setTimeout(() => {
      setStageToast(null);
      toastTimerRef.current = null;
    }, 3800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Chargement des réglages d'association (garde auth/démo contre permission-denied à la déconnexion)
  const canReadAssoc = Boolean(currentUserId || auth?.currentUser?.uid) || isDemoMode();
  useEffect(() => {
    if (associationSettings || !effectiveGroupId || !canReadAssoc) return undefined;
    const assocRef = doc(db, 'associations', effectiveGroupId);
    const unsubscribe = onSnapshot(
      assocRef,
      (snap) => { if (snap.exists()) setLoadedAssoc(snap.data() || {}); },
      (err) => console.warn('EventStageLayoutSection - Erreur lecture association :', err)
    );
    return () => unsubscribe();
  }, [associationSettings, effectiveGroupId, canReadAssoc]);

  const effectiveAssoc = associationSettings || loadedAssoc;
  const specialtiesMap = useMemo(
    () => resolvePupitreSpecialtiesMap(effectiveAssoc || {}),
    [effectiveAssoc]
  );
  const associationPupitres = useMemo(
    () => resolveAssociationSections(effectiveAssoc || {}).sections,
    [effectiveAssoc]
  );
  const linkedInstruments = effectiveAssoc?.linkedInstruments;

  const hasLayout = Boolean(
    event.stageLayout?.placements && Object.keys(event.stageLayout.placements).length > 0
  );
  const canEditLayout = Boolean(canManageStageLayout);
  const isEditingMode = canEditLayout && !readOnly;

  const [isOpen, setIsOpen] = useState(canEditLayout || hasLayout);
  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);
  const [layout, setLayout] = useState(DEFAULT_LAYOUT);
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [pendingVoice, setPendingVoice] = useState(null);
  const [draggedMemberId, setDraggedMemberId] = useState(null);
  const [dragOverCellKey, setDragOverCellKey] = useState(null);
  const [isPublished, setIsPublished] = useState(event.isStageLayoutPublished === true);

  const { saving, saveStageLayout } = useSaveEventStageLayout({
    eventId: event?.id,
    groupId: effectiveGroupId,
    onToast: showStageToast
  });

  // Raccourci clavier Échap pour désélectionner immédiatement le participant en cours
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && selectedMemberId) {
        setSelectedMemberId(null);
        setPendingVoice(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedMemberId]);

  // Synchronisation avec les changements Firestore de l'événement
  useEffect(() => {
    if (event.stageLayout) {
      setLayout({
        rows: event.stageLayout.rows || 5,
        cols: event.stageLayout.cols || 5,
        danceRows: event.stageLayout.danceRows || 1,
        danceCols: event.stageLayout.danceCols || 5,
        staggeredRows: event.stageLayout.staggeredRows || [],
        placements: event.stageLayout.placements || {}
      });
    } else {
      setLayout(DEFAULT_LAYOUT);
    }
    setIsPublished(event.isStageLayoutPublished === true);
  }, [event.id, event.stageLayout, event.isStageLayoutPublished]);

  const isFuture = !isPastEvent(event);
  const presentMembers = useMemo(() => {
    const memberFallback = tr('mestre.stageLayout.memberFallback');
    const pendingLabel = tr('mestre.stageLayout.pendingInstrument');
    const otherFallback = tr('mestre.stageLayout.otherInstrumentFallback');
    const guestTag = tr('mestre.stageLayout.guestTag');

    const registered = (event.inscriptions || [])
      .filter((ins) => {
        if (ins.status !== 'present') return false;
        if (isFuture && Array.isArray(allUsers)) {
          const userInfo = allUsers.find((u) => u.id === ins.userId || u.uid === ins.userId);
          if (userInfo && isMemberArchived(userInfo)) return false;
        }
        return true;
      })
      .map((ins) => {
        const userInfo = (allUsers || []).find((u) => u.id === ins.userId || u.uid === ins.userId) || {};
        const rawInst = resolveParticipantInstrument(ins, userInfo);
        const instrument =
          rawInst === 'En attente'
            ? pendingLabel
            : resolveParticipantStagePupitre(rawInst, {
                pupitresList: associationPupitres,
                linkedInstruments: linkedInstruments || []
              });
        return {
          id: ins.userId,
          name: ins.userName || `${userInfo.prenom || ''} ${userInfo.nom || ''}`.trim() || memberFallback,
          photoURL: userInfo.photoURL || '',
          instrument,
          isGuest: false
        };
      });

    const guests = (event.invitesExternes || []).map((guest) => {
      const rawInst = guest.instrument || guest.fonction || otherFallback;
      const instrument = resolveParticipantStagePupitre(rawInst, {
        pupitresList: associationPupitres,
        linkedInstruments: linkedInstruments || []
      });
      return {
        id: guest.id,
        name: `${guest.nom} ${guestTag}`,
        photoURL: '',
        instrument,
        isGuest: true,
        isInvite: true
      };
    });

    return [...registered, ...guests];
  }, [event.inscriptions, event.invitesExternes, isFuture, allUsers, associationPupitres, linkedInstruments, tr]);

  const presentUserIds = new Set(presentMembers.map((m) => m.id));
  const activePlacements = {};
  Object.entries(layout.placements).forEach(([uid, pos]) => {
    if (presentUserIds.has(uid)) {
      activePlacements[uid] = pos;
    }
  });

  const unplacedMembers = presentMembers.filter((m) => !activePlacements[m.id]);
  const groupedUnplaced = {};
  unplacedMembers.forEach((member) => {
    if (!groupedUnplaced[member.instrument]) {
      groupedUnplaced[member.instrument] = [];
    }
    groupedUnplaced[member.instrument].push(member);
  });

  const findMemberDoc = (memberId) =>
    (allUsers || []).find((u) => u.id === memberId || u.uid === memberId) || null;

  const getPolicyForParticipant = (memberId, existingVoice = null) => {
    const participant = presentMembers.find((m) => m.id === memberId);
    if (!participant) return { enabled: false, defaultVoice: null };
    return resolveStageVoicePolicy({
      participant,
      memberDoc: findMemberDoc(memberId),
      specialtiesMap,
      existingVoice
    });
  };

  const buildPlacementEntry = (memberId, row, col, preferredVoice) => {
    const policy = getPolicyForParticipant(memberId, preferredVoice);
    if (!policy.enabled) {
      return { row, col };
    }
    const chosenVoice = preferredVoice !== undefined ? preferredVoice : policy.defaultVoice;
    if (chosenVoice === null || chosenVoice === '') {
      return { row, col, voice: null };
    }
    return { row, col, voice: chosenVoice };
  };

  const handleSelectMember = (memberId) => {
    if (!isEditingMode) return;
    if (selectedMemberId === memberId) {
      setSelectedMemberId(null);
      setPendingVoice(null);
      return;
    }
    setSelectedMemberId(memberId);
    const existing = activePlacements[memberId];
    if (existing) {
      setPendingVoice(existing.voice ?? null);
    } else {
      const policy = getPolicyForParticipant(memberId, null);
      setPendingVoice(policy.enabled ? policy.defaultVoice : null);
    }
  };

  // Changement direct de sous-rôle (y compris pour un participant déjà placé sur la grille)
  const handleVoiceChange = (nextVoice) => {
    setPendingVoice(nextVoice);
    if (selectedMemberId && activePlacements[selectedMemberId]) {
      setLayout((prev) => {
        const current = prev.placements[selectedMemberId];
        if (!current) return prev;
        return {
          ...prev,
          placements: {
            ...prev.placements,
            [selectedMemberId]: {
              row: current.row,
              col: current.col,
              voice: nextVoice || null
            }
          }
        };
      });
    }
  };

  const handleCellClick = (row, col) => {
    if (!isEditingMode) return;

    const placedMemberId = Object.keys(activePlacements).find(
      (uid) => activePlacements[uid]?.row === row && activePlacements[uid]?.col === col
    );

    if (placedMemberId) {
      if (selectedMemberId === placedMemberId) {
        setSelectedMemberId(null);
        setPendingVoice(null);
        return;
      }
      // Sélection directe sans inventer de voix sur un placement historique dépourvu de `voice`
      setSelectedMemberId(placedMemberId);
      setPendingVoice(activePlacements[placedMemberId]?.voice ?? null);
      return;
    }

    if (selectedMemberId) {
      const selectedMember = presentMembers.find((m) => m.id === selectedMemberId);
      if (row < 0 && !isStageDancer(selectedMember)) {
        showStageToast(tr('mestre.stageLayout.alertDancersOnlyFrontStage'), 'warning');
        return;
      }

      const existingPos = activePlacements[selectedMemberId];
      const nextVoice = existingPos ? existingPos.voice : pendingVoice;
      const newPlacements = {
        ...activePlacements,
        [selectedMemberId]: buildPlacementEntry(selectedMemberId, row, col, nextVoice)
      };

      setLayout((prev) => ({ ...prev, placements: newPlacements }));
      setSelectedMemberId(null);
      setPendingVoice(null);
    }
  };

  const handleDragStart = (e, memberId) => {
    if (!isEditingMode) return;
    e.dataTransfer.setData('text/plain', memberId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedMemberId(memberId);
    setSelectedMemberId(memberId);
    const existing = activePlacements[memberId];
    if (existing) {
      setPendingVoice(existing.voice ?? null);
    } else {
      const policy = getPolicyForParticipant(memberId, null);
      setPendingVoice(policy.enabled ? policy.defaultVoice : null);
    }
  };

  const handleDragEnd = () => {
    setDraggedMemberId(null);
    setDragOverCellKey(null);
  };

  const handleDragOver = (e, cellKey) => {
    if (!isEditingMode) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCellKey !== cellKey) setDragOverCellKey(cellKey);
  };

  const handleDragLeave = (_e, cellKey) => {
    if (dragOverCellKey === cellKey) setDragOverCellKey(null);
  };

  const handleDrop = (e, targetRow, targetCol) => {
    if (!isEditingMode) return;
    e.preventDefault();
    setDragOverCellKey(null);

    const memberId = e.dataTransfer.getData('text/plain') || draggedMemberId || selectedMemberId;
    if (!memberId) return;

    const member = presentMembers.find((m) => m.id === memberId);
    if (targetRow < 0 && !isStageDancer(member)) {
      showStageToast(tr('mestre.stageLayout.alertDancersOnlyFrontStage'), 'warning');
      setDraggedMemberId(null);
      return;
    }

    const newPlacements = { ...activePlacements };
    const currentPos = activePlacements[memberId];
    const occupantId = Object.keys(activePlacements).find(
      (uid) => activePlacements[uid]?.row === targetRow && activePlacements[uid]?.col === targetCol
    );

    const nextVoice = currentPos ? currentPos.voice : pendingVoice;
    const movedEntry = buildPlacementEntry(memberId, targetRow, targetCol, nextVoice);

    if (occupantId && occupantId !== memberId) {
      if (currentPos) {
        newPlacements[occupantId] = {
          ...newPlacements[occupantId],
          row: currentPos.row,
          col: currentPos.col
        };
      } else {
        delete newPlacements[occupantId];
      }
    }
    newPlacements[memberId] = movedEntry;

    setLayout((prev) => ({ ...prev, placements: newPlacements }));
    setDraggedMemberId(null);
    setSelectedMemberId(null);
    setPendingVoice(null);
  };

  const handleUnplaceMember = (e, userId) => {
    e.stopPropagation();
    if (!isEditingMode) return;

    const newPlacements = { ...activePlacements };
    delete newPlacements[userId];
    setLayout((prev) => ({ ...prev, placements: newPlacements }));
    if (selectedMemberId === userId) {
      setSelectedMemberId(null);
      setPendingVoice(null);
    }
  };

  const handleDimensionChange = (field, min, max, fallback, keepPredicate) => (e) => {
    const val = Math.max(min, Math.min(max, parseInt(e.target.value, 10) || fallback));
    const filteredPlacements = {};
    Object.entries(activePlacements).forEach(([uid, pos]) => {
      if (keepPredicate(pos, val)) filteredPlacements[uid] = pos;
    });
    setLayout((prev) => ({ ...prev, [field]: val, placements: filteredPlacements }));
  };

  const handleRowsChange = handleDimensionChange('rows', 2, 10, 5, (pos, val) => pos.row === 0 || pos.row <= val);
  const handleColsChange = handleDimensionChange('cols', 2, 10, 5, (pos, val) => pos.col === 0 || pos.col <= val);
  const handleDanceRowsChange = handleDimensionChange('danceRows', 1, 5, 1, (pos, val) => pos.row >= 0 || pos.row >= -val);
  const handleDanceColsChange = handleDimensionChange('danceCols', 1, 10, 5, (pos, val) => pos.row >= 0 || pos.col <= val);

  const handleResetLayout = async () => {
    const isOk = await confirm({
      title: tr('mestre.stageLayout.resetConfirmTitle'),
      message: tr('eventDetails.confirmReset'),
      confirmText: tr('mestre.stageLayout.resetConfirmBtn'),
      cancelText: tr('common.cancel'),
      variant: 'danger'
    });
    if (isOk) {
      setLayout(DEFAULT_LAYOUT);
      setSelectedMemberId(null);
      setPendingVoice(null);
    }
  };

  const handleToggleStaggerRow = (rowIndex) => {
    setLayout((prev) => ({
      ...prev,
      staggeredRows: toggleStaggeredRow(rowIndex, prev.staggeredRows || [])
    }));
  };

  const handleSaveLayout = async () => {
    if (!event?.id) return;
    await saveStageLayout({
      isStageLayoutPublished: isPublished,
      stageLayout: {
        rows: layout.rows,
        cols: layout.cols,
        danceRows: layout.danceRows || 1,
        danceCols: layout.danceCols || 5,
        staggeredRows: layout.staggeredRows || [],
        placements: activePlacements
      },
      successMessage: tr('eventDetails.saveLayoutSuccess'),
      errorMessage: tr('eventDetails.saveLayoutError')
    });
  };

  // Tant que le plan n'est pas publié, seuls les titulaires `canManageStageLayout` le voient
  if (event.isStageLayoutPublished !== true && !canEditLayout) {
    return null;
  }

  if (readOnly && !hasLayout) {
    if (!canEditLayout) return null;
    return (
      <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
        <div className="text-center py-4 flex flex-col items-center gap-3">
          <span className="text-xs font-bold opacity-60">
            {tr('mestre.stageLayout.noLayoutConfiguredNotice')}
          </span>
          {onGoToStageLayoutEditor && (
            <button
              type="button"
              onClick={() => onGoToStageLayoutEditor(event.id)}
              className="text-[10px] font-black uppercase bg-cordel-ocre text-encre-noire border border-encre-noire px-4 py-2 rounded shadow-[2px_2px_0px_0px_#181716] cursor-pointer hover:brightness-95"
            >
              {tr('mestre.stageLayout.createLayoutInLeaderSpace', { leader: leaderLabel })}
            </button>
          )}
        </div>
      </CordelCard>
    );
  }

  if (!canEditLayout && !hasLayout) {
    return null;
  }

  const selectedParticipant = selectedMemberId
    ? presentMembers.find((m) => m.id === selectedMemberId) || null
    : null;
  const selectedMemberDoc = selectedMemberId ? findMemberDoc(selectedMemberId) : null;
  const activeVoiceForPanel = selectedMemberId
    ? (activePlacements[selectedMemberId] ? (activePlacements[selectedMemberId].voice ?? null) : pendingVoice)
    : null;

  return (
    <CordelCard
      variant="default"
      useExtremeBorder={true}
      className={`py-4 px-5 select-none ${canEditLayout && !isPublished ? 'bg-amber-50/40 border-dashed border-2 border-amber-600/50' : ''}`}
    >
      {/* Notification toast non bloquante */}
      {stageToast && (
        <div
          role="status"
          aria-live="polite"
          className={`mb-3 px-3 py-2 rounded border text-xs font-bold flex items-center justify-between gap-2 shadow-sm ${
            stageToast.tone === 'success'
              ? 'bg-emerald-50 border-[var(--color-cordel-vert,#2d6a4f)] text-[var(--color-cordel-vert,#2d6a4f)]'
              : stageToast.tone === 'error'
                ? 'bg-red-50 border-[var(--color-cordel-rouge,#8b2a1a)] text-[var(--color-cordel-rouge,#8b2a1a)]'
                : 'bg-amber-50 border-[var(--color-cordel-ocre,#c05621)] text-[var(--color-cordel-ocre,#c05621)]'
          }`}
        >
          <span>{stageToast.message}</span>
          <button
            type="button"
            onClick={() => setStageToast(null)}
            className="font-black text-xs px-1 cursor-pointer opacity-75 hover:opacity-100"
            aria-label={tr('common.close')}
          >
            ✕
          </button>
        </div>
      )}

      {canEditLayout && !isPublished && (
        <div className="mb-3 px-3 py-1.5 bg-amber-100 border border-amber-500 text-amber-900 rounded font-black text-[10px] uppercase tracking-wider flex items-center gap-2 w-fit shadow-[1.5px_1.5px_0px_0px_#181716]">
          <span>{tr('mestre.stageLayout.draftHiddenBadge')}</span>
        </div>
      )}
      {canEditLayout && isPublished && (
        <div className="mb-3 px-3 py-1.5 bg-emerald-100 border border-emerald-500 text-emerald-900 rounded font-black text-[10px] uppercase tracking-wider flex items-center gap-2 w-fit shadow-[1.5px_1.5px_0px_0px_#181716]">
          <span>🌐 {tr('agenda.stagePublishedBadge')}</span>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex justify-between items-center text-left font-bold text-xs uppercase tracking-wider text-cordel-wood border-b border-dashed border-cordel-master-dark/15 pb-1 mb-3 cursor-pointer"
      >
        <span className="flex items-center gap-2">
          🎭 {tr('mestre.stageLayout.titleDynamic', { eventLabel })}
        </span>
        <span className="text-[10px] opacity-75">
          {isOpen ? `▲ ${tr('agenda.btnHideStagePlan')}` : `▼ ${tr('agenda.toggleExpand')}`}
        </span>
      </button>

      {isOpen && (
        <div className="flex flex-col gap-5 text-left">
          <UserStagePositionBanner
            currentUserId={currentUserId}
            activePlacements={activePlacements}
            presentMembers={presentMembers}
            specialtiesMap={specialtiesMap}
            groupId={effectiveGroupId}
          />

          {readOnly && canEditLayout && onGoToStageLayoutEditor && (
            <div className="flex justify-end -mb-2">
              <button
                type="button"
                onClick={() => onGoToStageLayoutEditor(event.id)}
                className="text-[10px] font-black uppercase bg-cordel-ocre text-encre-noire border border-encre-noire px-3 py-1.5 rounded shadow-[1.5px_1.5px_0px_0px_#181716] cursor-pointer hover:brightness-95 flex items-center gap-1.5"
              >
                {tr('mestre.stageLayout.placeOrEditInLeaderSpace', { leader: leaderLabel })}
              </button>
            </div>
          )}

          {isEditingMode && (
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white/40 dark:bg-black/20 p-3.5 rounded border border-dashed border-encre-noire/15 text-xs w-full">
              <div className="flex flex-col gap-2.5 w-full md:w-auto">
                <span className="font-extrabold text-cordel-wood uppercase tracking-wider text-[10px] mb-1 block">
                  ⚙️ {tr('eventDetails.stageLayoutConfig')}
                </span>
                <div className="flex flex-col gap-2">
                  <div className="flex gap-4 items-center">
                    <span className="font-extrabold text-[10px] uppercase text-cordel-wood w-24">
                      {tr('mestre.stageLayout.percussionsColon')}
                    </span>
                    <label className="flex items-center gap-2 font-bold text-[11px]">
                      {tr('mestre.stageLayout.rowsColon')}
                      <input
                        type="number"
                        min="2"
                        max="10"
                        value={layout.rows}
                        onChange={handleRowsChange}
                        className="theme-input py-0.5 px-1.5 w-12 text-center"
                      />
                    </label>
                    <label className="flex items-center gap-2 font-bold text-[11px]">
                      {tr('mestre.stageLayout.colsColon')}
                      <input
                        type="number"
                        min="2"
                        max="10"
                        value={layout.cols}
                        onChange={handleColsChange}
                        className="theme-input py-0.5 px-1.5 w-12 text-center"
                      />
                    </label>
                  </div>
                  <div className="flex gap-4 items-center">
                    <span className="font-extrabold text-[10px] uppercase text-cordel-wood w-24">
                      {tr('mestre.stageLayout.danceColon')}
                    </span>
                    <label className="flex items-center gap-2 font-bold text-[11px]">
                      {tr('mestre.stageLayout.rowsColon')}
                      <input
                        type="number"
                        min="1"
                        max="5"
                        value={layout.danceRows || 1}
                        onChange={handleDanceRowsChange}
                        className="theme-input py-0.5 px-1.5 w-12 text-center"
                      />
                    </label>
                    <label className="flex items-center gap-2 font-bold text-[11px]">
                      {tr('mestre.stageLayout.colsColon')}
                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={layout.danceCols || 5}
                        onChange={handleDanceColsChange}
                        className="theme-input py-0.5 px-1.5 w-12 text-center"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 w-full md:w-auto">
                <span className="text-[10px] leading-relaxed italic opacity-85">
                  {tr('eventDetails.stageLayoutHelp')}
                </span>
                {selectedParticipant && (
                  <StageVoiceSelectorPanel
                    selectedParticipant={selectedParticipant}
                    isAlreadyPlaced={Boolean(activePlacements[selectedParticipant.id])}
                    memberDoc={selectedMemberDoc}
                    specialtiesMap={specialtiesMap}
                    currentVoice={activeVoiceForPanel}
                    onSelectVoice={handleVoiceChange}
                    onDeselect={() => {
                      setSelectedMemberId(null);
                      setPendingVoice(null);
                    }}
                  />
                )}
              </div>
            </div>
          )}

          {/* Vue principale : Grille et liste des non-placés */}
          <div className="flex flex-col lg:flex-row gap-5 items-start w-full">
            <div className="flex-1 w-full min-w-0">
              <StageVisualGrid
                layout={layout}
                activePlacements={activePlacements}
                presentMembers={presentMembers}
                currentUserId={currentUserId}
                specialtiesMap={specialtiesMap}
                associationPupitres={associationPupitres}
                groupId={effectiveGroupId}
                getColorForInstrument={getColorForInstrument}
                isEditingMode={isEditingMode}
                readOnly={readOnly}
                selectedMemberId={selectedMemberId}
                dragOverCellKey={dragOverCellKey}
                onCellClick={handleCellClick}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onUnplaceMember={handleUnplaceMember}
                onToggleStaggerRow={handleToggleStaggerRow}
                t={tr}
                onOpenFullscreen={() => setIsFullscreenOpen(true)}
                isFullscreen={false}
              />
            </div>

            {isEditingMode && (
              <div data-tour="mestre-stage-roster" className="w-full lg:w-80 lg:max-w-[320px] flex flex-col gap-3.5 bg-white/40 dark:bg-black/20 p-3.5 rounded border border-dashed border-encre-noire/15 text-xs self-stretch shrink-0">
                <span className="font-extrabold text-cordel-wood uppercase tracking-wider text-[10px] border-b border-dashed border-encre-noire/10 pb-1 flex justify-between">
                  <span>👥 {tr('eventDetails.stageLayoutUnplaced')}</span>
                  <span className="opacity-70 font-semibold">({unplacedMembers.length})</span>
                </span>

                <div className="flex flex-col gap-2.5 max-h-[360px] overflow-y-auto pr-1">
                  {Object.keys(groupedUnplaced).length === 0 ? (
                    <span className="italic opacity-60 text-[11px] text-center my-4">
                      {tr('mestre.stageLayout.allPresentMembersPlaced')}
                    </span>
                  ) : (
                    Object.keys(groupedUnplaced).map((inst) => (
                      <div key={inst} className="flex flex-col gap-1">
                        <strong className="text-[10px] text-cordel-wood opacity-85 mb-0.5">{inst}</strong>
                        <div className="flex flex-col gap-1.5 pl-1.5">
                          {groupedUnplaced[inst].map((member) => {
                            const isCurrentlySelected = selectedMemberId === member.id;
                            return (
                              <button
                                type="button"
                                key={member.id}
                                draggable={isEditingMode}
                                onDragStart={(e) => handleDragStart(e, member.id)}
                                onDragEnd={handleDragEnd}
                                onClick={() => handleSelectMember(member.id)}
                                className={`
                                  w-full text-left inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] font-semibold transition-all cursor-grab active:cursor-grabbing select-none border-encre-noire/30 text-encre-noire
                                  ${isCurrentlySelected
                                    ? 'ring-2 ring-cordel-wood font-black translate-x-[2px] shadow-none'
                                    : 'border-dashed border-encre-noire/10 hover:translate-x-[1px]'}
                                `}
                                style={{ backgroundColor: getColorForInstrument(member.instrument, 'pastel') }}
                              >
                                <XiloAvatar src={member.photoURL} name={member.name} size={16} />
                                <span className="truncate">{member.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {isEditingMode && (
            <div className="flex flex-col sm:flex-row gap-3 mt-1.5 border-t border-dashed border-cordel-master-dark/15 pt-3 justify-between sm:items-center">
              <label className="flex items-center gap-2 text-[11px] font-bold text-cordel-wood cursor-pointer bg-white/40 dark:bg-black/20 p-2 rounded border border-dashed border-encre-noire/15">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-4 h-4 cursor-pointer"
                />
                {tr('mestre.stageLayout.publishLayoutInAgendaCheckbox')}
              </label>

              <div className="flex gap-3">
                <CordelButton
                  type="button"
                  variant="ocre"
                  useExtremeBorder={true}
                  disabled={saving}
                  onClick={handleSaveLayout}
                  className="text-[10px] uppercase font-black px-4 py-2 flex items-center gap-1 shadow hover:brightness-95"
                >
                  {saving ? '...' : '💾'} {tr('eventDetails.stageLayoutSave')}
                </CordelButton>

                <button
                  type="button"
                  onClick={handleResetLayout}
                  className="text-[10px] font-black uppercase bg-neutral-200 border border-encre-noire px-4 py-2 rounded shadow active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:bg-neutral-300 cursor-pointer"
                >
                  🔄 {tr('eventDetails.stageLayoutReset')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <StageLayoutFullscreenModal
        isOpen={isFullscreenOpen}
        onClose={() => setIsFullscreenOpen(false)}
        eventTitle={event.title || event.titre || event.nom || tr('mestre.stageLayout.titleDynamic', { eventLabel })}
      >
        <div className="w-full flex flex-col gap-3">
          <UserStagePositionBanner
            currentUserId={currentUserId}
            activePlacements={activePlacements}
            presentMembers={presentMembers}
            specialtiesMap={specialtiesMap}
            groupId={effectiveGroupId}
          />
          <StageVisualGrid
            layout={layout}
            activePlacements={activePlacements}
            presentMembers={presentMembers}
            currentUserId={currentUserId}
            specialtiesMap={specialtiesMap}
            associationPupitres={associationPupitres}
            groupId={effectiveGroupId}
            getColorForInstrument={getColorForInstrument}
            isEditingMode={false}
            readOnly={true}
            t={tr}
            isFullscreen={true}
          />
        </div>
      </StageLayoutFullscreenModal>
    </CordelCard>
  );
}
