import React, { useState, useEffect, useRef } from 'react';
import { collection, addDoc, doc, getDoc, updateDoc, serverTimestamp, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelButton from '../CordelButton';
import { downloadInvoicePDF, generateInvoicePDF } from '../../utils/invoicePdfGenerator';
import {
  allocateNextBillingNumber,
  previewNextBillingNumberLabel,
  computeBillingTotalsCents,
  normalizeBillingLines
} from '../../utils/billingSequenceService';
import { formatGigDate } from '../../utils/diffusionUtils';
import { useDiffusionMoney } from '../../hooks/useDiffusionMoney';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import { useTranslation } from '../LanguageContext';
import DiffusionModalShell from './DiffusionModalShell';
import BillingLinesEditor from './BillingLinesEditor';
import BillingClientFields from './BillingClientFields';
import BillingMetaFields from './BillingMetaFields';
import BillingTotalsBox from './BillingTotalsBox';
import EmailStatusBanner from './EmailStatusBanner';
import GigSendEmailModal from './GigSendEmailModal';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_LABEL_CLASS } from './diffusionUiTokens';

/**
 * Modale de génération de Facture officielle (Pôle Diffusion) : numéro `FAC-YYYY-0001` alloué une seule fois,
 * document `invoices` mis à jour sans doublon, calculs en centimes entiers et acompte / solde optionnels.
 */
