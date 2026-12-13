import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, doc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { saveForumChannel, reorderForumChannels, deleteForumChannel } from '../services/commsStudioVitrineService';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import ForumModerationPanel from './ForumModerationPanel';
import { useTranslation } from './LanguageContext';
import { XiloMegaphone } from './XiloIcons';
import useConfirm from '../hooks/useConfirm';
import { useAgendaToast } from '../hooks/useAgendaToast';
import AgendaToastBanner from './agenda/AgendaToastBanner';
import ChannelManagerRow from './forum/ChannelManagerRow';

import { normalizeTag } from '../utils/tagUtils';
import { telemetryService } from '../services/telemetryService';
import { stripForbiddenMegaphones } from '../utils/sanitizeIcons';

/** Outil d'administration pour gérer la hiérarchie des salons et la modération du Porte-voix. */
export default function ForumChannelsManager({ groupId, role: _role, isSystemAdmin: _isSystemAdmin, onBack }) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  
  const [activeTab, setActiveTab] = useState('channels'); // 'channels' | 'moderation'
  const [channels, setChannels] = useState([]);
  const [tagsDisponibles, setTagsDisponibles] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // État du formulaire
  const [isEditing, setIsEditing] = useState(false);
  const [editingChannelId, setEditingChannelId] = useState(null);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState(null);
  const [readRoles, setReadRoles] = useState(['all']);
  const [writeRoles, setWriteRoles] = useState(['all']);
  const [readOnlyForMembers, setReadOnlyForMembers] = useState(false);
  const [saving, setSaving] = useState(false);

  // Synchronisation des étiquettes disponibles de l'association
  useEffect(() => {
    const hasAuth = Boolean(auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuth) return;
    const assocRef = doc(db, 'associations', groupId);
    const unsubscribe = onSnapshot(assocRef, (docSnap) => {
      if (docSnap.exists()) {
        setTagsDisponibles(docSnap.data().tagsDisponibles || []);
      }
    }, (err) => {
      console.warn("ForumChannelsManager - Erreur écoute tags :", err);
    });
    return () => unsubscribe();
  }, [groupId]);

  const rolesOptions = React.useMemo(() => {
    const base = [
      { value: 'all', label: t('commsUi.roleAll') },
      { value: 'mestre', label: t('commsUi.roleMestre') },
      { value: 'admin', label: t('commsUi.roleAdmin') },
      { value: 'membre', label: t('commsUi.roleMember') }
    ];

    if (Array.isArray(tagsDisponibles)) {
      tagsDisponibles.forEach(tag => {
        const norm = normalizeTag(tag);
        const tagVal = norm.id || norm.nomM;
        if (tagVal && !base.some(b => b.value.toLowerCase() === tagVal.toLowerCase())) {
          base.push({
            value: tagVal,
            label: t('commsUi.badgePrefix', { name: norm.nomM })
          });
        }
      });
    }

    return base;
  }, [tagsDisponibles, t]);

  // 1. Synchroniser available channels
  useEffect(() => {
    const hasAuth = Boolean(auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuth) {
      setChannels([]);
      setLoading(false);
      return;
    }
    const channelsRef = collection(db, 'forum_channels');
    const q = query(channelsRef, where('groupId', '==', groupId));
    
    const unsubscribe = onSnapshot(q, (snap) => {
      const fetched = [];
      snap.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() });
      });
      
      // Trier by order field first, then default order, then name
      const defaultOrder = ["Général", "CA", "Bureau"];
      fetched.sort((a, b) => {
        if (a.order !== undefined && b.order !== undefined) return a.order - b.order;
        if (a.order !== undefined) return -1;
        if (b.order !== undefined) return 1;
        const idxA = defaultOrder.indexOf(a.name);
        const idxB = defaultOrder.indexOf(b.name);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a.name.localeCompare(b.name);
      });
      setChannels(fetched);
      setLoading(false);
    }, (err) => {
      console.error("ForumChannelsManager - Error syncing channels:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [groupId]);

  const handleOpenCreate = (defaultParentId = null) => {
    setIsEditing(true);
    setEditingChannelId(null);
    setName('');
    setParentId(defaultParentId);
    setReadRoles(['all']);
    setWriteRoles(['all']);
    setReadOnlyForMembers(false);
  };

  const handleOpenEdit = (ch) => {
    setIsEditing(true);
    setEditingChannelId(ch.id);
    setName(ch.name);
    setParentId(ch.parentId || null);
    setReadRoles(ch.readRoles || ch.allowedRoles || ['all']);
    setWriteRoles(ch.writeRoles || ch.allowedRoles || ['all']);
    setReadOnlyForMembers(ch.readOnlyForMembers === true);
  };

  const toggleRoleList = (setter, value) => {
    if (value === 'all') {
      setter(['all']);
      return;
    }
    setter((prev) => {
      const filtered = prev.filter((r) => r !== 'all');
      if (filtered.includes(value)) {
        const next = filtered.filter((r) => r !== value);
        return next.length === 0 ? ['all'] : next;
      }
      return [...filtered, value];
    });
  };

  const handleToggleReadRole = (value) => toggleRoleList(setReadRoles, value);
  const handleToggleWriteRole = (value) => toggleRoleList(setWriteRoles, value);

  const handleSave = async (e) => {
    e.preventDefault();
    const cleanName = stripForbiddenMegaphones(name).trim();
    if (!cleanName) return;

    setSaving(true);
    try {
      const siblings = channels.filter(c => (c.parentId || null) === (parentId || null));
      const channelData = {
        groupId,
        name: cleanName,
        parentId: parentId || null,
        readRoles,
        writeRoles,
        readOnlyForMembers: Boolean(readOnlyForMembers),
        ...(editingChannelId ? {} : { order: siblings.length })
      };
      await saveForumChannel({ groupId, channelId: editingChannelId, channelData });

      setIsEditing(false);
      setName('');
      setParentId(null);
      setReadRoles(['all']);
      setWriteRoles(['all']);
      setReadOnlyForMembers(false);
      setEditingChannelId(null);
    } catch (err) {
      console.error("ForumChannelsManager - Save error:", err);
      telemetryService.logError(err, 'ForumChannelsManager_Save', groupId);
      showToast(t('commsUi.errSaveChannel'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (chId, chName) => {
    if (chName === 'Général') {
      showToast(t('commsUi.errCannotDeleteGeneral'), 'warning');
      return;
    }
    const isOk = await confirm({
      title: t('commsUi.deleteChannelTitle'),
      message: t('commsUi.deleteChannelConfirm', { name: chName }),
      confirmText: t('common.yesDelete'),
      cancelText: t('common.cancel'),
      variant: "danger"
    });
    if (!isOk) return;

    setSaving(true);
    try {
      await deleteForumChannel({ groupId, channelId: chId });
      showToast(t('commsUi.channelDeletedSuccess', { name: chName }), 'success');
    } catch (err) {
      console.error("ForumChannelsManager - Delete error:", err);
      telemetryService.logError(err, 'ForumChannelsManager_Delete', groupId);
      showToast(t('commsUi.errDeleteChannel'), 'error');
    } finally {
      setSaving(false);
    }
  };

  // Reordering categories/channels among siblings
  const handleMoveChannelOrder = async (ch, direction) => {
    const siblings = channels.filter(c => (c.parentId || null) === (ch.parentId || null));
    const currentIndex = siblings.findIndex(c => c.id === ch.id);
    if (currentIndex === -1) return;

    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= siblings.length) return;

    const targetChannel = siblings[targetIndex];

    try {
      setSaving(true);
      await reorderForumChannels({
        groupId,
        items: [
          { id: ch.id, order: targetIndex },
          { id: targetChannel.id, order: currentIndex }
        ]
      });
    } catch (err) {
      console.error("Error swapping channel order:", err);
      telemetryService.logError(err, 'ForumChannelsManager_MoveChannelOrder', groupId);
    } finally {
      setSaving(false);
    }
  };

  const rootChannels = channels.filter(c => !c.parentId);

  return (
    <div className="flex flex-col gap-4 text-left w-full max-w-none select-none">
      {/* Header bar */}
      <div className="flex justify-between items-center border-b-2 border-dashed border-cordel-master-dark/30 pb-2">
        <CordelButton variant="default" onClick={onBack} className="px-3 py-1 text-xs font-bold uppercase">
          ← {t('common.back')}
        </CordelButton>
        <span className="panel-title text-base font-black tracking-wider text-cordel-wood uppercase flex items-center gap-2">
          <XiloMegaphone size={16} className="text-cordel-wood" /> {t('commsUi.managerTitle')}
        </span>
        <div className="w-12"></div>
      </div>

      <AgendaToastBanner toast={toast} onClose={clearToast} />

      {/* Studio Navigation Tabs */}
      <div className="grid grid-cols-2 gap-2 bg-white/40 p-1.5 rounded border border-dashed border-cordel-master-dark/25">
        <button
          type="button"
          onClick={() => setActiveTab('channels')}
          className={`py-2 px-3 text-xs font-black rounded uppercase transition-all cursor-pointer ${
            activeTab === 'channels'
              ? 'theme-bg-ocre text-encre-noire border border-encre-noire shadow-sm'
              : 'text-cordel-master-dark hover:bg-white/50'
          }`}
        >
          {t('commsUi.tabChannels')}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('moderation')}
          className={`py-2 px-3 text-xs font-black rounded uppercase transition-all cursor-pointer ${
            activeTab === 'moderation'
              ? 'theme-bg-ocre text-encre-noire border border-encre-noire shadow-sm'
              : 'text-cordel-master-dark hover:bg-white/50'
          }`}
        >
          {t('commsUi.tabModeration')}
        </button>
      </div>

      {activeTab === 'channels' ? (
        <>
          <div className="flex justify-between items-center bg-white/40 p-3 rounded border border-dashed border-cordel-master-dark/20">
            <p className="text-xs text-cordel-master-dark opacity-80">
              {t('commsUi.channelsIntro')}
            </p>
            <CordelButton
              type="button"
              variant="ocre"
              useExtremeBorder={true}
              onClick={() => handleOpenCreate(null)}
              className="text-[10px] px-3 py-1.5 font-black uppercase tracking-wider shrink-0"
            >
              {t('commsUi.newChannelCategoryBtn')}
            </CordelButton>
          </div>

          {/* Form Modal */}
          {isEditing && (
            <div
              tabIndex={-1}
              onKeyDown={(e) => e.key === 'Escape' && setIsEditing(false)}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-encre-noire/70 backdrop-blur-sm animate-fade-in select-none outline-none"
            >
              <div className="relative w-full max-w-lg max-h-[90vh] flex flex-col rounded-lg bg-cordel-bg shadow-2xl border-2 border-cordel-master-dark/40 overflow-hidden">
                {/* 1. Header (Fixe en haut) */}
                <div className="flex-shrink-0 p-4 border-b-2 border-dashed border-cordel-master-dark/25 flex justify-between items-center bg-cordel-bg">
                  <h3 className="font-heading font-black text-base text-encre-noire tracking-wider uppercase">
                    {editingChannelId ? t('commsUi.editChannelModalTitle') : t('commsUi.newChannelModalTitle')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="text-base font-extrabold text-cordel-wood hover:text-red-600 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {/* Form Wrapper */}
                <form onSubmit={handleSave} className="flex flex-col flex-1 overflow-hidden">
                  {/* 2. Body (Défilable verticalement) */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-4 text-left">
                    {/* Parent Selection */}
                    <div className="flex flex-col gap-1 text-left">
                      <label className="text-[10px] font-black uppercase text-cordel-master-dark">
                        {t('commsUi.parentFolderLabel')}
                      </label>
                      <select
                        value={parentId || ''}
                        onChange={(e) => setParentId(e.target.value || null)}
                        className="theme-input text-xs font-bold bg-white"
                      >
                        <option value="">{t('commsUi.rootOption')}</option>
                        {channels.filter(c => c.id !== editingChannelId).map(ch => (
                          <option key={ch.id} value={ch.id}>
                            {ch.parentId ? '  └─ ' : '📁 '} {stripForbiddenMegaphones(ch.name).trim() || ch.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Name */}
                    <div className="flex flex-col gap-1 text-left">
                      <label className="text-[10px] font-black uppercase text-cordel-master-dark">
                        {t('commsUi.channelNameLabel')}
                      </label>
                      <input
                        type="text" value={name}
                        onChange={(e) => setName(stripForbiddenMegaphones(e.target.value))}
                        placeholder={t('commsUi.channelNamePlaceholder')}
                        required disabled={saving} className="theme-input text-xs font-bold w-full"
                      />
                    </div>

                    {/* Read Permissions */}
                    <div className="flex flex-col gap-1.5 text-left border-t border-dashed border-cordel-master-dark/15 pt-3">
                      <label className="text-[10px] font-black uppercase text-cordel-master-dark">
                        {t('commsUi.whoCanReadLabel')}
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {rolesOptions.map(opt => {
                          const isSel = readRoles.includes(opt.value);
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleToggleReadRole(opt.value)}
                              className={`text-[9.5px] font-extrabold px-2.5 py-1 rounded border transition-all cursor-pointer ${
                                isSel 
                                  ? 'bg-cordel-wood text-white border-encre-noire shadow-sm'
                                  : 'bg-white/50 text-cordel-master-dark border-cordel-master-dark/20'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Write Permissions */}
                    <div className="flex flex-col gap-1.5 text-left">
                      <label className="text-[10px] font-black uppercase text-cordel-master-dark">
                        {t('commsUi.whoCanWriteLabel')}
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {rolesOptions.map(opt => {
                          const isSel = writeRoles.includes(opt.value);
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleToggleWriteRole(opt.value)}
                              className={`text-[9.5px] font-extrabold px-2.5 py-1 rounded border transition-all cursor-pointer ${
                                isSel 
                                  ? 'bg-cordel-wood text-white border-encre-noire shadow-sm'
                                  : 'bg-white/50 text-cordel-master-dark border-cordel-master-dark/20'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Read-Only Option */}
                    <div className="border-t border-dashed border-cordel-master-dark/15 pt-3">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-encre-noire select-none">
                        <input
                          type="checkbox"
                          checked={readOnlyForMembers}
                          onChange={(e) => setReadOnlyForMembers(e.target.checked)}
                          className="w-4 h-4 rounded border-encre-noire text-cordel-wood focus:ring-cordel-wood cursor-pointer"
                        />
                        <span className="flex items-center gap-1.5">
                          <XiloMegaphone size={14} className="text-cordel-wood" />
                          {t('commsUi.readOnlyMembersLabel')}
                        </span>
                      </label>
                      <p className="text-[9px] italic text-cordel-master-dark opacity-70 mt-1 pl-6">
                        {t('commsUi.readOnlyMembersHint')}
                      </p>
                    </div>
                  </div>

                  {/* 3. Footer (Fixe en bas) */}
                  <div className="flex-shrink-0 p-4 border-t-2 border-dashed border-cordel-master-dark/20 flex justify-end gap-2 bg-cordel-bg">
                    <CordelButton
                      type="button"
                      variant="default"
                      onClick={() => setIsEditing(false)}
                      disabled={saving}
                      className="py-2 px-4 text-xs font-bold uppercase"
                    >
                      {t('common.cancel')}
                    </CordelButton>
                    <CordelButton
                      type="submit"
                      variant="ocre"
                      useExtremeBorder={true}
                      disabled={saving || !name.trim()}
                      className="py-2 px-4 text-xs font-black uppercase tracking-wider"
                    >
                      {saving ? t('common.saving') : t('commsUi.saveChannelBtn')}
                    </CordelButton>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Tree view list */}
          {loading ? (
            <div className="py-8 text-center text-xs opacity-60 animate-pulse">{t('commsUi.loadingTree')}</div>
          ) : rootChannels.length === 0 ? (
            <CordelCard variant="default" useExtremeBorder={false} className="p-6 text-center bg-cordel-bg">
              <p className="text-xs italic text-cordel-master-dark/70">{t('commsUi.noChannelsConfigured')}</p>
            </CordelCard>
          ) : (
            <div className="flex flex-col gap-2">
              {rootChannels.map((ch, idx) => (
                <ChannelManagerRow
                  key={ch.id}
                  channel={ch}
                  allChannels={channels}
                  level={0}
                  indexInSiblings={idx}
                  totalSiblings={rootChannels.length}
                  saving={saving}
                  onMoveOrder={handleMoveChannelOrder}
                  onOpenCreate={handleOpenCreate}
                  onOpenEdit={handleOpenEdit}
                  onDelete={handleDelete}
                  t={t}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <ForumModerationPanel groupId={groupId} channels={channels} />
      )}
    </div>
  );
}
