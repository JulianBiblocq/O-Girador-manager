import React, { useState } from 'react';
import { useTranslation } from '../../LanguageContext';
import CordelCard from '../../CordelCard';

export default function BrevoIntegrationBlock({ formData = {}, handleChange, saving }) {
  const { t } = useTranslation();
  const [showBrevoKey, setShowBrevoKey] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <CordelCard variant="default" className="p-5 flex flex-col gap-4 bg-white border-2 border-stone-200 shadow-xs">
      <h4 className="text-xs font-black uppercase tracking-widest text-stone-800 border-b border-dashed border-stone-200 pb-2 flex items-center justify-between">
        <span>{t('studio.communication.routageDEMailsSecurise')}</span>
        <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded border bg-emerald-50 text-emerald-800 border-emerald-300">
          {t('studio.communication.actifModeSaas')}
        </span>
      </h4>

      <p className="text-xs text-stone-800 font-medium leading-relaxed bg-[var(--color-cordel-vert)]/10 p-4 rounded-md border border-[#2d6a4f]/30">
        🛡️ <strong>{t('studio.communication.sereniteGarantie')}</strong> {t('studio.communication.leRoutageDeVosE')}
      </p>

      <div className="pt-2">
        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="text-[10px] font-bold uppercase tracking-wider text-stone-500 hover:text-stone-800 flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          {showAdvanced ? t('studio.communication.masquerLesOptionsAvancees') : t('studio.communication.optionsAvanceesMarqueBlancheTotale')}
        </button>

        {showAdvanced && (
          <div className="mt-4 p-4 border-2 border-dashed border-stone-200 bg-stone-50 rounded flex flex-col gap-4">
            <p className="text-xs text-stone-600 leading-relaxed">
              {t('studio.communication.brevoIntegrationBlock_connectezVotrePropreCompteBrevo')}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              {/* Champ Clé API Brevo v3 */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700 flex items-center justify-between">
                  <span>{t('studio.communication.cleApiBrevoV3')}</span>
                  <button
                    type="button"
                    onClick={() => setShowBrevoKey(!showBrevoKey)}
                    className="text-[10px] font-normal text-stone-500 hover:text-stone-800 cursor-pointer"
                  >
                    {showBrevoKey ? t('studio.communication.masquer') : t('studio.communication.afficher')}
                  </button>
                </label>
                <input
                  type={showBrevoKey ? 'text' : 'password'}
                  value={formData.emailProviderApiKey || ''}
                  onChange={(e) => handleChange('emailProviderApiKey', e.target.value)}
                  disabled={saving}
                  placeholder={t('studio.communication.xkeysib')}
                  className="text-xs px-3 py-2 border border-stone-300 rounded bg-white font-mono text-stone-800"
                />
              </div>

              {/* Champ ID de Liste Newsletter publique (Vitrine) */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                  <span>{t('studio.communication.idDeLaListeBrevoNewsletter')}</span>
                </label>
                <input
                  type="text"
                  value={formData.brevoListId || ''}
                  onChange={(e) => handleChange('brevoListId', e.target.value)}
                  disabled={saving}
                  placeholder={t('studio.communication.ex2Ou5')}
                  className="text-xs px-3 py-2 border border-stone-300 rounded bg-white font-mono text-stone-800"
                />
              </div>

              {/* Champ ID de Liste Prospection Diffusion (Organisateurs) */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                  <span>{t('studio.communication.idDeLaListeBrevoDiffusion')}</span>
                </label>
                <input
                  type="text"
                  value={formData.brevoDiffusionListId || ''}
                  onChange={(e) => handleChange('brevoDiffusionListId', e.target.value)}
                  disabled={saving}
                  placeholder={t('studio.communication.exListeDiffusion')}
                  className="text-xs px-3 py-2 border border-stone-300 rounded bg-white font-mono text-stone-800"
                />
              </div>
            </div>

            <span className="text-[10px] text-stone-500 font-medium italic">
              {t('studio.communication.laCleApiSeRecupere')} <strong>{t('studio.communication.parametresClesApi')}</strong>.
            </span>
          </div>
        )}
      </div>
    </CordelCard>
  );
}
