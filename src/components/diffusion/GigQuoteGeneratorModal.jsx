import React, { useState, useEffect, useRef } from 'react';
import { collection, addDoc, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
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

const LINE_TEMPLATES = {
  km: ['diffusion.quote.lineTravel', 1, 120],
  repas: ['diffusion.quote.lineMeals', 10, 15],
  hebergement: ['diffusion.quote.lineLodging', 1, 200]
};

/**
 * Modale de génération de Devis commercial pour le Pôle Diffusion.
 * Numéro `DEV-YYYY-0001` alloué atomiquement une seule fois par session ; ré-enregistrement idempotent du document.
 */
export default function GigQuoteGeneratorModal({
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

  // Verrouillage de l'hydratation sur `${isOpen}:${gig?.id}` : un onSnapshot ne réinitialise jamais la saisie en cours
  useEffect(() => {
    if (!isOpen || !gig?.id) {
      hydratedSessionRef.current = '';
      return;
    }
    const sessionKey = `${isOpen}:${gig.id}`;
    if (hydratedSessionRef.current === sessionKey) return;
    hydratedSessionRef.current = sessionKey;

    const today = new Date().toISOString().split('T')[0];
    const inThirtyDays = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const eventName = gig.eventName || '';
    setClientForm({ nom: gig.organizer || eventName || t('diffusion.email.defaultOrganizer'), email: gig.contactEmail || '', adresse: gig.location || '', siret: '' });
    setMeta({
      numero: previewNextBillingNumberLabel('devis'),
      dateEmission: today,
      dateEcheance: inThirtyDays,
      acomptePct: 0,
      notes: t('diffusion.quote.defaultNotes', {
        event: eventName,
        date: formatGigDate(gig.date, locale) || formatGigDate(today, locale),
        location: gig.location || t('diffusion.quote.locationTbd')
      })
    });
    setLignes([{ id: '1', description: t('diffusion.quote.defaultLine', { event: eventName }), quantite: 1, prixUnitaire: parseFloat(gig.amount) || 0 }]);
    setSavedInvoiceDocId(null);
    setAllocatedNumero('');
  }, [gig, isOpen]);

  if (!isOpen || !gig) return null;

  const normalized = normalizeBillingLines(lignes);
  const totals = computeBillingTotalsCents(normalized, { acomptePct: meta.acomptePct });
  const effectiveGroupId = String(gig.groupId || groupId || associationSettings?.groupId || associationSettings?.id || '').trim();

  const handleLineChange = (id, field, value) => {
    setLignes((prev) => prev.map((line) => (line.id === id ? { ...line, [field]: value } : line)));
  };

  const handleAddLine = (template = null) => {
    const [labelKey, quantite, prixUnitaire] = LINE_TEMPLATES[template] || ['diffusion.quote.lineExtra', 1, 0];
    setLignes((prev) => [...prev, { id: String(Date.now()), description: t(labelKey), quantite, prixUnitaire }]);
  };

  const handleRemoveLine = (id) => {
    if (lignes.length > 1) setLignes((prev) => prev.filter((line) => line.id !== id));
  };

  const buildPayload = (numero) => ({
    type: 'devis',
    numero: numero || allocatedNumero || meta.numero,
    client: { ...clientForm },
    dateEmission: meta.dateEmission,
    dateEcheance: meta.dateEcheance,
    statut: 'envoye',
    lignes: normalized,
    montantHT: totals.totalHT,
    montantTTC: totals.totalTTC,
    acomptePct: Number(meta.acomptePct) || 0,
    acompteMontant: totals.acompteMontant,
    soldeMontant: totals.soldeMontant,
    notes: meta.notes
  });

  // Enregistrement idempotent dans `invoices` : un seul numéro alloué, mise à jour du même document ensuite
  const handleSaveAndRegister = async () => {
    setSaving(true);
    try {
      let finalNumero = allocatedNumero;
      if (!finalNumero) {
        const alloc = await allocateNextBillingNumber(db, {
          groupId: effectiveGroupId,
          type: 'devis',
          year: Number(String(meta.dateEmission || '').slice(0, 4)) || new Date().getFullYear()
        });
        finalNumero = alloc.numero;
        setAllocatedNumero(finalNumero);
        setMeta((prev) => ({ ...prev, numero: finalNumero }));
      }

      const payload = buildPayload(finalNumero);
      const { client, dateEmission, dateEcheance, statut, lignes: payloadLines, montantHT, montantTTC, acomptePct, acompteMontant, soldeMontant, notes } = payload;
      const invoiceDocData = {
        groupId: effectiveGroupId, type: 'devis', numero: finalNumero, gigId: gig.id, client, dateEmission, dateEcheance,
        statut, lignes: payloadLines, montantHT, montantTTC, acomptePct, acompteMontant, soldeMontant, notes, updatedAt: serverTimestamp()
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
        status: '3_devis', quoteId: docId, quoteNumber: finalNumero, amount: totals.totalTTC, updatedAt: serverTimestamp()
      });

      const pdfDoc = await generateInvoicePDF(payload, associationSettings);
      const safeClient = (clientForm.nom || 'Client').replace(/[^a-zA-Z0-9]/g, '_');
      setEmailDraft({ open: true, pdfBase64: pdfDoc.output('base64'), filename: `Devis_${finalNumero}_${safeClient}.pdf`, payload });
    } catch (err) {
      console.error('GigQuoteGeneratorModal - Erreur enregistrement devis :', err);
      showFeedback(t('diffusion.quote.errorSave', { message: err.message || '' }), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <DiffusionModalShell
        icon="📋"
        title={t('diffusion.quote.modalTitle')}
        subtitle={`${t('diffusion.quote.dossier')} : ${gig.eventName} (${formatGigDate(gig.date, locale) || t('diffusion.quote.dateNotSet')})`}
        maxWidth="max-w-3xl"
        onClose={onClose}
        closeDisabled={saving}
        footerStart={(
          <button type="button" onClick={() => downloadInvoicePDF(buildPayload(), associationSettings)} className="text-[11px] font-bold text-stone-600 hover:text-stone-900 underline cursor-pointer" title={t('diffusion.quote.downloadHint')}>
            {t('diffusion.quote.download')}
          </button>
        )}
        footerEnd={(
          <>
            <CordelButton type="button" variant="default" onClick={onClose} className="text-xs">{t('diffusion.common.cancel')}</CordelButton>
            <CordelButton type="button" variant="vert" onClick={handleSaveAndRegister} disabled={saving} className="text-xs font-extrabold">
              {saving ? t('diffusion.quote.preparing') : t('diffusion.quote.validate')}
            </CordelButton>
          </>
        )}
      >
        <EmailStatusBanner feedback={feedback} />
        <BillingClientFields client={clientForm} onChange={(key, value) => setClientForm((prev) => ({ ...prev, [key]: value }))} />
        <BillingMetaFields
          meta={meta}
          onChange={(key, value) => setMeta((prev) => ({ ...prev, [key]: value }))}
          numberLabel={t('diffusion.quote.numberLabel')}
          dueLabel={t('diffusion.quote.validUntil')}
        />
        <BillingLinesEditor lignes={lignes} onLineChange={handleLineChange} onAddLine={handleAddLine} onRemoveLine={handleRemoveLine} showTemplates currencySymbol={money.symbol} />
        <BillingTotalsBox
          totals={totals}
          acomptePct={meta.acomptePct}
          onAcomptePctChange={(value) => setMeta((prev) => ({ ...prev, acomptePct: value }))}
          formatMoney={money.format}
          totalLabel={t('diffusion.quote.totalLabel')}
        />
        <div className="flex flex-col gap-1">
          <label className={DIFFUSION_LABEL_CLASS}>{t('diffusion.quote.notesLabel')}</label>
          <textarea
            rows={2}
            value={meta.notes}
            onChange={(e) => setMeta((prev) => ({ ...prev, notes: e.target.value }))}
            placeholder={t('diffusion.quote.notesPlaceholder')}
            className={`${DIFFUSION_INPUT_CLASS} leading-relaxed resize-none`}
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
