import React, { useState } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { XiloClose } from '../XiloIcons';
import { useTranslation } from '../LanguageContext';
import { buildHelloAssoWebhookUrl } from '../../utils/helloAssoUtils';
import { isDemoMode } from '../../demo/demoManager';
import { getCurrencySymbol } from '../../utils/treasuryMathUtils';
import { useAutoClearFlag } from '../../hooks/useFeedbackBanner';

/**
 * Bloc de configuration des cotisations, options et webhook HelloAsso.
 * Composant de trésorerie dédié à la gestion financière des adhésions.
 */
export default function CotisationsBlock({
  formData = {},
  handleChange,
  saving,
  groupId,
  handleSaveHelloAssoKey,
  onSaveAll
}) {
  const { t } = useTranslation();
  const {
    lienPaiementExterne = '',
    instructionsPaiement = '',
    helloAssoSignatureKey = ''
  } = formData;

  const currencySymbol = getCurrencySymbol(formData);

  const montantCautionDefaut = formData.montantCautionDefaut !== undefined && formData.montantCautionDefaut !== null && formData.montantCautionDefaut !== ''
    ? formData.montantCautionDefaut
    : (formData.cautionInstrumentDefault ?? formData.cautionParDefaut ?? 150);

  const montantAdhesion = formData.montantAdhesion !== undefined && formData.montantAdhesion !== null && formData.montantAdhesion !== ''
    ? formData.montantAdhesion
    : (formData.adhesionAmount ?? 0);

  const optionsCotisation = Array.isArray(formData.optionsCotisation) && formData.optionsCotisation.length > 0
    ? formData.optionsCotisation
    : (Array.isArray(formData.cotisationOptions) ? formData.cotisationOptions : []);

  const [copySuccess, triggerCopySuccess] = useAutoClearFlag(2000);
  const [showSimulator, setShowSimulator] = useState(false);
  const [simEmail, setSimEmail] = useState('');
  const [simStatus, setSimStatus] = useState('');

  const webhookUrl = buildHelloAssoWebhookUrl(groupId);

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(webhookUrl)
      .then(() => triggerCopySuccess(true))
      .catch((err) => console.error('Erreur de copie :', err));
  };

  const handleSimulateWebhook = async (e) => {
    e.preventDefault();
    if (!simEmail.trim()) return;

    // En Mode Démo : simulation 100 % locale sans aucun appel réseau HTTP réel
    if (isDemoMode()) {
      setSimStatus(`✅ ${t('treasury.cotBlockSimDemoSuccess', { email: simEmail.trim() })}`);
      return;
    }

    setSimStatus(t('treasury.cotBlockSimSending'));
    const payload = {
      eventType: 'Order',
      data: {
        id: 'TEST_SIMULATOR_' + Date.now(),
        payer: { email: simEmail.trim() },
        amount: { total: Math.round((Number(montantAdhesion) || 30) * 100) }
      }
    };

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (helloAssoSignatureKey) headers['X-HelloAsso-Key'] = helloAssoSignatureKey;
      const res = await fetch(webhookUrl, { method: 'POST', headers, body: JSON.stringify(payload) });
      setSimStatus(res.ok
        ? `✅ ${t('treasury.cotBlockSimSuccess')}`
        : `❌ ${t('treasury.cotBlockSimServerError', { status: res.status })}`);
    } catch (err) {
      setSimStatus(`❌ ${t('treasury.cotBlockSimNetworkError', { error: err.message })}`);
    }
  };

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
      <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-3">
        🪙 {t('treasury.cotBlockTitle')}
      </h3>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1 text-left">
            <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
              {t('treasury.cotBlockBaseLabel', { symbol: currencySymbol })}
            </label>
            <input
              type="number"
              min="0"
              value={montantAdhesion}
              onChange={(e) => {
                const val = e.target.value === '' ? '' : (parseFloat(e.target.value) || 0);
                handleChange('montantAdhesion', val);
                handleChange('adhesionAmount', val);
              }}
              placeholder="10"
              className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full"
            />
          </div>

          <div className="flex flex-col gap-1 text-left">
            <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
              {t('treasury.cotBlockCautionLabel', { symbol: currencySymbol })}
            </label>
            <input
              type="number"
              min="0"
              value={montantCautionDefaut}
              onChange={(e) => {
                const val = e.target.value === '' ? '' : (parseFloat(e.target.value) || 0);
                handleChange('montantCautionDefaut', val);
                handleChange('cautionInstrumentDefault', val);
              }}
              placeholder="0"
              className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 mt-2 text-left">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cordel-master-dark">
            {t('treasury.cotBlockOptionsTitle')}
          </span>

          {optionsCotisation.map((opt, idx) => (
            <div key={opt.id || idx} className="flex gap-2 items-center bg-white/40 dark:bg-black/10 p-2 rounded border border-dashed border-cordel-master-dark/15">
              <input
                type="text"
                value={opt.nom ?? opt.label ?? ''}
                onChange={(e) => {
                  const updated = [...optionsCotisation];
                  updated[idx] = { ...updated[idx], nom: e.target.value, label: e.target.value };
                  handleChange('optionsCotisation', updated);
                  handleChange('cotisationOptions', updated);
                }}
                placeholder={t('treasury.cotBlockOptionPlaceholder')}
                className="theme-input text-xs font-bold py-1 bg-cordel-bg-light flex-1"
              />
              <input
                type="number"
                min="0"
                value={opt.montant ?? opt.amount ?? ''}
                onChange={(e) => {
                  const updated = [...optionsCotisation];
                  const val = e.target.value === '' ? '' : (parseFloat(e.target.value) || 0);
                  updated[idx] = { ...updated[idx], montant: val, amount: val };
                  handleChange('optionsCotisation', updated);
                  handleChange('cotisationOptions', updated);
                }}
                placeholder={t('treasury.cotBlockAmountPlaceholder')}
                className="theme-input text-xs font-bold py-1 bg-cordel-bg-light w-20"
              />
              <button
                type="button"
                onClick={() => {
                  const filtered = optionsCotisation.filter((_, i) => i !== idx);
                  handleChange('optionsCotisation', filtered);
                  handleChange('cotisationOptions', filtered);
                }}
                className="text-[var(--finance-negative-text)] hover:opacity-80 font-bold px-2 text-xs cursor-pointer select-none"
                title={t('common.delete')}
              >
                ✕
              </button>
            </div>
          ))}

          <div className="flex justify-start mt-1">
            <CordelButton
              type="button"
              variant="ocre"
              onClick={() => {
                const newOpt = {
                  id: `cot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                  nom: '',
                  label: '',
                  montant: 0,
                  amount: 0
                };
                handleChange('optionsCotisation', [...optionsCotisation, newOpt]);
                handleChange('cotisationOptions', [...optionsCotisation, newOpt]);
              }}
              className="text-[9px] py-1 px-2.5 uppercase font-bold tracking-wider"
            >
              {t('treasury.cotBlockAddOptionBtn')}
            </CordelButton>
          </div>
        </div>

        <div className="flex flex-col gap-1 text-left">
          <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
            {t('treasury.cotBlockExternalLinkLabel')}
          </label>
          <input
            type="url"
            value={lienPaiementExterne || formData.helloAssoLink || ''}
            onChange={(e) => {
              handleChange('lienPaiementExterne', e.target.value || '');
              handleChange('helloAssoLink', e.target.value || '');
            }}
            placeholder="https://helloasso.com/associations/..."
            className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full"
          />
        </div>

        <div className="flex flex-col gap-1 text-left">
          <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
            {t('treasury.cotBlockInstructionsLabel')}
          </label>
          <textarea
            rows={4}
            value={instructionsPaiement}
            onChange={(e) => handleChange('instructionsPaiement', e.target.value || '')}
            placeholder={t('treasury.cotBlockInstructionsPlaceholder')}
            className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full resize-y min-h-[80px]"
          />
        </div>

        {onSaveAll && (
          <div className="flex justify-end pt-2 pb-1 border-b border-dashed border-cordel-master-dark/15">
            <CordelButton
              type="button"
              variant="vert"
              useExtremeBorder={true}
              disabled={saving}
              onClick={onSaveAll}
              className="px-5 py-2 uppercase font-black tracking-wider text-[11px] shadow-[2px_2px_0px_0px_var(--theme-border)] flex items-center gap-1.5 cursor-pointer"
            >
              {saving ? `⏳ ${t('treasury.btnSavingEllipsis')}` : `💾 ${t('treasury.cotBlockSaveAllBtn')}`}
            </CordelButton>
          </div>
        )}

        <div className="flex flex-col gap-3 text-left border-t border-dashed border-cordel-master-dark/15 pt-3 mt-1">
          <label className="text-[10px] uppercase font-black tracking-widest text-cordel-wood">
            🔗 {t('treasury.cotBlockHelloAssoTitle')}
          </label>

          <div className="bg-[var(--cordel-card-bg)] border border-cordel-wood/35 p-3.5 rounded-[4px] text-[10px] font-bold flex flex-col gap-2.5 leading-relaxed text-[var(--theme-text)] shadow-[1px_1px_0px_0px_rgba(0,0,0,0.05)]">
            <p className="font-black text-cordel-wood border-b border-dashed border-cordel-wood/20 pb-1.5 mb-0.5 uppercase tracking-wide">
              {t('treasury.cotBlockGuideTitle')}
            </p>

            <div>
              <span className="text-[9px] font-black uppercase text-cordel-wood">{t('treasury.cotBlockStepPrefix', { num: 1 })}</span> {t('treasury.cotBlockStep1')}
              <div className="flex gap-2 items-center mt-1.5 bg-[var(--theme-bg)] p-1.5 rounded border border-encre-noire/15">
                <code className="text-[8px] font-mono select-all truncate flex-1 leading-none text-[var(--theme-text)]">
                  {webhookUrl}
                </code>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="text-[8px] font-black uppercase tracking-wider bg-cordel-wood text-cordel-bg-light px-2.5 py-1 rounded border border-[var(--theme-border)] shadow-[0.5px_0.5px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:bg-opacity-95 cursor-pointer select-none"
                >
                  {copySuccess ? t('treasury.cotBlockCopiedBtn') : t('treasury.cotBlockCopyBtn')}
                </button>
              </div>
            </div>

            <div>
              <span className="text-[9px] font-black uppercase text-cordel-wood">{t('treasury.cotBlockStepPrefix', { num: 2 })}</span> {t('treasury.cotBlockStep2')}
            </div>

            <div>
              <span className="text-[9px] font-black uppercase text-cordel-wood">{t('treasury.cotBlockStepPrefix', { num: 3 })}</span> {t('treasury.cotBlockStep3')}
            </div>

            <div>
              <span className="text-[9px] font-black uppercase text-cordel-wood">{t('treasury.cotBlockStepPrefix', { num: 4 })}</span> {t('treasury.cotBlockStep4')}
            </div>
          </div>

          <div className="flex flex-col gap-1.5 mt-1">
            <label className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
              {t('treasury.cotBlockSecretKeyLabel')}
            </label>
            <div className="flex gap-2 items-center">
              <input
                type="password"
                value={helloAssoSignatureKey}
                onChange={(e) => handleChange('helloAssoSignatureKey', e.target.value || '')}
                placeholder={t('treasury.cotBlockSecretKeyPlaceholder')}
                className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light flex-1"
              />
              <button
                type="button"
                onClick={handleSaveHelloAssoKey}
                disabled={saving}
                className="text-[9px] font-black uppercase tracking-wider bg-[var(--cordel-bg)] text-[var(--theme-text)] px-3 py-1.5 rounded-[4px_6px_3px_5px] border-2 border-[var(--theme-border)] shadow-[2px_2px_0px_0px_var(--theme-border)] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:opacity-90 cursor-pointer select-none disabled:opacity-50 h-full flex items-center justify-center min-h-[32px]"
              >
                {t('treasury.cotBlockSaveKeyBtn')}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-dashed border-cordel-master-dark/15 flex justify-center">
          <CordelButton
            variant="default"
            type="button"
            onClick={() => setShowSimulator(true)}
            className="text-[10px] font-bold px-4 py-1.5 border-dashed"
          >
            🧪 {t('treasury.cotBlockTestWebhookBtn')}
          </CordelButton>
        </div>
      </div>

      {showSimulator && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <CordelCard variant="default" className="w-full max-w-sm p-5 flex flex-col gap-4 relative bg-[var(--cordel-bg)] shadow-2xl">
            <button
              type="button"
              onClick={() => {
                setShowSimulator(false);
                setSimStatus('');
              }}
              className="absolute top-3 right-3 p-1 text-cordel-master-dark hover:text-cordel-wood"
            >
              <XiloClose size={12} />
            </button>

            <h3 className="text-sm font-extrabold text-cordel-wood uppercase tracking-wider leading-tight">
              🧪 {t('treasury.cotBlockSimTitle')}
            </h3>

            <p className="text-[10px] text-cordel-master-dark opacity-90 leading-relaxed">
              {t('treasury.cotBlockSimDesc')}
            </p>

            <form onSubmit={handleSimulateWebhook} className="flex flex-col gap-3 mt-2">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold uppercase text-encre-noire">
                  {t('treasury.cotBlockSimEmailLabel')}
                </label>
                <input
                  type="email"
                  value={simEmail}
                  onChange={(e) => setSimEmail(e.target.value)}
                  className="theme-input text-xs py-1.5"
                  placeholder="membre@email.com"
                  required
                />
                <span className="text-[8px] italic opacity-60">
                  {t('treasury.cotBlockSimEmailHint')}
                </span>
              </div>

              {simStatus && (
                <div className={`p-2 text-[9px] rounded font-bold ${simStatus.includes('✅') ? 'bg-[var(--finance-positive-bg)] text-[var(--finance-positive-text)] border border-[var(--finance-positive-border)]' : 'bg-[var(--color-cordel-ocre)]/20 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)]/30'}`}>
                  {simStatus}
                </div>
              )}

              <CordelButton
                type="submit"
                variant="vert"
                useExtremeBorder={true}
                className="w-full text-xs font-bold mt-2"
              >
                {t('treasury.cotBlockSimSendBtn')}
              </CordelButton>
            </form>
          </CordelCard>
        </div>
      )}
    </CordelCard>
  );
}
