import React, { useMemo } from 'react';
import { XiloTrombinoscope } from '../XiloIcons';
import { computePupitresList, filterPublicPercussionInstruments } from '../../utils/tagUtils';
import OnboardingInstrumentEntryBox from './OnboardingInstrumentEntryBox';
import OnboardingDisciplinePicker from './OnboardingDisciplinePicker';

/**
 * OnboardingPublicBlock - Bloc 1 : Ton Profil Public (Trombinoscope)
 * Regroupe le Prénom, Nom, Surnom et Genre qui figureront dans la fiche publique.
 */
export default function OnboardingPublicBlock({
  formData,
  setFormData,
  handleChange,
  submitting,
  isFieldVisible,
  isFieldRequired,
  instrumentsDisponibles = [],
  linkedInstruments = [],
  nomAssociation: _nomAssociation = '',
  missingFields = new Set(),
  hasDanceSection = true,
  t
}) {
  const pupitresList = useMemo(() => {
    const musicInstruments = filterPublicPercussionInstruments(instrumentsDisponibles || []);
    return computePupitresList(musicInstruments, linkedInstruments || []);
  }, [instrumentsDisponibles, linkedInstruments]);
  const isFirstNameMissing = missingFields.has('firstName');
  const isLastNameMissing = missingFields.has('lastName');
  const isDisciplineMissing = missingFields.has('discipline');
  const isInstrumentDeclareMissing = missingFields.has('instrumentDeclare');
  const showMusicalEntry = !hasDanceSection || formData.pratiquePercussion !== false;

  return (
    <div className="flex flex-col gap-3.5 border-2 border-dashed border-cordel-wood/30 p-3.5 rounded bg-cordel-bg-light/40">
      {/* Title with Xilo Icon */}
      <div className="flex items-center gap-2 border-b border-dashed border-cordel-master-dark/20 pb-2">
        <span className="p-1.5 rounded bg-amber-100 dark:bg-amber-950/60 text-cordel-wood border border-cordel-wood/40">
          <XiloTrombinoscope size={20} />
        </span>
        <div>
          <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            {t('onboardingUi.publicBlockTitle')} <span className="text-[10px] lowercase font-normal opacity-80">({t('onboardingUi.directoryTag')})</span>
          </h3>
          <p className="text-[10px] text-cordel-master-dark/80 font-medium">
            {t('onboardingUi.publicBlockDesc')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
        {/* First Name Input */}
        <div id="field-firstName" className="flex flex-col gap-1">
          <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
            {t('onboarding.firstName')} <span className="text-red-500 font-bold ml-0.5">*</span>
          </label>
          <input
            type="text"
            name="firstName"
            value={formData.firstName}
            onChange={handleChange}
            required
            disabled={submitting}
            placeholder={t('onboardingUi.firstNamePlaceholder')}
            className={`theme-input w-full font-bold text-xs disabled:opacity-50 transition-colors ${
              isFirstNameMissing ? 'border-2 border-red-500 bg-red-50/80 text-red-900 focus:border-red-600' : ''
            }`}
          />
          {isFirstNameMissing && (
            <span className="text-[10px] text-red-600 font-black flex items-center gap-1 mt-0.5">
              <span>⚠️</span> {t('onboardingUi.firstNameRequired')}
            </span>
          )}
        </div>

        {/* Last Name Input */}
        <div id="field-lastName" className="flex flex-col gap-1">
          <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
            {t('onboarding.lastName')} <span className="text-red-500 font-bold ml-0.5">*</span>
          </label>
          <input
            type="text"
            name="lastName"
            value={formData.lastName}
            onChange={handleChange}
            required
            disabled={submitting}
            placeholder={t('onboardingUi.lastNamePlaceholder')}
            className={`theme-input w-full font-bold text-xs disabled:opacity-50 transition-colors ${
              isLastNameMissing ? 'border-2 border-red-500 bg-red-50/80 text-red-900 focus:border-red-600' : ''
            }`}
          />
          {isLastNameMissing && (
            <span className="text-[10px] text-red-600 font-black flex items-center gap-1 mt-0.5">
              <span>⚠️</span> {t('onboardingUi.lastNameRequired')}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
        {/* Surnom Input */}
        {isFieldVisible('surnom') && (
          <div className="flex flex-col gap-1">
            <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
              {t('onboarding.surnom')}
              {isFieldRequired('surnom') && <span className="text-red-500 font-bold ml-1">*</span>}
            </label>
            <input
              type="text"
              name="surnom"
              placeholder={t('onboardingUi.nicknamePlaceholder')}
              value={formData.surnom}
              onChange={handleChange}
              disabled={submitting}
              className="theme-input w-full text-xs disabled:opacity-50"
            />
          </div>
        )}

        {/* Genre / Civilité Select */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
            {t('onboarding.genre')}
          </label>
          <select
            name="genre"
            value={formData.genre}
            onChange={handleChange}
            disabled={submitting}
            className="theme-input w-full text-xs font-semibold bg-cordel-bg-light disabled:opacity-50"
          >
            <option value="femme">{t('onboarding.genderFemale')}</option>
            <option value="homme">{t('onboarding.genderMale')}</option>
            <option value="autre">{t('onboarding.genderOther')}</option>
          </select>
        </div>
      </div>

      {/* Choix des Disciplines (masqué lorsque la section Danse est désactivée) */}
      {hasDanceSection && (
        <OnboardingDisciplinePicker
          formData={formData}
          setFormData={setFormData}
          submitting={submitting}
          isDisciplineMissing={isDisciplineMissing}
        />
      )}

      {/* Aiguillage musical d'entrée (masqué si l'inscrit a choisi 100 % Danse) */}
      {showMusicalEntry && (
        <OnboardingInstrumentEntryBox
          hasDeclaredPupitre={Boolean(formData.hasDeclaredPupitre)}
          instrumentDeclare={formData.instrumentDeclare || ''}
          pupitresList={pupitresList}
          isInstrumentDeclareMissing={isInstrumentDeclareMissing}
          submitting={submitting}
          onSelectMode={(hasPupitre) => {
            setFormData((prev) => ({
              ...prev,
              hasDeclaredPupitre: hasPupitre,
              instrumentDeclare: hasPupitre ? prev.instrumentDeclare : ''
            }));
          }}
          onSelectPupitre={(val) => {
            setFormData((prev) => ({
              ...prev,
              instrumentDeclare: val
            }));
          }}
          translate={t}
        />
      )}
    </div>
  );
}
