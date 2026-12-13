import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../../firebase';
import { isDemoMode } from '../../../demo/demoManager';
import { getOrCreateEventForumChannel, linkEventToForumChannel } from '../../../utils/eventForumService';
import { useTranslation } from '../../LanguageContext';

/**
 * Composant de liaison entre un Événement et son Salon officiel dans le Porte-Voix.
 * Permet d'afficher, de créer ou de réassigner le salon dédié.
 */
export default function EventForumChannelLink({
  event,
  groupId = null,
  canManage = false,
  onNavigateToView = null
}) {
  const { t } = useTranslation();
  const eventId = event?.id;
  const eventTitle = event?.titre || event?.title || t('eventCommissionsUi.eventFallback');
  const effGroupId = groupId || event?.groupId;
  const currentChannelId = event?.forumChannelId;

  const [channels, setChannels] = useState([]);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [isChanging, setIsChanging] = useState(false);
  const [selectedChannelId, setSelectedChannelId] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!effGroupId || (!auth?.currentUser?.uid && !isDemoMode())) {
      setChannels([]);
      setLoadingChannels(false);
      return;
    }
    const q = query(collection(db, 'forum_channels'), where('groupId', '==', effGroupId));
    const unsubscribe = onSnapshot(q, (snap) => {
      const items = [];
      snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
      setChannels(items);
      setLoadingChannels(false);
    }, (err) => {
      console.warn('Erreur écoute forum_channels :', err);
      setLoadingChannels(false);
    });
    return () => unsubscribe();
  }, [effGroupId]);

  const activeChannel = useMemo(() => {
    if (currentChannelId) {
      return channels.find((c) => c.id === currentChannelId) || null;
    }
    return channels.find((c) => c.eventId === eventId) || null;
  }, [channels, currentChannelId, eventId]);

  const handleCreateDedicatedChannel = async () => {
    if (isProcessing || !eventId || (!auth?.currentUser?.uid && !isDemoMode())) return;
    try {
      setIsProcessing(true);
      await getOrCreateEventForumChannel({ eventId, eventTitle, groupId: effGroupId });
      setIsChanging(false);
    } catch (err) {
      console.error('Erreur création salon dédié :', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAssignChannel = async (targetId) => {
    if (isProcessing || !eventId || !targetId || (!auth?.currentUser?.uid && !isDemoMode())) return;
    try {
      setIsProcessing(true);
      await linkEventToForumChannel(eventId, targetId);
      setIsChanging(false);
    } catch (err) {
      console.error('Erreur association salon :', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOpenChannel = () => {
    if (!onNavigateToView || !activeChannel?.id) return;
    onNavigateToView('forum', { channelId: activeChannel.id });
  };

  return (
    <div className="w-full bg-cordel-bg border-2 border-encre-noire rounded-[8px_10px_7px_9px] p-3 shadow-[2px_2px_0px_0px_#181716] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
      <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
        <span className="text-xl shrink-0">💬</span>
        <div className="flex flex-col min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-black text-encre-noire uppercase tracking-wider text-[11px] shrink-0">
              {t('eventCommissionsUi.forumLabel')}
            </span>
            {activeChannel ? (
              <span className="px-2 py-0.5 rounded font-black text-xs border border-encre-noire bg-amber-100/90 text-amber-950 truncate max-w-full">
                {activeChannel.name}
              </span>
            ) : (
              <span className="italic text-stone-600 text-[11px]">
                {t('eventCommissionsUi.forumNoChannel')}
              </span>
            )}
          </div>
          <span className="text-[10px] text-stone-500">
            {activeChannel
              ? t('eventCommissionsUi.forumLinkedDesc')
              : t('eventCommissionsUi.forumUnlinkedDesc')}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0 justify-start sm:justify-end w-full sm:w-auto">
        {activeChannel && onNavigateToView && (
          <button
            type="button"
            onClick={handleOpenChannel}
            className="px-2.5 py-1 font-black text-[11px] rounded border border-encre-noire bg-white hover:bg-stone-100 cursor-pointer shadow-xs active:translate-y-0.5 flex items-center gap-1"
            title={t('eventCommissionsUi.forumOpenTooltip')}
          >
            <span>👁️</span>
            <span>{t('eventCommissionsUi.forumOpenBtn')}</span>
          </button>
        )}

        {canManage && (
          <>
            {!activeChannel && (
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleCreateDedicatedChannel}
                className="px-3 py-1 font-black text-[11px] rounded border border-encre-noire bg-[var(--color-cordel-vert)] text-white hover:opacity-90 cursor-pointer shadow-xs active:translate-y-0.5 flex items-center gap-1 disabled:opacity-50"
              >
                <span>⚡</span>
                <span>{t('eventCommissionsUi.forumCreateBtn')}</span>
              </button>
            )}

            {isChanging ? (
              <div className="flex flex-wrap items-center gap-1 w-full sm:w-auto">
                <select
                  disabled={loadingChannels || isProcessing}
                  value={selectedChannelId}
                  onChange={(e) => setSelectedChannelId(e.target.value)}
                  className="flex-1 sm:flex-initial px-2 py-1 text-[11px] font-bold rounded border border-encre-noire bg-white max-w-full truncate"
                >
                  <option value="">{t('eventCommissionsUi.forumSelectPlaceholder')}</option>
                  {channels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedChannelId || isProcessing}
                  onClick={() => handleAssignChannel(selectedChannelId)}
                  className="px-2 py-1 text-[11px] font-black rounded border border-encre-noire bg-[var(--color-cordel-vert)] text-white hover:opacity-90 disabled:opacity-40 cursor-pointer"
                >
                  ✓
                </button>
                <button
                  type="button"
                  onClick={() => setIsChanging(false)}
                  className="px-2 py-1 text-[11px] font-black rounded border border-encre-noire bg-stone-200 hover:bg-stone-300 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsChanging(true)}
                className="px-2 py-1 font-bold text-[10px] rounded border border-encre-noire/40 bg-stone-100 hover:bg-stone-200 cursor-pointer"
                title={t('eventCommissionsUi.forumChangeTooltip')}
              >
                ⚙️ {activeChannel ? t('eventCommissionsUi.forumChangeBtn') : t('eventCommissionsUi.forumAssociateBtn')}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
