import { useState, useEffect } from 'react';

/**
 * Hook dédié à l'état du champ de saisie et du viewport de `PrivateChatView` :
 * - initialise et synchronise le brouillon `initialText` sans envoi automatique,
 * - verrouille le défilement arrière du document pendant l'affichage du fil,
 * - ajuste dynamiquement la hauteur du champ de saisie jusqu'à 128 px.
 */
export function usePrivateChatComposerState({
  initialText = '',
  privateChatInputRef,
  messagesEndRef
}) {
  const [inputText, setInputText] = useState(initialText || '');

  // Synchronise le brouillon entrant (ex. clic « Parabéns ») sans écraser une saisie existante
  useEffect(() => {
    if (!initialText) return;
    setInputText((prev) => (prev ? prev : initialText));
    const el = privateChatInputRef?.current;
    if (el && typeof el.focus === 'function') {
      el.focus();
    }
  }, [initialText, privateChatInputRef]);

  // Verrouillage du scroll arrière tant que la discussion plein écran est ouverte
  useEffect(() => {
    const origBody = document.body.style.overflow;
    const origHtml = document.documentElement.style.overflow;
    const origOver = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    return () => {
      document.body.style.overflow = origBody;
      document.documentElement.style.overflow = origHtml;
      document.body.style.overscrollBehavior = origOver;
    };
  }, []);

  // Auto-resize dynamique du champ de saisie jusqu'à max-h-32 (128px)
  useEffect(() => {
    const el = privateChatInputRef?.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
    messagesEndRef?.current?.scrollIntoView({ behavior: 'smooth' });
  }, [inputText, privateChatInputRef, messagesEndRef]);

  return { inputText, setInputText };
}
