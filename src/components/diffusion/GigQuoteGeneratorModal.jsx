import React, { useState, useEffect, useRef } from 'react';
import CordelButton from '../CordelButton';
import { downloadInvoicePDF } from '../../utils/invoicePdfGenerator';
import { previewNextBillingNumberLabel, computeBillingTotalsCents, normalizeBillingLines } from '../../utils/billingSequenceService';
import { useBillingModalSignatureBridge, fetchExistingBillingDoc } from '../../hooks/useBillingModalSignatureBridge';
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
import GigPricingMemoryBanner from './GigPricingMemoryBanner';
import EmailStatusBanner from './EmailStatusBanner';
import GigSendEmailModal from './GigSendEmailModal';
import DocumentSignatureActionsBar from '../signatures/DocumentSignatureActionsBar';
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
      return undefined;
    }
    const sessionKey = `${isOpen}:${gig.id}`;
    if (hydratedSessionRef.current === sessionKey) return undefined;
    hydratedSessionRef.current = sessionKey;

    let cancelled = false;
    const today = new Date().toISOString().split('T')[0];
    const inThirtyDays = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const eventName = gig.eventName || '';
    setClientForm({ nom: gig.organizer || eventName || t('diffusion.email.defaultOrganizer'), email: gig.contactEmail || '', adresse: gig.location || '', siret: '' });
    setMeta({
      numero: gig.quoteNumber || previewNextBillingNumberLabel('devis'),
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
    setSavedInvoiceDocId(gig.quoteId || null);
    setAllocatedNumero(gig.quoteNumber || '');

    if (gig.quoteId) {
      fetchExistingBillingDoc(gig.quoteId).then((existing) => {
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
    return () => { cancelled = true; };
  }, [gig, isOpen]);

  const normalized = normalizeBillingLines(lignes);
  const totals = computeBillingTotalsCents(normalized, { acomptePct: meta.acomptePct });
  const effectiveGroupId = String(gig?.groupId || groupId || associationSettings?.groupId || associationSettings?.id || '').trim();
  const { docsState } = useGigDocumentsSignatureState({ groupId: effectiveGroupId, gig, enabled: isOpen });

  const { buildPayload, handleSaveAndRegister, sigFlow } = useBillingModalSignatureBridge({
    docType: 'devis', effectiveGroupId, gig, meta, setMeta, clientForm, normalized, totals,
    allocatedNumero, setAllocatedNumero, savedInvoiceDocId, setSavedInvoiceDocId,
    associationSettings, locale, t, setSaving, showFeedback, setEmailDraft
  });

  if (!isOpen || !gig) return null;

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

  const handleApplyLastTarif = (amount) => {
    const rounded = Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(rounded) || rounded <= 0) return;
    setLignes((prev) => prev.map((line, idx) => (idx === 0 ? { ...line, prixUnitaire: rounded } : line)));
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
        <GigPricingMemoryBanner
          gig={gig}
          groupId={effectiveGroupId}
          associationSettings={associationSettings}
          onApplyLastTarif={handleApplyLastTarif}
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
        <DocumentSignatureActionsBar
          groupId={effectiveGroupId}
          docType="devis"
          associationSettings={associationSettings}
          existingSignedPdfPath={docsState.devis.signedPdfPath}
          existingSignedFilename={`Devis_${allocatedNumero || meta.numero}_signe.pdf`}
          existingSignatureStatus={docsState.devis.signatureStatus}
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
