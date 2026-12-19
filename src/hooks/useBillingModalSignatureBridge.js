/**
 * Pont mutualisé pour les modales Devis & Facture (`GigQuoteGeneratorModal`, `GigInvoiceGeneratorModal`) :
 * - Construction de la charge utile comptable et persistance idempotente (`invoices` + `gigs_pipeline`)
 * - Branchement complet du circuit de signature officielle (`useDocumentSignatureFlow`)
 * - Lecture optionnelle de l'événement Agenda lié pour enrichir les notes de facture.
 */

import { useCallback } from 'react';
import { collection, doc, getDoc, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { generateInvoicePDF } from '../utils/invoicePdfGenerator';
import { saveBillingDocumentAndSyncGig } from '../utils/diffusionSignatureWorkflow';
import { useDocumentSignatureFlow } from './useDocumentSignatureFlow';

/** Lit un document `invoices/{docId}` existant pour ré-hydrater Devis ou Facture sans ré-allouer de numéro. */
export async function fetchExistingBillingDoc(docId) {
  if (!docId) return null;
  try {
    const snap = await getDoc(doc(db, 'invoices', docId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (err) {
    console.warn('useBillingModalSignatureBridge - Lecture document facturation ignorée :', err);
    return null;
  }
}

/** Recherche la description de l'événement Agenda éventuellement rattaché à une prestation. */
export async function fetchLinkedGigEventDescription(gig, effectiveGroupId) {
  if (!gig?.id) return '';
  try {
    if (gig.eventId) {
      const snap = await getDoc(doc(db, 'events', gig.eventId));
      if (snap.exists()) return snap.data()?.description || '';
    }
    if (!effectiveGroupId) return '';
    const eventsRef = collection(db, 'events');
    const s1 = await getDocs(query(eventsRef, where('groupId', '==', effectiveGroupId), where('gigId', '==', gig.id)));
    if (!s1.empty) return s1.docs[0].data()?.description || '';
    const s2 = await getDocs(query(eventsRef, where('groupId', '==', effectiveGroupId), where('createdFromGigId', '==', gig.id)));
    if (!s2.empty) return s2.docs[0].data()?.description || '';
  } catch (err) {
    console.warn('useBillingModalSignatureBridge - Lecture événement lié ignorée :', err);
  }
  return '';
}

/**
 * Mutualise la sauvegarde comptable, la génération PDF (sans signature / auto-signée)
 * et la demande de signature par un tiers pour Devis et Factures.
 */
export function useBillingModalSignatureBridge({
  docType,
  effectiveGroupId,
  gig,
  meta,
  setMeta,
  clientForm,
  normalized,
  totals,
  allocatedNumero,
  setAllocatedNumero,
  savedInvoiceDocId,
  setSavedInvoiceDocId,
  associationSettings,
  locale,
  t,
  setSaving,
  showFeedback,
  setEmailDraft
}) {
  const filePrefix = docType === 'devis' ? 'Devis' : 'Facture';
  const errorKey = docType === 'devis' ? 'diffusion.quote.errorSave' : 'diffusion.invoice.errorSave';

  const buildPayload = useCallback((numero) => ({
    type: docType,
    numero: numero || allocatedNumero || meta.numero,
    gigId: gig?.id || null,
    dateEmission: meta.dateEmission,
    dateEcheance: meta.dateEcheance,
    statut: 'envoye',
    client: { ...clientForm },
    lignes: normalized,
    montantHT: totals.totalHT,
    montantTTC: totals.totalTTC,
    acomptePct: Number(meta.acomptePct) || 0,
    acompteMontant: totals.acompteMontant,
    soldeMontant: totals.soldeMontant,
    notes: meta.notes
  }), [docType, allocatedNumero, meta, clientForm, normalized, totals]);

  const persistDocument = useCallback(async (statut = 'envoye', signatureStatus = null) => {
    const res = await saveBillingDocumentAndSyncGig({
      db,
      docType,
      effectiveGroupId,
      gig,
      meta,
      clientForm,
      normalized,
      totals,
      allocatedNumero,
      savedInvoiceDocId,
      statut,
      signatureStatus
    });
    setAllocatedNumero(res.finalNumero);
    setSavedInvoiceDocId(res.docId);
    setMeta((prev) => ({ ...prev, numero: res.finalNumero }));
    return res;
  }, [docType, effectiveGroupId, gig, meta, clientForm, normalized, totals, allocatedNumero, savedInvoiceDocId, setAllocatedNumero, setSavedInvoiceDocId, setMeta]);

  const sigFlow = useDocumentSignatureFlow({
    groupId: effectiveGroupId,
    docType,
    sourceCollection: 'invoices',
    associationSettings,
    locale,
    t,
    setBusy: setSaving,
    onFeedback: showFeedback,
    prepareDocument: async ({ mode }) => {
      if (mode === 'existing') {
        const payload = buildPayload();
        return { sourceDocId: savedInvoiceDocId, pdfPayload: payload, signedFilename: `${filePrefix}_${payload.numero}_signe.pdf` };
      }
      const isReq = mode === 'request';
      const { docId, finalNumero, payload } = await persistDocument(
        isReq ? 'attente_signature' : 'envoye',
        isReq ? 'attente_signature' : 'signed'
      );
      return {
        sourceDocId: docId,
        pdfPayload: payload,
        docSummary: {
          title: `${finalNumero} — ${gig?.eventName || ''}`,
          reference: finalNumero,
          recipientName: clientForm.nom || '',
          amount: totals.totalTTC
        },
        signedFilename: `${filePrefix}_${finalNumero}_signe.pdf`
      };
    },
    onSignedReady: ({ pdfBase64, filename, payload, signedPdfPath }) => {
      setEmailDraft({ open: true, pdfBase64, filename, payload, signedPdfPath: signedPdfPath || '' });
    }
  });

  const handleSaveAndRegister = useCallback(async () => {
    setSaving(true);
    try {
      const { finalNumero, payload } = await persistDocument('envoye');
      const pdfDoc = await generateInvoicePDF(payload, associationSettings);
      const safeClient = (clientForm.nom || 'Client').replace(/[^a-zA-Z0-9]/g, '_');
      setEmailDraft({
        open: true,
        pdfBase64: pdfDoc.output('base64'),
        filename: `${filePrefix}_${finalNumero}_${safeClient}.pdf`,
        payload,
        signedPdfPath: ''
      });
    } catch (err) {
      console.error(`useBillingModalSignatureBridge (${docType}) - Erreur :`, err);
      showFeedback(t(errorKey, { message: err.message || '' }), 'error');
    } finally {
      setSaving(false);
    }
  }, [persistDocument, associationSettings, clientForm.nom, filePrefix, setEmailDraft, docType, showFeedback, t, errorKey, setSaving]);

  return { buildPayload, handleSaveAndRegister, sigFlow };
}
