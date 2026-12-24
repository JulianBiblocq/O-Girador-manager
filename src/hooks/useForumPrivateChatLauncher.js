import { useState, useEffect, useCallback } from 'react';

/**
 * Hook dédié à l'ouverture d'une discussion privée 1-à-1 depuis une redirection
 * externe (Widget Anniversaires, Trombinoscope, notifications).
 * Ouvre la conversation sans jamais envoyer automatiquement le brouillon initial,
 * puis conserve ce brouillon localement jusqu'à la fermeture du fil.
 */
export function useForumPrivateChatLauncher({
  activePrivateChatUserId,
  initialConversationId,
  initialPrivateMessage = '',
  createDirectConversation,
  setActiveConversationId,
  setActiveChatUserId,
  setActiveTab,
  onClearActivePrivateChat
}) {
  const [pendingPrivateDraft, setPendingPrivateDraft] = useState('');

  const clearPendingPrivateDraft = useCallback(() => {
    setPendingPrivateDraft('');
  }, []);

  useEffect(() => {
    if (!activePrivateChatUserId) return;

    const draftText = typeof initialPrivateMessage === 'string' ? initialPrivateMessage : '';
    if (draftText) {
      setPendingPrivateDraft(draftText);
    }

    const initDirect = async () => {
      if (initialConversationId) {
        setActiveConversationId(initialConversationId);
        setActiveTab('direct');
        if (onClearActivePrivateChat) onClearActivePrivateChat();
        return;
      }

      // Ouverture pure de la conversation 1-à-1 sans envoi automatique du brouillon
      const convId = await createDirectConversation(activePrivateChatUserId);
      if (convId) {
        setActiveConversationId(convId);
      } else {
        setActiveChatUserId(activePrivateChatUserId);
      }
      setActiveTab('direct');
      if (onClearActivePrivateChat) onClearActivePrivateChat();
    };

    initDirect();
  }, [
    activePrivateChatUserId,
    initialConversationId,
    initialPrivateMessage,
    createDirectConversation,
    setActiveConversationId,
    setActiveChatUserId,
    setActiveTab,
    onClearActivePrivateChat
  ]);

  return {
    pendingPrivateDraft,
    clearPendingPrivateDraft
  };
}
