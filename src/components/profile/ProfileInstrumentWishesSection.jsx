import React from 'react';
import { resolveMemberArtisticProfile } from '../../utils/memberArtisticProfileUtils';

/**
 * Bloc d'orientation musicale dans « Mon Profil » (`MusicalOrientationForm`).
 * - Membre actif disposant déjà d'un pupitre de percussion validé (`hasValidatedPercussion`) :
 *   accès au souhait d'évolution Saison N+1 + vœux + `volontaireAncienInstrument`,
 *   indépendamment du booléen historique `estAncienMembre`.
 * - Débutant encore `'En attente'` : formulaire direct des 3 vœux initiaux post-essai.
 * - Danseur/danseuse pur(e) (100 % Danse) : bloc masqué.
 */
export default function ProfileInstrumentWishesSection({
  formData,
  setFormData,
  pupitresList = [],
  hasDanceSection = true,
  saving = false,
  t = (key, fallback) => fallback
}) {
  const artisticProfile = resolveMemberArtisticProfile(formData, { hasDanceSection });
  if (artisticProfile.isPureDancer || (hasDanceSection && formData?.pratiquePercussion === false)) {
    return null;
  }

  const hasValidatedPercussion = artisticProfile.hasValidatedPercussion;
  const wantsEvolution = Boolean(formData?.souhaiteChangerInstrument);
  const showWishSelectors = !hasValidatedPercussion || wantsEvolution;
  const wishes = formData?.voeuxInstruments || [];

  const updateWishAt = (index, value) => {
    setFormData((prev) => {
      const updated = [...(prev.voeuxInstruments || [])];
      updated[index] = value;
      return {
        ...prev,
        voeuxInstruments: updated,
        voeuPrincipal: index === 0 ? value : (updated[0] || prev.voeuPrincipal || ''),
        voeuSecondaire: index === 1 ? value : (updated[1] || prev.voeuSecondaire || ''),
        voeuTertiaire: index === 2 ? value : (updated[2] || prev.voeuTertiaire || '')
      };
    });
  };

  return (
    <div className="flex flex-col gap-3 p-3.5 rounded bg-amber-50/80 dark:bg-amber-950/20 border-2 border-dashed border-cordel-wood/30 text-left">
      <div className="flex items-center justify-between flex-wrap gap-1">
        <label className="text-[11px] font-black uppercase text-cordel-wood tracking-wider flex items-center gap-1.5">
          <span>🎯</span>
          <span>
            {hasValidatedPercussion
              ? t('userProfile.seasonEvolutionHeading')
              : t('userProfile.initialWishesHeading')}
          </span>
        </label>
        <span className="text-[9px] font-semibold text-cordel-master-dark opacity-75">
          {t('userProfile.wishesOrderHint')}
        </span>
      </div>

      {hasValidatedPercussion ? (
        <div className="flex flex-col gap-1.5">
          <label className="text-[10.5px] uppercase font-black tracking-wider text-cordel-wood">
            {t('userProfile.seasonEvolutionQuestion')}
          </label>
          <select
            name="souhaiteChangerInstrument"
            value={wantsEvolution ? 'oui' : 'non'}
            onChange={(e) => {
              const nextWant = e.target.value === 'oui';
              setFormData((prev) => ({
                ...prev,
                souhaiteChangerInstrument: nextWant,
                ...(nextWant ? {} : {
                  volontaireAncienInstrument: false,
                  accordRenfortAncienInstrument: false
                })
              }));
            }}
            disabled={saving}
            className="theme-input w-full text-xs font-bold bg-white"
          >
            <option value="non">
              {t('userProfile.seasonEvolutionKeep')}
            </option>
            <option value="oui">
              {t('userProfile.seasonEvolutionChange')}
            </option>
          </select>
        </div>
      ) : (
        <p className="text-[10px] text-cordel-master-dark leading-relaxed font-medium">
          {t('userProfile.initialWishesDesc')}
        </p>
      )}

      {showWishSelectors && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              { idx: 0, label: t('profileUi.wish1Label'), fallbackKey: 'voeuPrincipal', empty: t('profileUi.wishPrimaryPlaceholder'), bold: true },
              { idx: 1, label: t('profileUi.wish2Label'), fallbackKey: 'voeuSecondaire', empty: t('profileUi.wishOptionalPlaceholder'), bold: false },
              { idx: 2, label: t('profileUi.wish3Label'), fallbackKey: 'voeuTertiaire', empty: t('profileUi.wishOptionalPlaceholder'), bold: false }
            ].map(({ idx, label, fallbackKey, empty, bold }) => {
              const currentValue = wishes[idx] || formData?.[fallbackKey] || '';
              const otherChoices = [0, 1, 2].filter((i) => i !== idx).map((i) => wishes[i]);
              return (
                <div key={`wish-${idx}`} className="flex flex-col gap-1">
                  <span className={`text-[9px] font-black uppercase ${bold ? 'text-cordel-wood' : 'text-cordel-master-dark opacity-80'}`}>
                    {label}
                  </span>
                  <select
                    value={currentValue}
                    onChange={(e) => updateWishAt(idx, e.target.value)}
                    disabled={saving}
                    className={`theme-input w-full text-xs ${bold ? 'font-bold' : 'font-semibold'} bg-white`}
                  >
                    <option value="">{empty}</option>
                    {pupitresList
                      .filter((pup) => !otherChoices.includes(pup))
                      .map((pup) => (
                        <option key={`w-${idx}-${pup}`} value={pup}>{pup}</option>
                      ))}
                  </select>
                </div>
              );
            })}
          </div>

          {hasValidatedPercussion && (
            <div className="p-2.5 bg-white/80 dark:bg-amber-950/40 rounded border border-dashed border-amber-500/50 flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                id="profileVolontaireAncienInstrument"
                name="volontaireAncienInstrument"
                checked={Boolean(formData?.volontaireAncienInstrument)}
                onChange={(e) => setFormData((prev) => ({
                  ...prev,
                  volontaireAncienInstrument: e.target.checked,
                  accordRenfortAncienInstrument: e.target.checked
                }))}
                disabled={saving}
                className="w-4 h-4 accent-cordel-wood cursor-pointer shrink-0 mt-0.5"
              />
              <label htmlFor="profileVolontaireAncienInstrument" className="font-bold text-encre-noire cursor-pointer select-none">
                🤝 {t('userProfile.volontaireAncienInstrumentLabel', { pupitre: artisticProfile.validatedPercussion })}
              </label>
            </div>
          )}
        </>
      )}
    </div>
  );
}
