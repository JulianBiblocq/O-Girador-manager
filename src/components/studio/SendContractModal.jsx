import React, { useState, useEffect } from 'react';
import { useTranslation } from '../LanguageContext';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import CordelButton from '../CordelButton';
import useModalEscape from '../../hooks/useModalEscape';

/**
 * Composant Modale pour l'envoi d'un contrat ou devis transactionnel via Brevo.
 * Permet aux administrateurs de vérifier et saisir l'email de l'organisateur, le cachet, 
 * la date et de transmettre les variables dynamiques à l'API Brevo.
 *
 * @param {Object} props
 * @param {boolean} props.isOpen - Contrôle de la visibilité de la modale
 * @param {Function} props.onClose - Callback de fermeture de la modale
 * @param {Object} props.event - Objet événement sélectionné (optionnel)
 * @param {string} props.groupId - Identifiant de l'association
 */
export default function SendContractModal({ isOpen, onClose, event, groupId }) {
  const { t } = useTranslation();
  // État unifié des champs du formulaire (évite la duplication de 8 setters)
  const buildInitialForm = (ev) => ({
    recipientEmail: ev?.contactEmail || ev?.organisateurEmail || '',
    recipientName: ev?.organisateurNom || ev?.organisateur || '',
    eventName: ev?.titre || ev?.nom || '',
    eventDate: ev?.date || '',
    cachet: ev?.cachet || ev?.prix || '',
    contractPdfUrl: ev?.contractPdfUrl || ev?.devisUrl || '',
    customNotes: '',
    templateId: ''
  });
  const [form, setForm] = useState(() => buildInitialForm(event));
  const [sending, setSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    if (event) setForm(buildInitialForm(event));
  }, [event]);

  useModalEscape(isOpen, onClose, sending);
  if (!isOpen) return null;

  const handleSubmitSend = async (e) => {
    e.preventDefault();
    if (!form.recipientEmail.trim()) {
      setStatusMessage({ type: 'error', text: t('studio.communication.veuillezRenseignerEmailDestinataire', { defaultValue: "Veuillez renseigner une adresse e-mail valide pour le destinataire." }) });
      return;
    }

    setSending(true);
    setStatusMessage(null);

    try {
      if (isDemoMode()) {
        setStatusMessage({ type: 'success', text: `✓ Envoi simulé en Mode Démo pour ${form.recipientEmail} (aucun e-mail réel envoyé).` });
        setTimeout(() => { onClose(); setStatusMessage(null); }, 1800);
        return;
      }

      const sendContractEmailFn = httpsCallable(functions, 'sendContractEmail');
      const response = await sendContractEmailFn({
        recipientEmail: form.recipientEmail.trim(),
        recipientName: form.recipientName.trim(),
        eventName: form.eventName.trim(),
        eventDate: form.eventDate.trim(),
        cachet: form.cachet.trim(),
        contractPdfUrl: form.contractPdfUrl.trim(),
        customNotes: form.customNotes.trim(),
        templateId: form.templateId.trim() || null,
        groupId: groupId || event?.groupId || ''
      });

      if (response.data?.success) {
        setStatusMessage({ type: 'success', text: response.data.message || `✓ Contrat envoyé avec succès à ${form.recipientEmail} !` });
        setTimeout(() => { onClose(); setStatusMessage(null); }, 2500);
      }
    } catch (err) {
      console.error("SendContractModal - Erreur d'envoi du contrat Brevo :", err);
      setStatusMessage({ type: 'error', text: err.message || "Erreur lors de l'envoi de l'email transactionnel Brevo." });
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none outline-none animate-fade-in"
    >
      <div className="relative w-full max-w-xl max-h-[90dvh] flex flex-col rounded-lg bg-[var(--theme-bg)] border-2 border-cordel-master-dark/40 shadow-2xl overflow-hidden text-left mt-2 sm:mt-0">
        {/* 1. Header (Fixe) */}
        <div className="shrink-0 p-4 border-b-2 border-dashed border-cordel-master-dark/30 flex items-start justify-between gap-3 bg-[var(--theme-bg)]">
          <div className="flex-1 min-w-0 pr-2">
            <h3 className="text-sm font-extrabold tracking-widest text-cordel-wood uppercase flex items-center gap-2">
            <span>{t('studio.communication.envoyerUnContratBrevo')}</span>
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -mt-2 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer shrink-0 select-none touch-manipulation disabled:opacity-50"
            title={t('common.close', 'Fermer')}
            aria-label={t('common.close', 'Fermer')}
          >
            <span className="text-xl font-black leading-none pointer-events-none">✕</span>
          </button>
        </div>

        {/* Form Wrapper */}
        <form onSubmit={handleSubmitSend} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* 2. Body (Défilable verticalement) */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
            {/* Message de notification d'état */}
            {statusMessage && (
              <div className={`p-3 rounded border-2 text-xs font-bold flex items-center gap-2 ${
                statusMessage.type === 'success' 
                  ? 'bg-emerald-50 border-emerald-700 text-emerald-900' 
                  : 'bg-red-50 border-red-700 text-red-900'
              }`}>
                <span>{statusMessage.type === 'success' ? '✅' : '🚨'}</span>
                <span>{statusMessage.text}</span>
              </div>
            )}

            {/* Destinataire : Email & Nom */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-encre-noire/80">
                  {t('studio.communication.eMailDestinataire')} <span className="text-red-700">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={form.recipientEmail}
                  onChange={(e) => setField('recipientEmail', e.target.value)}
                  disabled={sending}
                  placeholder={t('studioVaralUi.organizerEmailPlaceholder')}
                  className="text-xs px-3 py-2 border border-encre-noire/30 rounded bg-white font-mono"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-encre-noire/80">
                  {t('studio.communication.nomOrganisateurStructure')}
                </label>
                <input
                  type="text"
                  value={form.recipientName}
                  onChange={(e) => setField('recipientName', e.target.value)}
                  disabled={sending}
                  placeholder={t('studio.communication.mairieDeMaracatuFestivalX')}
                  className="text-xs px-3 py-2 border border-encre-noire/30 rounded bg-white"
                />
              </div>
            </div>

            {/* Événement & Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-encre-noire/80">
                  {t('studio.communication.nomDeLEvenement')}
                </label>
                <input
                  type="text"
                  value={form.eventName}
                  onChange={(e) => setField('eventName', e.target.value)}
                  disabled={sending}
                  placeholder={t('studio.communication.prestationCarnaval2026')}
                  className="text-xs px-3 py-2 border border-encre-noire/30 rounded bg-white"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-encre-noire/80">
                  {t('studio.communication.dateDeLaPrestation')}
                </label>
                <input
                  type="text"
                  value={form.eventDate}
                  onChange={(e) => setField('eventDate', e.target.value)}
                  disabled={sending}
                  placeholder={t('studio.communication.samedi15Aout2026')}
                  className="text-xs px-3 py-2 border border-encre-noire/30 rounded bg-white"
                />
              </div>
            </div>

            {/* Montant Cachet & Lien Contrat PDF */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-encre-noire/80">
                  {t('studio.communication.montantDuCachet')}
                </label>
                <input
                  type="text"
                  value={form.cachet}
                  onChange={(e) => setField('cachet', e.target.value)}
                  disabled={sending}
                  placeholder={t('studio.communication.1200Net')}
                  className="text-xs px-3 py-2 border border-encre-noire/30 rounded bg-white"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-encre-noire/80">
                  {t('studio.communication.lienDuContratPdfOptionnel')}
                </label>
                <input
                  type="url"
                  value={form.contractPdfUrl}
                  onChange={(e) => setField('contractPdfUrl', e.target.value)}
                  disabled={sending}
                  placeholder="https://.../contrat-signe.pdf"
                  className="text-xs px-3 py-2 border border-encre-noire/30 rounded bg-white font-mono"
                />
              </div>
            </div>

            {/* Template ID Brevo (Optionnel) */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-encre-noire/80 flex items-center justify-between">
                <span>{t('studio.communication.templateIdBrevoOptionnel')}</span>
                <span className="text-[9px] text-stone-500 font-normal">{t('studio.communication.laissezVidePourUtiliserLe')}</span>
              </label>
              <input
                type="text"
                value={form.templateId}
                onChange={(e) => setField('templateId', e.target.value)}
                disabled={sending}
                placeholder={t('studio.communication.ex12IdDuTemplate')}
                className="text-xs px-3 py-2 border border-encre-noire/30 rounded bg-white font-mono"
              />
            </div>

            {/* Note Particulière / Message d'accompagnement */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-encre-noire/80">
                {t('studio.communication.messageDAccompagnementNotes')}
              </label>
              <textarea
                rows={3}
                value={form.customNotes}
                onChange={(e) => setField('customNotes', e.target.value)}
                disabled={sending}
                placeholder={t('studio.communication.merciDeNousRetournerUn')}
                className="text-xs px-3 py-2 border border-encre-noire/30 rounded bg-white leading-relaxed resize-none"
              />
            </div>
          </div>

          {/* 3. Footer (Fixe en bas) */}
          <div className="shrink-0 p-4 border-t-2 border-dashed border-cordel-master-dark/20 flex items-center justify-end gap-3 bg-[var(--theme-bg)] pb-[max(env(safe-area-inset-bottom),1rem)]">
            <CordelButton
              type="button"
              variant="default"
              onClick={onClose}
              disabled={sending}
              className="text-xs px-4 py-2 shrink-0"
            >
              {t('studio.communication.annuler')}
            </CordelButton>

            <CordelButton
              type="submit"
              variant="vert"
              disabled={sending}
              className="text-xs px-5 py-2 font-bold uppercase tracking-wider flex items-center gap-2 shrink-0"
            >
              <span>{sending ? t('studio.communication.envoiEnCours') : t('studio.communication.validerEnvoyerViaBrevo')}</span>
            </CordelButton>
          </div>
        </form>
      </div>
    </div>
  );
}
