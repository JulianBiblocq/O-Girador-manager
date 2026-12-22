import React from 'react';
import { XiloUser } from '../XiloIcons';

/**
 * Section Identité de la modale d'édition complète d'un membre (`MemberProfileEditModal`).
 * Inclut le sélecteur de genre (`homme` / `femme` / `autre`) afin qu'un administrateur
 * puisse corriger directement le genre d'un adhérent depuis l'Annuaire.
 */
export default function MemberProfileIdentitySection({ formData, onChange, t }) {
  return (
    <div className="border border-dashed border-cordel-master-dark/20 p-4 rounded bg-white/40 flex flex-col gap-3">
      <h4 className="font-extrabold uppercase text-cordel-wood text-[11px] flex items-center gap-1.5">
        <XiloUser size={14} /> {t('adminMembersUi.modalSec1Identity')}
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">
            {t('userProfile.firstName')}
          </label>
          <input
            type="text"
            name="prenom"
            value={formData.prenom}
            onChange={onChange}
            className="theme-input text-xs font-bold w-full py-1 px-2"
            required
          />
        </div>
        <div>
          <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">
            {t('userProfile.lastName')}
          </label>
          <input
            type="text"
            name="nom"
            value={formData.nom}
            onChange={onChange}
            className="theme-input text-xs font-bold w-full py-1 px-2"
            required
          />
        </div>
        <div>
          <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">
            {t('onboarding.surnom')}
          </label>
          <input
            type="text"
            name="surnom"
            value={formData.surnom}
            onChange={onChange}
            className="theme-input text-xs font-bold w-full py-1 px-2"
          />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">
            {t('userProfile.birthdate')}
          </label>
          <input
            type="date"
            name="dateNaissance"
            value={formData.dateNaissance}
            onChange={onChange}
            className="theme-input text-xs font-bold w-full py-1 px-2"
          />
        </div>
        <div>
          <label className="block text-[9px] uppercase font-bold text-cordel-master-dark mb-0.5">
            {t('profileUi.vocabularyGenderLabel')}
          </label>
          <select
            name="genre"
            value={formData.genre}
            onChange={onChange}
            className="theme-input text-xs font-bold w-full py-1 px-2 bg-cordel-bg-light"
          >
            <option value="homme">{t('onboarding.genderMale')}</option>
            <option value="femme">{t('onboarding.genderFemale')}</option>
            <option value="autre">{t('onboarding.genderOther')}</option>
          </select>
        </div>
      </div>
    </div>
  );
}
