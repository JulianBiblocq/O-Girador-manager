/**
 * Hook temps réel de lecture de l'état des signatures officielles des 3 pièces d'un dossier Diffusion.
 * Délègue la résolution pure à `resolveGigDocumentsSignatures` (zéro collision Devis / Contrat / Facture).
 */

import { useState, useEffect, useMemo } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase.js';
import { isDemoMode } from '../demo/demoManager.js';
import { resolveGigDocumentsSignatures } from '../utils/gigDocumentsSignatureUtils.js';

export { resolveGigDocumentsSignatures };

export function useGigDocumentsSignatureState({ groupId = '', gig = null, enabled = true } = {}) {
  const [quoteDoc, setQuoteDoc] = useState(null);
  const [invoiceDoc, setInvoiceDoc] = useState(null);
  const [signatureRequests, setSignatureRequests] = useState([]);

  const quoteId = gig?.quoteId || '';
  const invoiceId = gig?.invoiceId || '';
  const cleanGroupId = String(groupId || gig?.groupId || '').trim();
  const canListen = Boolean(enabled && gig?.id && !isDemoMode());

  useEffect(() => {
    if (!canListen || !quoteId) {
      setQuoteDoc(null);
      return undefined;
    }
    return onSnapshot(
      doc(db, 'invoices', quoteId),
      (snap) => setQuoteDoc(snap.exists() ? { id: snap.id, ...snap.data() } : null),
      () => setQuoteDoc(null)
    );
  }, [canListen, quoteId]);

  useEffect(() => {
    if (!canListen || !invoiceId) {
      setInvoiceDoc(null);
      return undefined;
    }
    return onSnapshot(
      doc(db, 'invoices', invoiceId),
      (snap) => setInvoiceDoc(snap.exists() ? { id: snap.id, ...snap.data() } : null),
      () => setInvoiceDoc(null)
    );
  }, [canListen, invoiceId]);

  useEffect(() => {
    if (!canListen || !cleanGroupId) {
      setSignatureRequests([]);
      return undefined;
    }
    return onSnapshot(
      collection(db, 'associations', cleanGroupId, 'signature_requests'),
      (snap) => setSignatureRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setSignatureRequests([])
    );
  }, [canListen, cleanGroupId]);

  const docsState = useMemo(
    () => resolveGigDocumentsSignatures({ gig, quoteDoc, invoiceDoc, signatureRequests }),
    [gig, quoteDoc, invoiceDoc, signatureRequests]
  );

  return { docsState, quoteDoc, invoiceDoc };
}