export default function GigInvoiceGeneratorModal({
  isOpen,
  onClose,
  gig,
  groupId,
  associationSettings = {},
  onSuccess
}) {
  const { t, locale } = useTranslation();
  const money = useDiffusionMoney(associationSettings);
  const { feedback, showFeedback } = useFeedbackBanner(7000);
  const [clientForm, setClientForm] = useState({ nom: '', email: '', adresse: '', siret: '' });
  const [meta, setMeta] = useState({ numero: '', dateEmission: '', dateEcheance: '', acomptePct: 0, notes: '' });
  const [lignes, setLignes] = useState([{ id: '1', description: '', quantite: 1, prixUnitaire: 0 }]);
  const [savedInvoiceDocId, setSavedInvoiceDocId] = useState(null);
  const [allocatedNumero, setAllocatedNumero] = useState('');
  const [saving, setSaving] = useState(false);
  const [emailDraft, setEmailDraft] = useState({ open: false, pdfBase64: '', filename: '', payload: null });
  const hydratedSessionRef = useRef('');

  // Verrouillage de l'hydratation sur `${isOpen}:${gig?.id}` et garde `cancelled` sur la lecture asynchrone de l'événement lié
  useEffect(() => {
    if (!isOpen || !gig?.id) {
      hydratedSessionRef.current = '';
      return undefined;
    }
    const sessionKey = `${isOpen}:${gig.id}`;
    if (hydratedSessionRef.current === sessionKey) return undefined;
    hydratedSessionRef.current = sessionKey;

    let cancelled = false;
    const todayStr = new Date().toISOString().split('T')[0];
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    setClientForm({ nom: gig.organizer || '', email: gig.contactEmail || '', adresse: gig.location || '', siret: '' });
    setMeta({
      numero: gig.invoiceNumber || previewNextBillingNumberLabel('facture'),
      dateEmission: todayStr,
      dateEcheance: in30Days,
      acomptePct: Number(gig.acomptePct) || 0,
      notes: t('diffusion.invoice.defaultNotes')
    });
    setLignes([{
      id: '1',
      description: t('diffusion.invoice.defaultLine', {
        event: gig.eventName || t('diffusion.email.defaultEvent'),
        date: formatGigDate(gig.date, locale) || t('diffusion.invoice.dateAgreed')
      }),
      quantite: 1,
      prixUnitaire: parseFloat(gig.amount) || 0
    }]);
    setSavedInvoiceDocId(gig.invoiceId || null);
    setAllocatedNumero(gig.invoiceNumber || '');

    const fetchLinkedEventData = async () => {
      try {
        let evtData = null;
        if (gig.eventId) {
          const evtSnap = await getDoc(doc(db, 'events', gig.eventId));
          if (evtSnap.exists()) evtData = evtSnap.data();
        }
        const effectiveGroupId = groupId || gig.groupId || '';
        if (!evtData && effectiveGroupId) {
          const eventsRef = collection(db, 'events');
          const q1 = query(eventsRef, where('groupId', '==', effectiveGroupId), where('gigId', '==', gig.id));
          const snap1 = await getDocs(q1);
          if (!snap1.empty) {
            evtData = snap1.docs[0].data();
          } else {
            const q2 = query(eventsRef, where('groupId', '==', effectiveGroupId), where('createdFromGigId', '==', gig.id));
            const snap2 = await getDocs(q2);
            if (!snap2.empty) evtData = snap2.docs[0].data();
          }
        }
        if (!cancelled && evtData?.description && !gig.notes) {
          setMeta((prev) => ({ ...prev, notes: `${prev.notes}\n${t('diffusion.invoice.agendaLogistics', { text: evtData.description })}` }));
        }
      } catch (err) {
        console.warn('GigInvoiceGeneratorModal - Erreur de lecture événement lié :', err);
      }
    };
    fetchLinkedEventData();
    return () => { cancelled = true; };
  }, [gig, isOpen, groupId]);

  if (!isOpen || !gig) return null;

  const normalized = normalizeBillingLines(lignes);
  const totals = computeBillingTotalsCents(normalized, { acomptePct: meta.acomptePct });
  const effectiveGroupId = String(gig.groupId || groupId || associationSettings?.groupId || associationSettings?.id || '').trim();

  const handleLineChange = (id, field, value) => {
    setLignes((prev) => prev.map((line) => (line.id === id ? { ...line, [field]: value } : line)));
  };

  const buildPayload = (numero) => ({
    type: 'facture',
    numero: numero || allocatedNumero || meta.numero,
    dateEmission: meta.dateEmission,
    dateEcheance: meta.dateEcheance,
    client: { ...clientForm },
    lignes: normalized,
    montantHT: totals.totalHT,
    montantTTC: totals.totalTTC,
    acomptePct: Number(meta.acomptePct) || 0,
    acompteMontant: totals.acompteMontant,
    soldeMontant: totals.soldeMontant,
    notes: meta.notes
  });

  const handleSaveAndRegister = async () => {
    setSaving(true);
    try {
      let finalNumero = allocatedNumero;
      if (!finalNumero) {
        const alloc = await allocateNextBillingNumber(db, {
          groupId: effectiveGroupId,
          type: 'facture',
          year: Number(String(meta.dateEmission || '').slice(0, 4)) || new Date().getFullYear()
        });
        finalNumero = alloc.numero;
        setAllocatedNumero(finalNumero);
        setMeta((prev) => ({ ...prev, numero: finalNumero }));
      }

      const payload = buildPayload(finalNumero);
      const { client, dateEmission, dateEcheance, lignes: payloadLines, montantHT, montantTTC, acomptePct, acompteMontant, soldeMontant, notes } = payload;
      const invoiceDocData = {
        groupId: effectiveGroupId, type: 'facture', numero: finalNumero, gigId: gig.id, client, dateEmission, dateEcheance,
        statut: 'envoye', montantHT, montantTTC, acomptePct, acompteMontant, soldeMontant, lignes: payloadLines, notes, updatedAt: serverTimestamp()
      };

      let docId = savedInvoiceDocId;
      if (docId) {
        await updateDoc(doc(db, 'invoices', docId), invoiceDocData);
      } else {
        docId = (await addDoc(collection(db, 'invoices'), { ...invoiceDocData, createdAt: serverTimestamp() })).id;
        setSavedInvoiceDocId(docId);
      }
      payload.id = docId;

      await updateDoc(doc(db, 'gigs_pipeline', gig.id), {
        status: '5_facture_emise', invoiceNumber: finalNumero, invoiceId: docId, amount: totals.totalTTC,
        acomptePct, acompteMontant, soldeMontant, updatedAt: serverTimestamp()
      });

      const pdfDoc = await generateInvoicePDF(payload, associationSettings);
      const safeClient = (clientForm.nom || 'Client').replace(/[^a-zA-Z0-9]/g, '_');
      setEmailDraft({ open: true, pdfBase64: pdfDoc.output('base64'), filename: `Facture_${finalNumero}_${safeClient}.pdf`, payload });
    } catch (err) {
      console.error("GigInvoiceGeneratorModal - Erreur lors de l'émission :", err);
      showFeedback(t('diffusion.invoice.errorSave', { message: err.message || '' }), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <DiffusionModalShell
        icon="🧾"
        title={t('diffusion.invoice.modalTitle')}
        subtitle={`${t('diffusion.invoice.prestation')} : ${gig.eventName} (${formatGigDate(gig.date, locale)})`}
        maxWidth="max-w-3xl"
        onClose={onClose}
        closeDisabled={saving}
        footerStart={(
          <button type="button" onClick={() => downloadInvoicePDF(buildPayload(), associationSettings)} className="text-[11px] font-bold text-stone-600 hover:text-stone-900 underline cursor-pointer" title={t('diffusion.invoice.downloadHint')}>
            {t('diffusion.invoice.download')}
          </button>
        )}
        footerEnd={(
          <>
            <CordelButton type="button" variant="default" onClick={onClose} className="text-xs">{t('diffusion.common.cancel')}</CordelButton>
            <CordelButton type="button" variant="vert" onClick={handleSaveAndRegister} disabled={saving} className="text-xs font-extrabold">
              {saving ? t('diffusion.invoice.issuing') : t('diffusion.invoice.validate')}
            </CordelButton>
          </>
        )}
      >
        <EmailStatusBanner feedback={feedback} />
        <BillingMetaFields
          meta={meta}
          onChange={(key, value) => setMeta((prev) => ({ ...prev, [key]: value }))}
          numberLabel={t('diffusion.invoice.numberLabel')}
          dueLabel={t('diffusion.invoice.dueDate')}
        />
        <BillingClientFields client={clientForm} onChange={(key, value) => setClientForm((prev) => ({ ...prev, [key]: value }))} />
        <BillingLinesEditor
          lignes={lignes}
          onLineChange={handleLineChange}
          onAddLine={() => setLignes((prev) => [...prev, { id: String(Date.now()), description: '', quantite: 1, prixUnitaire: 0 }])}
          onRemoveLine={(id) => lignes.length > 1 && setLignes((prev) => prev.filter((line) => line.id !== id))}
          currencySymbol={money.symbol}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
          <div className="flex flex-col gap-1">
            <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.invoice.notesLabel')}</label>
            <textarea
              rows={3}
              value={meta.notes}
              onChange={(e) => setMeta((prev) => ({ ...prev, notes: e.target.value }))}
              className={`${DIFFUSION_INPUT_CLASS} leading-relaxed resize-none`}
            />
          </div>
          <BillingTotalsBox
            totals={totals}
            acomptePct={meta.acomptePct}
            onAcomptePctChange={(value) => setMeta((prev) => ({ ...prev, acomptePct: value }))}
            formatMoney={money.format}
            totalLabel={t('diffusion.invoice.totalLabel')}
          />
        </div>
      </DiffusionModalShell>

      <GigSendEmailModal
        isOpen={emailDraft.open}
        onClose={() => setEmailDraft((prev) => ({ ...prev, open: false }))}
        gig={gig}
        groupId={effectiveGroupId}
        invoicePayload={emailDraft.payload}
        associationSettings={associationSettings}
        pdfBase64={emailDraft.pdfBase64}
        pdfFilename={emailDraft.filename}
        onSendSuccess={() => {
          if (onSuccess) onSuccess(allocatedNumero || meta.numero);
          onClose();
        }}
      />
    </>
  );
}
