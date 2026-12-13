import React from 'react';
import EventTransportSelector from './EventTransportSelector';
import { useTranslation } from '../LanguageContext';
import { getCarpoolBulkyTerminology } from '../../utils/carpoolCascadeUtils';

/**
 * Bloc de sélection du mode de transport et de besoin de transport d'instrument volumineux au RSVP.
 * Adapte automatiquement le nom de l'instrument encombrant à l'univers culturel actif (FR / PT-BR).
 */
export default function EventRsvpTransportBlock({
  transport,
  saving,
  besoinTransportInstrument,
  setBesoinTransportInstrument,
  handleSave,
  status,
  universeId = 'maracatu',
  t
}) {
  const { t: contextT, locale } = useTranslation();
  const tr = typeof t === 'function' ? t : contextT;
  const bulkyTerm = getCarpoolBulkyTerminology(universeId, locale);

  return (
    <div className="flex flex-col gap-3.5 border-t border-dashed border-cordel-master-dark/20 pt-4 mt-2">
      <EventTransportSelector
        value={transport}
        onChange={(newTransport) => {
          handleSave(null, status, { transport: newTransport });
        }}
        disabled={saving}
      />

      {/* Option transport d'instrument encombrant (accessible même si autonome) */}
      <div className="flex flex-col gap-1">
        <label className="flex items-start gap-2.5 cursor-pointer select-none p-2.5 rounded border border-dashed border-cordel-master-dark/15 bg-cordel-bg-light/50 hover:bg-cordel-bg-light transition-colors">
          <input
            type="checkbox"
            checked={besoinTransportInstrument}
            onChange={(e) => {
              const checked = e.target.checked;
              setBesoinTransportInstrument(checked);
              handleSave(null, status, { besoinTransportInstrument: checked });
            }}
            disabled={saving}
            className="w-4 h-4 border border-encre-noire bg-white rounded mt-0.5 shrink-0 accent-cordel-wood"
          />
          <span className="text-[11px] font-bold text-encre-noire leading-snug">
            🥁 {tr('agenda.bulkyInstrumentNotice', { instrument: bulkyTerm.instrumentSingular }) || bulkyTerm.rsvpTransportNotice}
            <span className="block text-[9px] font-semibold text-cordel-master-dark/70 mt-0.5">
              {tr('agenda.bulkyInstrumentDesc', { instrument: bulkyTerm.instrumentSingular }) || bulkyTerm.rsvpTransportDesc}
            </span>
          </span>
        </label>
      </div>
    </div>
  );
}
