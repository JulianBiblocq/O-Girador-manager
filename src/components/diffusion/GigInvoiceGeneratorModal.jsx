import React, { useState, useEffect, useRef } from 'react';
import CordelButton from '../CordelButton';
import { downloadInvoicePDF } from '../../utils/invoicePdfGenerator';
import { previewNextBillingNumberLabel, computeBillingTotalsCents, normalizeBillingLines } from '../../utils/billingSequenceService';
import { useBillingModalSignatureBridge, fetchLinkedGigEventDescription, fetchExistingBillingDoc } from '../../hooks/useBillingModalSignatureBridge';
import { useGigDocumentsSignatureState } from '../../hooks/useGigDocumentsSignatureState';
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
import DocumentSignatureActionsBar from '../signatures/DocumentSignatureActionsBar';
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

    if (gig.invoiceId) {
      fetchExistingBillingDoc(gig.invoiceId).then((existing) => {
        if (cancelled || !existing) return;
        if (existing.numero) setAllocatedNumero(existing.numero);
        if (existing.client) setClientForm((prev) => ({ ...prev, ...existing.client }));
        setMeta((prev) => ({
          ...prev,
          numero: existing.numero || prev.numero,
          dateEmission: existing.dateEmission || prev.dateEmission,
          dateEcheance: existing.dateEcheance || prev.dateEcheance,
          acomptePct: Number(existing.acomptePct) || 0,
          notes: existing.notes ?? prev.notes
        }));
        if (Array.isArray(existing.lignes) && existing.lignes.length > 0) setLignes(existing.lignes);
      });
    }

    fetchLinkedGigEventDescription(gig, groupId || gig.groupId || '').then((desc) => {
      if (!cancelled && desc && !gig.notes) {
        setMeta((prev) => ({ ...prev, notes: `${prev.notes}\n${t('diffusion.invoice.agendaLogistics', { text: desc })}` }));
      }
    });
    return () => { cancelled = true; };
  }, [gig, isOpen, groupId]);

  const normalized = normalizeBillingLines(lignes);
  const totals = computeBillingTotalsCents(normalized, { acomptePct: meta.acomptePct });
  const effectiveGroupId = String(gig?.groupId || groupId || associationSettings?.groupId || associationSettings?.id || '').trim();
  const { docsState } = useGigDocumentsSignatureState({ groupId: effectiveGroupId, gig, enabled: isOpen });

  const { buildPayload, handleSaveAndRegister, sigFlow } = useBillingModalSignatureBridge({
    docType: 'facture', effectiveGroupId, gig, meta, setMeta, clientForm, normalized, totals,
    allocatedNumero, setAllocatedNumero, savedInvoiceDocId, setSavedInvoiceDocId,
    associationSettings, locale, t, setSaving, showFeedback, setEmailDraft
  });

  if (!isOpen || !gig) return null;

  const handleLineChange = (id, field, value) => {
    setLignes((prev) => prev.map((line) => (line.id === id ? { ...line, [field]: value } : line)));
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
        <DocumentSignatureActionsBar
          groupId={effectiveGroupId}
          docType="facture"
          associationSettings={associationSettings}
          existingSignedPdfPath={docsState.facture.signedPdfPath}
          existingSignedFilename={`Facture_${allocatedNumero || meta.numero}_signe.pdf`}
          existingSignatureStatus={docsState.facture.signatureStatus}
          disabled={saving}
          onRequestSignature={sigFlow.handleRequestSignature}
          onSelfSign={sigFlow.handleSelfSign}
          onExportUnsigned={() => downloadInvoicePDF(buildPayload(), associationSettings)}
          onUseExistingSignedPdf={sigFlow.handleUseExistingSigned}
          onNotify={showFeedback}
        />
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
        signedPdfPath={emailDraft.signedPdfPath || ''}
        onSendSuccess={() => {
          if (onSuccess) onSuccess(allocatedNumero || meta.numero);
          onClose();
        }}
      />
    </>
  );
}
