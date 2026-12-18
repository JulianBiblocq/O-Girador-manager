import React from 'react';
import CordelCard from '../../CordelCard';
import { useTranslation } from '../../../hooks/useTranslation';
import LegalContractFieldsBlock from './LegalContractFieldsBlock';
import { resolveAdaptiveLegalLabels } from '../../../utils/legalLocaleLabelsHelper';
import { getOfficialSignatureMeta, formatSignerRoleLabel } from '../../../utils/officialSigners';

export default function LegalInfoBlock({ formData = {}, handleChange, saving }) {
  const { t, locale } = useTranslation();
  const legalLabels = resolveAdaptiveLegalLabels(formData, locale, t);
  const presMeta = getOfficialSignatureMeta(formData, 'president');
  const tresMeta = getOfficialSignatureMeta(formData, 'tresorier');

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
      <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-3">
        {t('vitrine.admin.general.legalInfoBlock.informationsLegalesDevisFacturesVitrine')}
      </h3>
      <div className="flex flex-col gap-3 text-left">
        <p className="text-[10px] text-cordel-master-dark/70 font-semibold leading-relaxed">
          {t('vitrine.admin.general.legalInfoBlock.cesCoordonneesAdministrativesSImprimeront')}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Structure juridique */}
          <div className="flex flex-col gap-1">
            <label htmlFor="structureJuridique" className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
              {t('vitrine.admin.general.legalInfoBlock.structureJuridique')}
            </label>
            <input 
              id="structureJuridique"
              type="text"
              value={formData.structureJuridique || ''}
              onChange={(e) => handleChange('structureJuridique', e.target.value)}
              disabled={saving}
              placeholder={legalLabels.structurePlaceholder}
              className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full"
            />
          </div>

          {/* N° SIRET / RNA ou CNPJ */}
          <div className="flex flex-col gap-1">
            <label htmlFor="siret" className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
              {legalLabels.taxIdLabel}
            </label>
            <input 
              id="siret"
              type="text"
              value={formData.siret || formData.rna || ''}
              onChange={(e) => {
                handleChange('siret', e.target.value);
                handleChange('rna', e.target.value);
              }}
              disabled={saving}
              placeholder={legalLabels.taxIdPlaceholder}
              className="theme-input text-xs font-mono font-bold py-1.5 bg-cordel-bg-light w-full"
            />
          </div>
        </div>

        {/* Adresse du Siège Social */}
        <div className="flex flex-col gap-1">
          <label htmlFor="adresseSiegeSocial" className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
            {t('vitrine.admin.general.legalInfoBlock.adresseDeDomiciliationSiegeSocial')}
          </label>
          <input 
            id="adresseSiegeSocial"
            type="text"
            value={formData.adresseSiegeSocial || formData.adresse || ''}
            onChange={(e) => {
              handleChange('adresseSiegeSocial', e.target.value);
              handleChange('adresse', e.target.value);
            }}
            disabled={saving}
            placeholder={legalLabels.addressPlaceholder}
            className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full"
          />
        </div>

        {/* E-mail Officiel de l'Association */}
        <div className="flex flex-col gap-1">
          <label htmlFor="emailOfficiel" className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark flex items-center justify-between">
            <span>{t('vitrine.admin.general.legalInfoBlock.eMailOfficielDeL')}</span>
            <span className="text-[8px] font-normal italic text-cordel-wood">
              {t('vitrine.admin.general.legalInfoBlock.renseigneSurLesDevisPdf')}
            </span>
          </label>
          <input 
            id="emailOfficiel"
            type="email"
            value={formData.emailOfficiel || formData.email || ''}
            onChange={(e) => {
              handleChange('emailOfficiel', e.target.value);
              handleChange('email', e.target.value);
            }}
            disabled={saving}
            placeholder={legalLabels.emailPlaceholder}
            className="theme-input text-xs font-mono font-bold py-1.5 bg-cordel-bg-light w-full"
          />
        </div>

        {/* Téléphone de Contact Officiel */}
        <div className="flex flex-col gap-1">
          <label htmlFor="telephone" className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark">
            {t('vitrine.admin.general.legalInfoBlock.telephoneOfficielDeLAssociation')}
          </label>
          <input 
            id="telephone"
            type="tel"
            value={formData.telephone || formData.phone || ''}
            onChange={(e) => {
              handleChange('telephone', e.target.value);
              handleChange('phone', e.target.value);
            }}
            disabled={saving}
            placeholder={legalLabels.phonePlaceholder}
            className="theme-input text-xs font-mono font-bold py-1.5 bg-cordel-bg-light w-full"
          />
        </div>

        {/* Licence de spectacles et représentant légal (optionnels) */}
        <LegalContractFieldsBlock formData={formData} handleChange={handleChange} saving={saving} />

        {/* Clause Spécifique / Avertissement Contrat (Textarea Optionnel) */}
        <div className="flex flex-col gap-1 border-t border-dashed border-cordel-master-dark/15 pt-3">
          <label htmlFor="clauseSpecifique" className="text-[9px] uppercase font-extrabold tracking-wider text-cordel-master-dark flex items-center justify-between">
            <span>{t('vitrine.admin.general.legalInfoBlock.clauseSpecifiqueAvertissementContratOptionnel')}</span>
            <span className="text-[8px] font-normal italic text-cordel-wood">
              {t('vitrine.admin.general.legalInfoBlock.sImprimeEnBasDes')}
            </span>
          </label>
          <textarea
            id="clauseSpecifique"
            rows={3}
            value={formData.clauseSpecifique || formData.legalClause || ''}
            onChange={(e) => {
              handleChange('clauseSpecifique', e.target.value);
              handleChange('legalClause', e.target.value);
            }}
            disabled={saving}
            placeholder={t('vitrine.admin.general.legalInfoBlock.exAvertissementSonoreLesPrestations')}
            className="theme-input text-xs font-bold p-2 bg-cordel-bg-light w-full resize-none"
          />
        </div>

        {/* État en lecture seule des signatures officielles (zéro aperçu, géré dans Mon Profil / Identité & Légal) */}
        <div className="flex flex-col gap-2 border-t border-dashed border-cordel-master-dark/15 pt-3 text-left">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cordel-wood">
            🔐 {t('settings.identity.officialSignaturesAccordion.signaturesOfficielles')}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: 'president', meta: presMeta },
              { key: 'tresorier', meta: tresMeta }
            ].map(({ key, meta }) => (
              <span
                key={key}
                className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
                  meta.isConfigured
                    ? 'bg-[var(--color-cordel-vert)]/15 text-[var(--color-cordel-vert)] border-[var(--color-cordel-vert)]/40'
                    : 'bg-stone-200 text-stone-700 border-stone-300'
                }`}
              >
                {formatSignerRoleLabel(key, t)} {meta.isConfigured ? t('signaturesVault.badgeConfigured') : t('signaturesVault.badgeEmpty')}
              </span>
            ))}
          </div>
          <p className="text-[10px] text-cordel-master-dark/75 font-semibold leading-relaxed">
            {t('signaturesVault.legalBlockRedirectHint')}
          </p>
        </div>
      </div>
    </CordelCard>
  );
}

