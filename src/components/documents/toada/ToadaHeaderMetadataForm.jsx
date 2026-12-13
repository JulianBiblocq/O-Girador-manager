import React from 'react';
import { useTranslation } from '../../LanguageContext';
import { formatOfficialTonality } from '../../../utils/formatOfficialTonality';

/**
 * Sous-formulaire des métadonnées musicales d'en-tête pour une Toada :
 * Signature rythmique, Tempo (BPM verrouillé si lié à Sequenciador) et Tonalité de la troupe
 * verrouillée en lecture seule (pilotée par Sequenciador ou Cantador) (< 120 L utiles).
 */
export default function ToadaHeaderMetadataForm({
  signature = '4/4',
  onChangeSignature,
  bpmDefaut = '',
  onChangeBpm,
  tonaliteDefaut = '',
  onChangeTonalite: _onChangeTonalite,
  tonaliteChanteeOrigine = '',
  transpositionSemitones = undefined,
  cantadorToadaId = '',
  cantadorValidated = false,
  isLockedBySequenciador = false,
  officialBpm = null,
  officialTonality = null,
  lockedTonaliteDisplay = '',
  disabled = false
}) {
  const { t, locale } = useTranslation();
  const SIGNATURES = ['4/4', '2/4', '3/4', '6/8', '12/8'];

  const effectiveTonality = officialTonality || tonaliteDefaut || '';
  const formattedTonality = formatOfficialTonality(effectiveTonality, locale) || effectiveTonality;
  const hasShift = transpositionSemitones !== undefined && transpositionSemitones !== null && Number(transpositionSemitones) !== 0;
  const stBadge = hasShift ? `${Number(transpositionSemitones) > 0 ? '+' : ''}${Number(transpositionSemitones)} st` : '0 st';
  const shortOrig = tonaliteChanteeOrigine ? (String(tonaliteChanteeOrigine).split(/\s+/)[0] || tonaliteChanteeOrigine) : '';

  const computedDisplay = formattedTonality
    ? (shortOrig ? `🔒 ${formattedTonality} (${shortOrig} • ${stBadge})` : `🔒 ${formattedTonality}`)
    : (lockedTonaliteDisplay || '');

  const effectiveBpmValue = isLockedBySequenciador ? (officialBpm ?? bpmDefaut ?? '') : (bpmDefaut || '');
  const isSyncedFromCantador = Boolean(cantadorToadaId || cantadorValidated || tonaliteChanteeOrigine || effectiveTonality);
  const tonalityBadge = isLockedBySequenciador ? t('toada.lockedBySequenciadorBadge') : t('toada.lockedByCantadorBadge');
  const tonalityTooltip = isLockedBySequenciador
    ? t('toada.tonalityLockedBySequenciadorTooltip')
    : (isSyncedFromCantador ? t('toada.tonalityLockedByCantadorTooltip') : t('toada.tonalityLockedPlaceholder'));

  return (
    <div className="p-3 bg-cordel-bg-light/60 border border-encre-noire/20 rounded-[4px_6px_3px_5px] flex flex-col gap-2">
      <span className="text-[9.5px] uppercase font-black tracking-wider text-cordel-wood flex items-center gap-1.5">
        <span>🎼</span>
        <span>{t('toada.headerMetadataTitle') || 'En-tête Musical de la Toada'}</span>
      </span>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-bold uppercase tracking-wider text-cordel-master-dark">
            {t('toada.signature') || 'Signature'}
          </label>
          <select
            value={signature || '4/4'}
            onChange={(e) => onChangeSignature && onChangeSignature(e.target.value)}
            disabled={disabled}
            className="theme-input text-xs font-bold py-1 bg-white cursor-pointer"
          >
            {SIGNATURES.map((sig) => (
              <option key={sig} value={sig}>{sig}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-bold uppercase tracking-wider text-cordel-master-dark flex items-center justify-between gap-1">
            <span>{t('toada.bpm') || 'Tempo (BPM)'}</span>
            {isLockedBySequenciador && (
              <span className="text-[8.5px] text-amber-800 font-mono">{t('toada.lockedBySequenciadorBadge')}</span>
            )}
          </label>
          {isLockedBySequenciador ? (
            <input
              type="number"
              readOnly
              disabled
              value={effectiveBpmValue}
              title={t('toada.bpmLockedBySequenciadorTooltip')}
              className="theme-input text-xs font-bold py-1 bg-stone-100/90 text-cordel-wood border-cordel-wood/40 cursor-not-allowed select-none"
            />
          ) : (
            <input
              type="number"
              min="40"
              max="240"
              value={effectiveBpmValue}
              onChange={(e) => onChangeBpm && onChangeBpm(e.target.value ? parseInt(e.target.value, 10) : '')}
              disabled={disabled}
              placeholder={t('studioVaralUi.bpmPlaceholderExample')}
              className="theme-input text-xs font-bold py-1 bg-white"
            />
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[9px] font-bold uppercase tracking-wider text-cordel-master-dark flex items-center justify-between gap-1">
            <span>{t('toada.troupeTonalityLabel')}</span>
            <span className="text-[8.5px] text-amber-800 font-mono">{tonalityBadge}</span>
          </label>
          <input
            type="text"
            readOnly
            disabled
            value={computedDisplay}
            placeholder={t('toada.tonalityLockedPlaceholder')}
            title={tonalityTooltip}
            className="theme-input text-xs font-bold py-1 bg-stone-100/90 text-cordel-wood border-cordel-wood/40 cursor-not-allowed select-none"
          />
        </div>
      </div>
    </div>
  );
}
