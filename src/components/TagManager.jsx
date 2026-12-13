import React, { useState, useEffect } from 'react';
import { doc, onSnapshot, collection, query, where } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { canManageMembersOrTags } from '../utils/memberLifecycleAccessUtils';
import { saveAssociationTags } from '../services/memberLifecycleService';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import PermissionsGuideBox from './PermissionsGuideBox';
import TagMembersAuditModal from './tags/TagMembersAuditModal';
import { useTranslation } from './LanguageContext';
import { normalizeTag, getTagId } from '../utils/tagUtils';
import useConfirm from '../hooks/useConfirm';
import { useAgendaToast } from '../hooks/useAgendaToast';
import AgendaToastBanner from './agenda/AgendaToastBanner';
import { isMemberCarrierOfTag } from '../utils/adminMembersHelpers';

export default function TagManager({
  groupId,
  onBack,
  role,
  isSystemAdmin,
  user = null,
  profileData = null,
  permissionsMatrice = null,
  effectiveCallerTags = null
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const [rawTags, setRawTags] = useState([]);

  const [nomM, setNomM] = useState('');
  const [nomF, setNomF] = useState('');
  const [inheritsFrom, setInheritsFrom] = useState([]);

  const [editingTag, setEditingTag] = useState(null);
  const [editNomM, setEditNomM] = useState('');
  const [editNomF, setEditNomF] = useState('');
  const [editInheritsFrom, setEditInheritsFrom] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [members, setMembers] = useState([]);
  const [auditingTag, setAuditingTag] = useState(null);

  const [draggedIndex, setDraggedIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);

  const effectiveProfile = profileData || { role, isSystemAdmin, groupId };
  const isAuthorized = canManageMembersOrTags({
    profileData: effectiveProfile,
    permissionsMatrice,
    tagsDisponibles: rawTags,
    effectiveUserTags: effectiveCallerTags,
    targetGroupId: groupId,
    breakGlassActive: Boolean(isSystemAdmin || profileData?.isSystemAdmin)
  });

  useEffect(() => {
    const hasAuthUid = Boolean(user?.uid || profileData?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!isAuthorized || !groupId || !hasAuthUid) {
      setLoading(false);
      return;
    }

    const assocRef = doc(db, 'associations', groupId);
    const unsubscribeAssoc = onSnapshot(assocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (Array.isArray(data.tagsDisponibles)) {
          setRawTags(data.tagsDisponibles);
        }
      }
      setLoading(false);
    }, (error) => {
      console.error('TagManager - Erreur onSnapshot étiquettes :', error);
      setLoading(false);
    });

    const usersRef = collection(db, 'users');
    const qUsers = query(usersRef, where('groupId', '==', groupId));
    const unsubscribeUsers = onSnapshot(qUsers, (querySnapshot) => {
      const fetched = [];
      querySnapshot.forEach((docSnap) => {
        const u = { id: docSnap.id, ...docSnap.data() };
        if (u.statutActuel !== 'archived') {
          fetched.push(u);
        }
      });
      setMembers(fetched);
    }, (error) => {
      console.warn('TagManager - Erreur onSnapshot membres :', error);
    });

    return () => {
      unsubscribeAssoc();
      unsubscribeUsers();
    };
  }, [groupId, isAuthorized, user?.uid, profileData?.uid]);

  const tagsList = rawTags.map((tagItem) => normalizeTag(tagItem));

  const handleMoveTagOrder = async (index, direction) => {
    if (!groupId || saving) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= rawTags.length) return;

    const newRawTags = [...rawTags];
    const temp = newRawTags[index];
    newRawTags[index] = newRawTags[targetIndex];
    newRawTags[targetIndex] = temp;

    setRawTags(newRawTags);
    setSaving(true);
    try {
      await saveAssociationTags({ groupId, tagsDisponibles: newRawTags });
    } catch (error) {
      console.error("TagManager - Erreur d'ordonnancement :", error);
      showToast(t('tagManagerUi.reorderError'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) setDragOverIndex(index);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDrop = async (e, dropIndex) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex || !groupId || saving) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    const newRawTags = [...rawTags];
    const [movedItem] = newRawTags.splice(draggedIndex, 1);
    newRawTags.splice(dropIndex, 0, movedItem);

    setRawTags(newRawTags);
    setDraggedIndex(null);
    setDragOverIndex(null);
    setSaving(true);

    try {
      await saveAssociationTags({ groupId, tagsDisponibles: newRawTags });
    } catch (error) {
      console.error("TagManager - Erreur d'ordonnancement Drag&Drop :", error);
      showToast(t('tagManagerUi.moveError'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddTag = async (e) => {
    e.preventDefault();
    const cleanM = nomM.trim();
    const cleanF = nomF.trim();
    if (!cleanM || !cleanF || !groupId) return;

    const isDuplicate = tagsList.some((tagItem) =>
      tagItem.id.toLowerCase() === cleanM.toLowerCase() ||
      tagItem.nomM.toLowerCase() === cleanM.toLowerCase()
    );

    if (isDuplicate) {
      showToast(t('tagManager.alreadyExists'), 'error');
      return;
    }

    setSaving(true);
    try {
      const newTagObject = { id: cleanM, nomM: cleanM, nomF: cleanF, inheritsFrom };
      await saveAssociationTags({ groupId, tagsDisponibles: [...rawTags, newTagObject] });
      setNomM('');
      setNomF('');
      setInheritsFrom([]);
      showToast(t('common.saveSuccess'), 'success');
    } catch (error) {
      console.error("TagManager - Erreur d'ajout d'étiquette :", error);
      showToast(t('tagManager.errorAdd'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenEdit = (normTag) => {
    setEditingTag(normTag);
    setEditNomM(normTag.nomM);
    setEditNomF(normTag.nomF);
    setEditInheritsFrom(normTag.inheritsFrom || []);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const cleanM = editNomM.trim();
    const cleanF = editNomF.trim();
    if (!editingTag || !cleanM || !cleanF || !groupId) return;

    setSaving(true);
    try {
      const targetId = editingTag.id;
      const updatedTags = rawTags.map((item) => {
        const itemId = getTagId(item);
        if (itemId === targetId || (typeof item === 'string' && item === targetId)) {
          return {
            id: targetId,
            nomM: cleanM,
            nomF: cleanF,
            inheritsFrom: editInheritsFrom
          };
        }
        return item;
      });

      await saveAssociationTags({ groupId, tagsDisponibles: updatedTags });
      setEditingTag(null);
      showToast(t('common.saveSuccess'), 'success');
    } catch (error) {
      console.error("TagManager - Erreur de modification d'étiquette :", error);
      showToast(t('tagManager.errorUpdate'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTag = async (normTag) => {
    if (!groupId) return;
    const confirmDelete = await confirm({
      title: t('tagManager.deleteTitle'),
      message: t('tagManager.deleteConfirmText', { tag: normTag.nomM }),
      confirmText: t('profileUi.familyDeleteConfirmBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!confirmDelete) return;

    setSaving(true);
    try {
      const targetId = normTag.id;
      const updatedTags = rawTags.filter((item) => {
        const itemId = getTagId(item);
        return itemId !== targetId && (typeof item !== 'string' || item !== targetId);
      });

      await saveAssociationTags({ groupId, tagsDisponibles: updatedTags });
      showToast(t('tagManagerUi.deleteSuccess'), 'success');
    } catch (error) {
      console.error("TagManager - Erreur de suppression d'étiquette :", error);
      showToast(t('tagManager.errorDelete'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!isAuthorized) {
    return (
      <div className="text-center py-12 select-none">
        <CordelCard variant="default" useExtremeBorder={true} className="p-8">
          <h2 className="text-xl font-bold text-cordel-wood">🚨 {t('layoutEditor.accessDenied')}</h2>
          <p className="text-xs opacity-75 mt-3 leading-relaxed">
            {t('tagManager.accessDeniedDesc')}
          </p>
          <div className="mt-6 flex justify-center">
            <CordelButton variant="default" onClick={onBack} className="text-xs">
              ← {t('common.back')}
            </CordelButton>
          </div>
        </CordelCard>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 text-left select-none">
      <AgendaToastBanner toast={toast} onClose={clearToast} floating={true} />

      {/* Header bar */}
      <div className="flex justify-between items-center pb-2 border-b-2 border-dashed border-cordel-master-dark/30">
        <button
          type="button"
          onClick={onBack}
          disabled={saving}
          className="text-[10px] font-black uppercase tracking-widest bg-cordel-bg border border-encre-noire px-3 py-1 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-95 cursor-pointer disabled:opacity-50"
        >
          ← {t('common.back')}
        </button>

        <h2 className="text-sm font-extrabold tracking-widest text-cordel-wood uppercase">
          🏷️ {t('tags.managerTitle')}
        </h2>
      </div>

      <PermissionsGuideBox defaultOpen={false} />

      {/* Formulaire de création d'étiquette */}
      <CordelCard variant="default" useExtremeBorder={true} className="p-5">
        <h3 className="panel-title text-sm font-bold text-cordel-wood mb-1">
          {t('tags.createLabel')}
        </h3>
        <p className="text-[10px] text-cordel-master-dark opacity-75 mb-4">
          {t('tagManager.desc')}
        </p>

        <form onSubmit={handleAddTag} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                👨 {t('tagManager.nomM')} *
              </label>
              <input
                type="text"
                value={nomM}
                onChange={(e) => setNomM(e.target.value)}
                disabled={saving}
                placeholder={t('tagManager.placeholderM')}
                required
                maxLength={30}
                className="theme-input text-xs py-2 font-bold w-full"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                👩 {t('tagManager.nomF')} *
              </label>
              <input
                type="text"
                value={nomF}
                onChange={(e) => setNomF(e.target.value)}
                disabled={saving}
                placeholder={t('tagManager.placeholderF')}
                required
                maxLength={30}
                className="theme-input text-xs py-2 font-bold w-full"
              />
            </div>
          </div>

          {tagsList.length > 0 && (
            <div className="flex flex-col gap-1.5 mt-2 pt-3 border-t border-dashed border-cordel-master-dark/15">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1">
                🔗 {t('tagManager.inheritsFromLabel')}
              </label>
              <p className="text-[9.5px] text-cordel-master-dark/75 font-medium leading-tight">
                {t('tagManager.inheritsFromHelp')}
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 border border-cordel-master-dark/20 rounded bg-white/50 dark:bg-black/20 mt-1">
                {tagsList.map((parentTag) => {
                  const isChecked = inheritsFrom.includes(parentTag.id);
                  return (
                    <label
                      key={`create-inherit-${parentTag.id}`}
                      className={`flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded border cursor-pointer select-none transition-all ${
                        isChecked
                          ? 'bg-amber-100 dark:bg-amber-950/80 border-amber-500 text-amber-900 dark:text-amber-200'
                          : 'bg-cordel-bg-light border-cordel-master-dark/20 text-cordel-master-dark/70 hover:bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setInheritsFrom((prev) => [...prev, parentTag.id]);
                          } else {
                            setInheritsFrom((prev) => prev.filter((id) => id !== parentTag.id));
                          }
                        }}
                        className="rounded accent-cordel-wood cursor-pointer"
                      />
                      <span>{parentTag.nomM}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <CordelButton
              type="submit"
              variant="ocre"
              useExtremeBorder={true}
              disabled={saving || !nomM.trim() || !nomF.trim()}
              className="text-xs py-2 px-4 font-extrabold uppercase tracking-widest shrink-0"
            >
              + {t('tagManager.createBtn')}
            </CordelButton>
          </div>
        </form>
      </CordelCard>

      {/* Liste des étiquettes */}
      <div className="flex flex-col gap-3">
        <h3 className="text-xs font-extrabold tracking-wider text-cordel-master-dark opacity-75 uppercase">
          {t('tagManager.availableTags')} ({tagsList.length})
        </h3>

        {loading ? (
          <div className="flex justify-center items-center py-8">
            <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">⏳</span>
          </div>
        ) : tagsList.length === 0 ? (
          <CordelCard variant="default" useExtremeBorder={false} className="p-6 text-center">
            <p className="text-xs opacity-75 font-semibold">{t('tagManager.noTags')}</p>
          </CordelCard>
        ) : (
          <div className="flex flex-col gap-2.5">
            {tagsList.map((tag, index) => {
              const isDragging = draggedIndex === index;
              const isDragOver = dragOverIndex === index;
              const assignedCount = members.filter((m) => isMemberCarrierOfTag(m, tag)).length;

              return (
                <div
                  key={tag.id}
                  draggable={!saving}
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDragLeave={() => setDragOverIndex(null)}
                  onDragEnd={handleDragEnd}
                  onDrop={(e) => handleDrop(e, index)}
                  className={`flex items-center justify-between border-2 border-encre-noire bg-cordel-bg shadow-[2px_2px_0px_0px_#181716] rounded-[5px_8px_4px_6px] p-2.5 gap-2.5 transition-all select-none ${
                    isDragging ? 'opacity-30 border-dashed border-cordel-wood scale-[0.99]' : ''
                  } ${
                    isDragOver ? 'border-cordel-wood bg-cordel-bg-light scale-[1.01] shadow-md' : ''
                  }`}
                >
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className="cursor-grab active:cursor-grabbing text-cordel-master-dark opacity-60 hover:opacity-100 px-1 py-0.5 text-sm font-black select-none"
                      title={t('tagManager.dragDrop')}
                    >
                      ⋮⋮
                    </span>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleMoveTagOrder(index, 'up')}
                        disabled={index === 0 || saving}
                        className="p-1 text-[10px] font-black leading-none text-cordel-wood hover:text-encre-noire disabled:opacity-20 cursor-pointer"
                        title={t('tagManagerUi.moveUp')}
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveTagOrder(index, 'down')}
                        disabled={index === tagsList.length - 1 || saving}
                        className="p-1 text-[10px] font-black leading-none text-cordel-wood hover:text-encre-noire disabled:opacity-20 cursor-pointer"
                        title={t('tagManagerUi.moveDown')}
                      >
                        ▼
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1.5 min-w-0 flex-1 flex-wrap">
                    <span className="theme-stamp-badge theme-stamp-badge-wood text-[9px] px-2 py-0.5 font-black truncate">
                      👨 {tag.nomM}
                    </span>
                    <span className="theme-stamp-badge theme-stamp-badge-ocre text-[9px] px-2 py-0.5 font-black truncate">
                      👩 {tag.nomF}
                    </span>

                    {tag.inheritsFrom && tag.inheritsFrom.length > 0 && (
                      <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-amber-100/90 text-amber-900 border border-amber-400 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-700 flex items-center gap-1">
                        🔗 {t('tagManager.includes')} {tag.inheritsFrom.join(', ')}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setAuditingTag(tag)}
                    className={`text-[9.5px] font-black px-2.5 py-1 rounded-full border flex items-center gap-1.5 transition-all cursor-pointer shrink-0 select-none active:scale-95 ${
                      assignedCount > 0
                        ? 'bg-emerald-100/90 text-[var(--color-cordel-vert)] border-[#2d6a4f]/50 hover:bg-emerald-200 hover:border-[#2d6a4f] shadow-xs'
                        : 'bg-cordel-bg-light/60 text-cordel-master-dark/50 border-cordel-master-dark/20 hover:bg-white hover:text-cordel-master-dark'
                    }`}
                    title={t('tagManager.viewCarriers', { count: assignedCount, tag: tag.nomM })}
                  >
                    <span className="text-xs">👥</span>
                    <span>{assignedCount} {assignedCount > 1 ? t('tagManager.members') : t('tagManager.member')}</span>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(tag)}
                      disabled={saving}
                      className="w-7 h-7 flex items-center justify-center border border-encre-noire bg-cordel-bg-light text-encre-noire rounded shadow-[1px_1px_0px_0px_#181716] hover:bg-white cursor-pointer disabled:opacity-50 text-xs font-bold"
                      title={t('tagManager.editTitle')}
                    >
                      ✏️
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteTag(tag)}
                      disabled={saving}
                      className="w-7 h-7 flex items-center justify-center border border-encre-noire bg-cordel-wood text-cordel-bg-light rounded shadow-[1px_1px_0px_0px_#181716] hover:brightness-110 cursor-pointer disabled:opacity-50 text-xs font-bold"
                      title={t('tagManager.deleteTitle')}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modale d'édition d'étiquette */}
      {editingTag && (
        <div
          tabIndex={-1}
          onKeyDown={(e) => e.key === 'Escape' && !saving && setEditingTag(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-encre-noire/70 backdrop-blur-xs select-none outline-none animate-fade-in"
        >
          <div className="relative w-full max-w-md max-h-[90vh] flex flex-col rounded-lg bg-cordel-bg border-2 border-cordel-master-dark/40 shadow-2xl overflow-hidden text-left">
            <div className="flex-shrink-0 p-4 border-b-2 border-dashed border-cordel-master-dark/25 flex justify-between items-start bg-cordel-bg">
              <h3 className="font-heading font-black text-base text-encre-noire tracking-wider uppercase">
                ✏️ {t('tagManager.editModalTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingTag(null)}
                className="text-base font-extrabold text-cordel-wood hover:text-red-600 cursor-pointer"
                title={t('profileUi.closeEscTitle')}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                    👨 {t('tagManager.nomM')} *
                  </label>
                  <input
                    type="text"
                    value={editNomM}
                    onChange={(e) => setEditNomM(e.target.value)}
                    required
                    maxLength={30}
                    className="theme-input text-xs py-2 font-bold w-full"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
                    👩 {t('tagManager.nomF')} *
                  </label>
                  <input
                    type="text"
                    value={editNomF}
                    onChange={(e) => setEditNomF(e.target.value)}
                    required
                    maxLength={30}
                    className="theme-input text-xs py-2 font-bold w-full"
                  />
                </div>

                <div className="flex flex-col gap-1.5 pt-3 border-t border-dashed border-cordel-master-dark/15">
                  <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1">
                    🔗 {t('tagManager.inheritsFromLabel')}
                  </label>
                  <p className="text-[9.5px] text-cordel-master-dark/75 font-medium leading-tight">
                    {t('tagManager.inheritsFromHelp')}
                  </p>
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 border border-cordel-master-dark/20 rounded bg-white/50 dark:bg-black/20 mt-1">
                    {tagsList
                      .filter((tItem) => tItem.id.toLowerCase() !== editingTag.id.toLowerCase())
                      .map((parentTag) => {
                        const isChecked = editInheritsFrom.includes(parentTag.id);
                        return (
                          <label
                            key={`edit-inherit-${parentTag.id}`}
                            className={`flex items-center gap-1.5 text-xs font-bold px-2 py-1 rounded border cursor-pointer select-none transition-all ${
                              isChecked
                                ? 'bg-amber-100 dark:bg-amber-950/80 border-amber-500 text-amber-900 dark:text-amber-200'
                                : 'bg-cordel-bg-light border-cordel-master-dark/20 text-cordel-master-dark/70 hover:bg-white'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setEditInheritsFrom((prev) => [...prev, parentTag.id]);
                                } else {
                                  setEditInheritsFrom((prev) => prev.filter((id) => id !== parentTag.id));
                                }
                              }}
                              className="rounded accent-cordel-wood cursor-pointer"
                            />
                            <span>{parentTag.nomM}</span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              </div>

              <div className="flex-shrink-0 p-4 border-t border-dashed border-cordel-master-dark/20 flex justify-end gap-2 bg-cordel-bg">
                <CordelButton
                  type="button"
                  variant="default"
                  onClick={() => setEditingTag(null)}
                  disabled={saving}
                  className="py-2 px-4 text-xs font-bold uppercase"
                >
                  {t('common.cancel')}
                </CordelButton>
                <CordelButton
                  type="submit"
                  variant="ocre"
                  useExtremeBorder={true}
                  disabled={saving || !editNomM.trim() || !editNomF.trim()}
                  className="py-2 px-4 text-xs font-black uppercase tracking-wider"
                >
                  {saving ? t('onboarding.saving') : t('common.save')}
                </CordelButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {auditingTag && (
        <TagMembersAuditModal
          tag={auditingTag}
          members={members}
          groupId={groupId}
          onClose={() => setAuditingTag(null)}
        />
      )}
    </div>
  );
}
