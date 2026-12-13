import React from 'react';

const RETURN_OPTIONS = [
  {
    value: 'rendu',
    icon: '📦',
    titleKey: 'costumerie.renduAuBacMalleCollective',
    descKey: 'costumerie.jAiReplieEtRange',
    activeClass: 'border-[#2d6a4f] bg-emerald-50/90 shadow-[2px_2px_0px_0px_#2d6a4f]',
    accentClass: 'accent-[#2d6a4f]'
  },
  {
    value: 'lavage',
    icon: '🧺',
    titleKey: 'costumerie.enLavageADomicile',
    descKey: 'costumerie.jAiEmporteMonCostume',
    activeClass: 'border-[#c05621] bg-amber-50/90 shadow-[2px_2px_0px_0px_#c05621]',
    accentClass: 'accent-[#c05621]'
  },
  {
    value: 'retouche',
    icon: '🧵',
    titleKey: 'costumerie.retoucheReparationNecessaire',
    descKey: 'costumerie.unElementAEteAbime',
    activeClass: 'border-[var(--theme-primary)] bg-red-50/90 shadow-[2px_2px_0px_0px_#8b2a1a]',
    accentClass: 'accent-[#8b2a1a]'
  }
];

/**
 * Groupe de 3 cartes radio pour la déclaration de retour de costume post-événement.
 * Conserve les valeurs techniques Firestore `'rendu'`, `'lavage'` et `'retouche'`.
 */
export default function CostumeReturnStatusOptions({
  selectedStatus,
  onSelectStatus,
  retoucheNote,
  onChangeRetoucheNote,
  saving = false,
  t
}) {
  return (
    <>
      <div className="flex flex-col gap-2.5">
        <label className="text-[10px] uppercase font-black tracking-wider text-cordel-master-dark">
          {t('costumerie.choisisUneOption')}
        </label>

        {RETURN_OPTIONS.map((opt) => {
          const isSelected = selectedStatus === opt.value;
          return (
            <label
              key={opt.value}
              className={`flex items-start gap-3 p-3 rounded-[6px_10px_8px_12px] border-2 cursor-pointer transition-all ${
                isSelected
                  ? opt.activeClass
                  : 'border-cordel-master-dark/25 bg-white/60 hover:bg-white/90'
              }`}
            >
              <input
                type="radio"
                name="costumeStatus"
                value={opt.value}
                checked={isSelected}
                onChange={() => onSelectStatus(opt.value)}
                disabled={saving}
                className={`mt-0.5 cursor-pointer ${opt.accentClass}`}
              />
              <div className="flex flex-col">
                <span className="text-xs font-black text-encre-noire flex items-center gap-1.5">
                  <span>{opt.icon}</span> {t(opt.titleKey)}
                </span>
                <span className="text-[10px] text-cordel-master-dark/80 font-medium mt-0.5 leading-snug">
                  {t(opt.descKey)}
                </span>
              </div>
            </label>
          );
        })}
      </div>

      {selectedStatus === 'retouche' && (
        <div className="flex flex-col gap-1 mt-1 animate-fadeIn">
          <label className="text-[10px] uppercase font-bold text-cordel-wood">
            {t('costumerie.descriptionDuProblemePourL')}
          </label>
          <textarea
            rows={3}
            value={retoucheNote}
            onChange={(e) => onChangeRetoucheNote(e.target.value)}
            placeholder={t('costumerie.exBoutonManquantSurLa')}
            required
            disabled={saving}
            className="theme-input text-xs font-medium py-2 px-2.5 bg-white border-red-400 focus:border-red-600 rounded"
          />
        </div>
      )}
    </>
  );
}
