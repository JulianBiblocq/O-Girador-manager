import React from 'react';
import { useTranslation } from '../LanguageContext';

const ALFAIA_SIZE_ROWS = [
  { size: '16"', diameter: '~ 40,6 cm', rope: '~ 13 m' },
  { size: '18"', diameter: '~ 45,7 cm', rope: '~ 15 m' },
  { size: '20"', diameter: '~ 50,8 cm', rope: '~ 18 m' },
  { size: '22"', diameter: '~ 55,9 cm', rope: '~ 20 m' }
];

/**
 * Tableau mémo des tailles standards d'Alfaia (diamètre de gabarit et longueur de corde).
 * Affiché uniquement pour les fiches de fabrication dédiées à l'Alfaia.
 */
export default function AlfaiaSizesMemoTable() {
  const { t } = useTranslation();

  return (
    <div className="bg-cordel-master-dark/5 p-4 rounded-md border-[var(--theme-border-width)] border-[var(--theme-border-style)] border-[var(--color-cordel-wood)]/50 shadow-sm">
      <h4 className="font-heading font-black text-xl text-[var(--color-cordel-wood)] mb-3 text-center">
        {t('workshop.memoAlfaiaSizes')}
      </h4>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-[var(--color-cordel-wood)] text-white">
              <th className="px-4 py-2 border border-[var(--color-cordel-wood)]/20 font-bold uppercase tracking-wider text-xs">
                {t('workshop.sizeInches')}
              </th>
              <th className="px-4 py-2 border border-[var(--color-cordel-wood)]/20 font-bold uppercase tracking-wider text-xs">
                {t('workshop.diameterTemplate')}
              </th>
              <th className="px-4 py-2 border border-[var(--color-cordel-wood)]/20 font-bold uppercase tracking-wider text-xs">
                {t('workshop.ropeLength')}
              </th>
            </tr>
          </thead>
          <tbody>
            {ALFAIA_SIZE_ROWS.map((row, idx) => (
              <tr key={row.size} className={idx % 2 === 0 ? 'bg-white/60' : 'bg-black/5'}>
                <td className="px-4 py-2 border border-[var(--color-cordel-wood)]/20 font-bold text-black">{row.size}</td>
                <td className="px-4 py-2 border border-[var(--color-cordel-wood)]/20 text-stone-700">{row.diameter}</td>
                <td className="px-4 py-2 border border-[var(--color-cordel-wood)]/20 text-stone-700">{row.rope}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
