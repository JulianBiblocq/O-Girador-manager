/**
 * SongOfficialMetaBadge.jsx
 * Badge officiel Varal (`♩ BPM • Tonalité`) affiché en haut de la fiche de chant
 * et lors de l'impression, sans requête Firestore redondante par carte (< 60 lignes).
 */
import React from 'react';
import { useTranslation } from '../LanguageContext';
import { buildSongOfficialMetaBadgeModel } from '../../utils/formatOfficialTonality';

export default function SongOfficialMetaBadge({
  song,
  piece = null,
  presetsById = null,
  presetsList = null,
  cantadorPacks = null,
  isPrintVersion = false
}) {
  const { t, locale } = useTranslation();
  const model = buildSongOfficialMetaBadgeModel({
    toadaDoc: song,
    piece,
    presetsById,
    presetsList,
    cantadorPacks,
    locale
  });

  if (!model.isVisible) return null;

  const tooltip = model.isLockedBySequenciador
    ? t('toada.officialMetaBadgeTooltipSequenciador')
    : t('toada.officialMetaBadgeTooltipDefault');

  const baseClass = isPrintVersion
    ? 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border border-encre-noire/60 bg-white text-encre-noire text-[10px] font-black tracking-wide'
    : 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-cordel-wood/35 bg-[#f5f0e6] dark:bg-[#241f1b] text-cordel-wood dark:text-amber-200 text-[10.5px] font-black tracking-wide shadow-2xs print:bg-white print:text-encre-noire print:border-encre-noire/60';

  return (
    <div className="flex justify-center mt-0.5 print:mt-0.5" title={tooltip}>
      <span className={baseClass}>
        {model.bpmText && <span>{model.bpmText}</span>}
        {model.bpmText && model.tonalityText && (
          <span className="opacity-60" aria-hidden="true">•</span>
        )}
        {model.tonalityText && <span>{model.tonalityText}</span>}
      </span>
    </div>
  );
}
