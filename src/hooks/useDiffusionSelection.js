/**
 * Hook React de sélection multiple par cases à cocher pour le carnet CRM Diffusion.
 * Maintient un `Set` d'identifiants synchronisé avec les contacts existants.
 */

import { useState, useCallback, useMemo } from 'react';

/** Gère la sélection multiple (`selectedIds`, `toggleOne`, `toggleAllFiltered`, `clearSelection`). */
export function useDiffusionSelection(allContacts = [], filteredContacts = []) {
  const [rawSelectedIds, setRawSelectedIds] = useState(() => new Set());

  const validIds = useMemo(
    () => new Set((allContacts || []).map((c) => c?.id).filter(Boolean)),
    [allContacts]
  );

  const selectedIds = useMemo(() => {
    const next = new Set();
    for (const id of rawSelectedIds) {
      if (validIds.has(id)) next.add(id);
    }
    return next;
  }, [rawSelectedIds, validIds]);

  const toggleOne = useCallback((contactId) => {
    if (!contactId) return;
    setRawSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(contactId)) next.delete(contactId);
      else next.add(contactId);
      return next;
    });
  }, []);

  const toggleAllFiltered = useCallback((list = filteredContacts) => {
    const ids = (Array.isArray(list) ? list : []).map((c) => c?.id).filter(Boolean);
    if (ids.length === 0) return;
    setRawSelectedIds((prev) => {
      const allSelected = ids.every((id) => prev.has(id));
      const next = new Set(prev);
      if (allSelected) ids.forEach((id) => next.delete(id));
      else ids.forEach((id) => next.add(id));
      return next;
    });
  }, [filteredContacts]);

  const clearSelection = useCallback(() => {
    setRawSelectedIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);

  const selectIds = useCallback((ids = []) => {
    setRawSelectedIds(new Set((Array.isArray(ids) ? ids : []).filter(Boolean)));
  }, []);

  const selectedContacts = useMemo(
    () => (allContacts || []).filter((c) => c?.id && selectedIds.has(c.id)),
    [allContacts, selectedIds]
  );

  const filteredIds = useMemo(
    () => (filteredContacts || []).map((c) => c?.id).filter(Boolean),
    [filteredContacts]
  );
  const allFilteredSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedIds.has(id));
  const someFilteredSelected = filteredIds.some((id) => selectedIds.has(id));

  return {
    selectedIds,
    selectedCount: selectedIds.size,
    selectedContacts,
    allFilteredSelected,
    someFilteredSelected,
    toggleOne,
    toggleAllFiltered,
    selectIds,
    clearSelection
  };
}
