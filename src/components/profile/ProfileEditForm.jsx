import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import MusicalOrientationForm from './MusicalOrientationForm';
import {
  XiloEye,
  XiloLock,
  XiloShield,
  XiloPhone,
  XiloHome,
  XiloBirthday,
  XiloPin,
  XiloShirt,
  XiloHand,
  XiloSparkles,
  XiloUser
} from '../XiloIcons';
import AddressAutocomplete from '../AddressAutocomplete';
import ProfileVehicleSection from './ProfileVehicleSection';
import { useTerminologyContext } from '../TerminologyContext';

/**
 * Formulaire d'édition complet du profil adhérent (« Mon Profil »).
 */
export default function ProfileEditForm({
  formData,
  setFormData,
  handleChange,
  handleSave,
  setIsEditing,
  saving,
  isFieldVisible,
  isFieldRequired = () => false,
  isCostumerieEnabled = true,
  validationError = '',
  isInstrumentsValid: _isInstrumentsValid = true,
  demanderDroitImage = true,
  demanderAttestationSante = true,
  instrumentsDisponibles,
  linkedInstruments = [],
  universeId: propUniverseId = null,
  t
}) {
  const { terminology, universeId: ctxUniverseId } = useTerminologyContext();
  const universeId = propUniverseId || ctxUniverseId;
  const disciplineName = terminology?.name || universeId || t('profileUi.defaultDisciplineFallback');

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-4">
      {validationError && (
        <div className="p-3 bg-red-100 dark:bg-red-950/40 border border-red-400 text-red-700 dark:text-red-300 text-xs font-bold rounded">
          ⚠️ {validationError}
        </div>
      )}

      {/* EN-TÊTE : IDENTITÉ & ACCORD DU VOCABULAIRE */}
      <CordelCard variant="default" useExtremeBorder={true} className="flex flex-col gap-4">
        <h4 className="font-bold text-xs uppercase tracking-wider text-cordel-wood border-b border-dashed border-cordel-master-dark/10 pb-1 flex items-center gap-1.5">
          <XiloUser size={14} /> {t('profileUi.identityVocabularyTitle')}
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1 text-left">
            <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood">
              {t('userProfile.firstName')} <span className="text-red-500 font-bold ml-0.5">*</span>
            </label>
            <input
              type="text"
              name="prenom"
              value={formData.prenom}
              onChange={handleChange}
              required
              disabled={saving}
              className="theme-input w-full text-xs font-bold"
            />
          </div>

          <div className="flex flex-col gap-1 text-left">
            <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood">
              {t('userProfile.lastName')} <span className="text-red-500 font-bold ml-0.5">*</span>
            </label>
            <input
              type="text"
              name="nom"
              value={formData.nom}
              onChange={handleChange}
              required
              disabled={saving}
              className="theme-input w-full text-xs font-bold"
            />
          </div>
        </div>

        {/* Genre pour accord du vocabulaire */}
        <div className="flex flex-col gap-1 text-left bg-cordel-bg-light/60 p-3 rounded border border-dashed border-cordel-master-dark/20">
          <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1">
            <XiloSparkles size={12} /> {t('profileUi.vocabularyGenderLabel')}
          </label>
          <select
            name="genre"
            value={formData.genre}
            onChange={handleChange}
            required
            disabled={saving}
            className="theme-input w-full text-xs bg-white font-medium"
          >
            <option value="homme">{t('onboarding.genderMale')}</option>
            <option value="femme">{t('onboarding.genderFemale')}</option>
            <option value="autre">{t('onboarding.genderOther')}</option>
          </select>
          <span className="text-[9px] text-cordel-master-dark opacity-75 italic mt-0.5">
            💡 {t('profileUi.vocabularyGenderHint')}
          </span>
        </div>
      </CordelCard>

      {/* BLOC 1 : PROFIL PUBLIC (Trombinoscope) */}
      <CordelCard variant="default" useExtremeBorder={true} className="flex flex-col gap-4">
        <div className="bg-emerald-50/90 dark:bg-emerald-950/30 border-2 border-dashed border-emerald-500/40 p-3 rounded-[6px] text-left">
          <div className="flex items-center gap-2.5">
            <XiloEye size={22} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
            <div>
              <h4 className="font-black text-xs uppercase text-emerald-900 dark:text-emerald-300">
                {t('profileUi.section1PublicTitle')}
              </h4>
              <p className="text-[10px] text-emerald-800 dark:text-emerald-200 opacity-90 font-medium">
                {t('profileUi.section1PublicDesc')}
              </p>
            </div>
          </div>
        </div>

        {isFieldVisible('surnom') && (
          <div className="flex flex-col gap-1 text-left">
            <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood">
              {t('profileUi.nicknameWithQuotesLabel')}
              {isFieldRequired('surnom') && <span className="text-red-500 font-bold ml-1">*</span>}
            </label>
            <input
              type="text"
              name="surnom"
              value={formData.surnom}
              onChange={handleChange}
              disabled={saving}
              placeholder={t('profileUi.nicknamePlaceholder')}
              className="theme-input w-full text-xs font-bold"
            />
          </div>
        )}

        <MusicalOrientationForm
          formData={formData}
          setFormData={setFormData}
          handleChange={handleChange}
          saving={saving}
          instrumentsDisponibles={instrumentsDisponibles}
          linkedInstruments={linkedInstruments}
          t={t}
        />
      </CordelCard>

      {/* BLOC 2 : COORDONNÉES & CONFIDENTIALITÉ */}
      <CordelCard variant="default" useExtremeBorder={true} className="flex flex-col gap-4">
        <div className="bg-amber-50/90 dark:bg-amber-950/30 border-2 border-dashed border-amber-500/40 p-3 rounded-[6px] text-left">
          <div className="flex items-center gap-2.5">
            <XiloLock size={22} className="text-amber-700 dark:text-amber-400 shrink-0" />
            <div>
              <h4 className="font-black text-xs uppercase text-amber-900 dark:text-amber-300">
                {t('profileUi.section2ContactTitle')}
              </h4>
              <p className="text-[10px] text-amber-800 dark:text-amber-200 opacity-90 font-medium">
                {t('profileUi.section2ContactDesc')}
              </p>
            </div>
          </div>
        </div>

        {isFieldVisible('telephone') && (
          <div className="flex flex-col gap-2 text-left bg-cordel-bg-light/60 p-3 rounded border border-dashed border-cordel-master-dark/20">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1">
                <XiloPhone size={12} /> {t('userProfile.phone')}
                {isFieldRequired('telephone') && <span className="text-red-500 font-bold ml-1">*</span>}
              </label>
              <input
                type="tel"
                name="telephone"
                value={formData.telephone}
                onChange={handleChange}
                disabled={saving}
                placeholder={t('profileUi.phonePlaceholder')}
                className="theme-input w-full text-xs font-bold"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-encre-noire cursor-pointer select-none mt-1">
              <input
                type="checkbox"
                name="afficherTelephone"
                checked={formData.afficherTelephone !== false}
                onChange={(e) => setFormData((prev) => ({ ...prev, afficherTelephone: e.target.checked }))}
                disabled={saving}
                className="w-4 h-4 accent-cordel-wood cursor-pointer shrink-0"
              />
              <span className="flex items-center gap-1"><XiloEye size={12} /> {t('profileUi.showPhoneInDirectory')}</span>
            </label>
          </div>
        )}

        {isFieldVisible('adresse') && (
          <div className="flex flex-col gap-2.5 text-left bg-cordel-bg-light/60 p-3 rounded border border-dashed border-cordel-master-dark/20">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1">
                <XiloHome size={12} /> {t('profileUi.fullPostalAddressLabel')}
                {isFieldRequired('adresse') && <span className="text-red-500 font-bold ml-1">*</span>}
              </label>
              <React.Suspense fallback={
                <div className="text-[10px] font-bold py-2 text-cordel-wood animate-pulse">
                  ⏳ {t('profileUi.loadingAddressField')}
                </div>
              }>
                <AddressAutocomplete
                  name="adresse"
                  value={formData.adresse}
                  onChange={handleChange}
                  onSelect={(details) => {
                    setFormData((prev) => ({
                      ...prev,
                      adresse: details.address,
                      adresseRue: details.street || details.address,
                      adresseCodePostal: details.zipcode || prev.adresseCP,
                      adresseVille: details.city || prev.adresseVille
                    }));
                  }}
                  disabled={saving}
                  placeholder={t('profileUi.searchAddressPlaceholder')}
                  className="theme-input w-full text-xs font-bold"
                />
              </React.Suspense>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-encre-noire cursor-pointer select-none mt-1">
              <input
                type="checkbox"
                name="afficherVille"
                checked={Boolean(formData.afficherVille)}
                onChange={(e) => setFormData((prev) => ({ ...prev, afficherVille: e.target.checked, visibiliteAdresse: e.target.checked ? 'ville' : 'masquee' }))}
                disabled={saving}
                className="w-4 h-4 accent-cordel-wood cursor-pointer shrink-0"
              />
              <span className="flex items-center gap-1"><XiloPin size={12} /> {t('profileUi.showCityOnlyLabel')}</span>
            </label>
          </div>
        )}

        {isFieldVisible('dateNaissance') && (
          <div className="flex flex-col gap-2 text-left bg-cordel-bg-light/60 p-3 rounded border border-dashed border-cordel-master-dark/20">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1">
                <XiloBirthday size={12} /> {t('userProfile.birthdate')}
                {isFieldRequired('dateNaissance') && <span className="text-red-500 font-bold ml-1">*</span>}
              </label>
              <input
                type="date"
                name="dateNaissance"
                value={formData.dateNaissance}
                onChange={handleChange}
                disabled={saving}
                className="theme-input w-full text-xs font-semibold"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-encre-noire cursor-pointer select-none mt-1">
              <input
                type="checkbox"
                name="afficherDateNaissance"
                checked={Boolean(formData.afficherDateNaissance)}
                onChange={(e) => setFormData((prev) => ({ ...prev, afficherDateNaissance: e.target.checked }))}
                disabled={saving}
                className="w-4 h-4 accent-cordel-wood cursor-pointer shrink-0"
              />
              <span className="flex items-center gap-1"><XiloBirthday size={12} /> {t('profileUi.showBirthdayNoYearLabel')}</span>
            </label>
          </div>
        )}
      </CordelCard>

      {/* BLOC 3 : LOGISTIQUE, PLACEMENT SCÉNIQUE & SANTÉ (Strictement Confidentiel Admin / Mestre) */}
      <CordelCard variant="default" useExtremeBorder={true} className="flex flex-col gap-4">
        <div className="bg-sky-50/90 dark:bg-sky-950/30 border-2 border-dashed border-sky-500/40 p-3 rounded-[6px] text-left">
          <div className="flex items-center gap-2.5">
            <XiloShield size={22} className="text-sky-700 dark:text-sky-400 shrink-0" />
            <div>
              <h4 className="font-black text-xs uppercase text-sky-900 dark:text-sky-300">
                {t('profileUi.section3StageHealthTitle')}
              </h4>
              <p className="text-[10px] text-sky-800 dark:text-sky-200 opacity-90 font-medium">
                {t('profileUi.section3StageHealthDesc')} <strong>{t('profileUi.neverShownInDirectory')}</strong>
              </p>
            </div>
          </div>
        </div>

        {isFieldVisible('lateralite') && (
          <div className="flex flex-col gap-1 text-left bg-cordel-bg-light/60 p-3 rounded border border-dashed border-cordel-master-dark/20">
            <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1">
              <XiloHand size={12} /> {t('profileUi.lateralityStageLabel')}
              {isFieldRequired('lateralite') && <span className="text-red-500 font-bold ml-1">*</span>}
            </label>
            <select
              name="lateralite"
              value={formData.lateralite}
              onChange={handleChange}
              disabled={saving}
              className="theme-input w-full text-xs bg-white font-semibold mt-1"
            >
              <option value="droitier">{t('onboarding.handRight')}</option>
              <option value="gaucher">{t('onboarding.handLeft')}</option>
            </select>
          </div>
        )}

        {isCostumerieEnabled && (isFieldVisible('tailleTshirt') || isFieldVisible('taillePantalon')) && (
          <div className="flex flex-col gap-2 text-left">
            <h5 className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1">
              <XiloShirt size={12} /> {t('profileUi.costumeMeasurementsTitle')}
            </h5>

            <div className="grid grid-cols-2 gap-3">
              {isFieldVisible('tailleTshirt') && (
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] uppercase font-bold text-cordel-master-dark">
                    {t('userProfile.tshirt')}
                    {isFieldRequired('tailleTshirt') && <span className="text-red-500 font-bold ml-1">*</span>}
                  </label>
                  <select
                    name="tailleTshirt"
                    value={formData.tailleTshirt}
                    onChange={handleChange}
                    disabled={saving}
                    className="theme-input text-xs py-1.5 bg-cordel-bg-light font-bold"
                  >
                    <option value="">{t('profileUi.selectOptionPlaceholder')}</option>
                    {['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              )}

              {isFieldVisible('taillePantalon') && (
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] uppercase font-bold text-cordel-master-dark">
                    {t('profileUi.pantsSizeLabel')}
                    {isFieldRequired('taillePantalon') && <span className="text-red-500 font-bold ml-1">*</span>}
                  </label>
                  <select
                    name="taillePantalon"
                    value={formData.taillePantalon}
                    onChange={handleChange}
                    disabled={saving}
                    className="theme-input text-xs py-1.5 bg-cordel-bg-light font-bold"
                  >
                    <option value="">{t('profileUi.selectOptionPlaceholder')}</option>
                    {['34', '36', '38', '40', '42', '44', '46', '48', '50'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        )}

        {(demanderDroitImage !== false && isFieldVisible('droitImage')) && (
          <div className="border-t border-dashed border-cordel-master-dark/10 pt-3 flex flex-col gap-1 text-left">
            <label className="flex items-start gap-2.5 text-xs font-semibold cursor-pointer select-none">
              <input
                type="checkbox"
                name="droitImage"
                checked={Boolean(formData.droitImage)}
                onChange={(e) => setFormData((prev) => ({ ...prev, droitImage: e.target.checked }))}
                disabled={saving}
                className="w-4 h-4 accent-cordel-wood shrink-0 mt-0.5"
              />
              <span className="leading-tight">
                {t('profileUi.imageRightsConsentFull')}
                {isFieldRequired('droitImage') && <span className="text-red-500 font-bold ml-1">*</span>}
              </span>
            </label>
          </div>
        )}

        {(demanderAttestationSante !== false && isFieldVisible('aptitudeMedicale')) && (
          <div className="border-t border-dashed border-cordel-master-dark/10 pt-3 flex flex-col gap-1 text-left">
            <label className="flex items-start gap-2.5 text-xs font-semibold cursor-pointer select-none">
              <input
                type="checkbox"
                name="aptitudeMedicale"
                checked={Boolean(formData.aptitudeMedicale)}
                onChange={(e) => setFormData((prev) => ({ ...prev, aptitudeMedicale: e.target.checked }))}
                disabled={saving}
                className="w-4 h-4 accent-cordel-wood shrink-0 mt-0.5"
              />
              <span className="leading-tight">
                {t('profileUi.medicalCertConsentFull', { discipline: disciplineName })}
                {isFieldRequired('aptitudeMedicale') && <span className="text-red-500 font-bold ml-1">*</span>}
              </span>
            </label>
          </div>
        )}
      </CordelCard>

      {/* BLOC : PRÉFÉRENCES ALIMENTAIRES & ALLERGIES */}
      <CordelCard variant="default" useExtremeBorder={true} className="flex flex-col gap-3 text-left">
        <h5 className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood flex items-center gap-1.5 border-b border-dashed border-cordel-master-dark/15 pb-1">
          🍽️ {t('userProfile.dietSectionTitle')}
        </h5>

        <p className="text-[10px] text-cordel-master-dark/80 italic font-medium leading-tight">
          💡 {t('profileUi.dietOrganizersHint')}
        </p>

        <div className="flex flex-col gap-2 bg-cordel-bg-light/60 p-3 rounded border border-dashed border-cordel-master-dark/20">
          <span className="text-[9px] uppercase font-bold text-cordel-master-dark">
            {t('userProfile.dietLabel')}
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'Végétarien', label: t('userProfile.dietVegetarian') },
              { id: 'Végan', label: t('userProfile.dietVegan') },
              { id: 'Omnivore', label: t('userProfile.dietOmnivore') },
              { id: 'Sans porc', label: t('userProfile.dietNoPork') },
              { id: 'Sans gluten', label: t('userProfile.dietGlutenFree') }
            ].map(({ id, label }) => {
              const isChecked = (formData.dietaryRestrictions || []).includes(id);
              return (
                <label key={id} className="flex items-center gap-2 text-xs font-semibold cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {
                      const current = formData.dietaryRestrictions || [];
                      const updated = isChecked
                        ? current.filter((item) => item !== id)
                        : [...current, id];
                      setFormData((prev) => ({ ...prev, dietaryRestrictions: updated }));
                    }}
                    disabled={saving}
                    className="w-4 h-4 accent-cordel-wood cursor-pointer shrink-0"
                  />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1 bg-cordel-bg-light/60 p-3 rounded border border-dashed border-cordel-master-dark/20">
          <label className="text-[9px] uppercase font-bold text-cordel-master-dark">
            {t('userProfile.allergiesLabel')}
          </label>
          <textarea
            name="allergies"
            value={formData.allergies || ''}
            onChange={handleChange}
            disabled={saving}
            rows={2}
            placeholder={t('profileUi.allergiesPlaceholder')}
            className="theme-input w-full text-xs font-medium resize-y"
          />
        </div>
      </CordelCard>

      {/* SECTION : VÉHICULE & DÉPLACEMENTS ASSOCIATIFS */}
      <ProfileVehicleSection
        formData={formData}
        handleChange={handleChange}
        disabled={saving}
        universeId={universeId}
      />

      {/* SECTION : COORDONNÉES BANCAIRES / REMBOURSEMENTS */}
      <CordelCard variant="default" useExtremeBorder={true} className="p-4 flex flex-col gap-2.5 text-left">
        <h4 className="text-xs font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5 border-b border-dashed border-cordel-master-dark/15 pb-1">
          💳 {t('profileUi.bankDetailsTitle')}
        </h4>
        <p className="text-[10px] text-cordel-master-dark/80 italic font-medium leading-tight">
          💡 {t('profileUi.bankDetailsHint')}
        </p>
        <div className="flex flex-col gap-1 mt-1">
          <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
            {t('profileUi.ibanLabel')}
          </label>
          <input
            type="text"
            name="iban"
            value={formData.iban || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, iban: e.target.value.toUpperCase() }))}
            disabled={saving}
            placeholder={t('profileUi.ibanPlaceholder')}
            className="theme-input w-full text-xs font-mono font-bold tracking-wider py-1.5 bg-cordel-bg-light"
          />
        </div>
      </CordelCard>

      {/* Boutons d'action */}
      <div className="flex gap-3 mt-2 select-none">
        <CordelButton
          type="button"
          variant="default"
          useExtremeBorder={true}
          disabled={saving}
          onClick={() => setIsEditing(false)}
          className="flex-1 py-3 text-xs uppercase font-extrabold"
        >
          {t('common.cancel')}
        </CordelButton>
        <CordelButton
          type="submit"
          variant="vert"
          useExtremeBorder={true}
          disabled={saving}
          className="flex-1 py-3 text-xs uppercase font-extrabold opacity-100 disabled:opacity-50"
        >
          {saving ? t('userProfile.saving') : t('userProfile.saveBtn')}
        </CordelButton>
      </div>
    </form>
  );
}
