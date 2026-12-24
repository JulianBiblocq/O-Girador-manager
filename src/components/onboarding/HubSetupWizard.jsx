import React, { useState, useEffect } from 'react';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import WizardProgressBar from './wizard/WizardProgressBar';
import { normalizeUniverseId } from '../../constants/universeDefaults';
import { provisionHubAssociationSetup } from '../../services/hubSetupProvisionService';
import { buildHubSetupStepTitles } from './wizard/onboardingWizardUtils';

export default function HubSetupWizard({ brandingStyle, onComplete }) {
  const { t } = useTranslation();
  const [currentStep, setCurrentStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const searchParams = new URLSearchParams(window.location.search);
  const [wizardData, setWizardData] = useState({
    token: searchParams.get('token') || '',
    assocName: searchParams.get('assoc') || '',
    universeId: normalizeUniverseId(searchParams.get('universe') || searchParams.get('universeId') || 'maracatu'),
    billingEmail: searchParams.get('email') || '',
    useBillingEmail: true,
    personalEmail: '',
    firstName: '',
    lastName: '',
    password: '',
    city: '',
    poles: { percussion: true, danse: false, chant: false },
    genre: 'feminin'
  });

  const [logoFile, setLogoFile] = useState(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState('');

  useEffect(() => {
    if (!logoFile) {
      setLogoPreviewUrl('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(logoFile);
    setLogoPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [logoFile]);

  const stepTitles = buildHubSetupStepTitles(t);

  const updateData = (key, value) => setWizardData((prev) => ({ ...prev, [key]: value }));

  const handlePolesChange = (pole) => {
    setWizardData((prev) => ({
      ...prev,
      poles: { ...prev.poles, [pole]: !prev.poles[pole] }
    }));
  };

  const handleNextStep = (e) => {
    e.preventDefault();
    if (currentStep === 1) {
      if (!wizardData.firstName || !wizardData.lastName || !wizardData.password) {
        setError(t('lot2.hubSetup.errRequired'));
        return;
      }
      const emailToUse = wizardData.useBillingEmail ? wizardData.billingEmail : wizardData.personalEmail;
      if (!emailToUse) {
        setError(t('lot2.hubSetup.errEmail'));
        return;
      }
    }
    if (currentStep === 2) {
      if (!wizardData.assocName) {
        setError(t('lot2.hubSetup.errAssocName'));
        return;
      }
      if (!wizardData.city) {
        setError(t('lot2.hubSetup.errCity'));
        return;
      }
    }
    setError(null);
    setCurrentStep((prev) => prev + 1);
  };

  const handlePrevStep = () => {
    setError(null);
    setCurrentStep((prev) => prev - 1);
  };

  const handleFinalSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await provisionHubAssociationSetup({ wizardData, logoFile });
      if (onComplete) onComplete();
    } catch (err) {
      console.error('Erreur lors de la configuration initiale :', err);
      if (err.code === 'auth/email-already-in-use' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError(t('lot2.hubSetup.errEmailInUse'));
      } else {
        setError(err.message || t('lot2.hubSetup.errGeneric'));
      }
      setSaving(false);
    }
  };

  const inputClass = 'w-full border-2 border-stone-300 rounded-lg px-3 py-2 text-sm focus:border-[var(--color-cordel-ocre)] outline-none transition-colors';

  return (
    <div style={brandingStyle} className="relative isolate min-h-screen bg-[var(--cordel-bg)] flex items-center justify-center p-4">
      <div aria-hidden="true" className="organizador-wallpaper-layer" />
      <div className="relative z-10 w-full max-w-2xl bg-white shadow-2xl rounded-xl border-3 border-cordel-master-dark overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex-shrink-0 p-5 border-b border-dashed border-stone-300 bg-[var(--cordel-bg)]">
          <div className="flex items-center gap-3">
            <span className="text-3xl">⚙️</span>
            <div>
              <h1 className="text-lg font-extrabold uppercase tracking-widest text-cordel-wood">
                {t('lot2.hubSetup.title')}
              </h1>
              <p className="text-xs text-stone-600 font-bold mt-1">
                {wizardData.assocName
                  ? t('lot2.hubSetup.welcomeGroup', { name: wizardData.assocName })
                  : t('lot2.hubSetup.welcomeDefault')}
              </p>
            </div>
          </div>
        </div>

        <div className="flex-shrink-0 px-4 pt-4 pb-2 bg-stone-50 border-b border-stone-200">
          <WizardProgressBar currentStep={currentStep} totalSteps={3} stepTitles={stepTitles} />
        </div>

        {error && (
          <div className="mx-5 mt-4 p-3 bg-red-100 text-[var(--color-cordel-rouge)] text-sm font-bold border-l-4 border-[var(--color-cordel-rouge)]">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 bg-white">
          <form id="hub-setup-form" onSubmit={currentStep === 3 ? handleFinalSubmit : handleNextStep}>
            {currentStep === 1 && (
              <div className="space-y-6 animate-fade-in">
                <div className="border-l-4 border-[var(--color-cordel-ocre)] pl-4">
                  <h3 className="text-sm font-black uppercase text-stone-800">{t('lot2.hubSetup.step1Title')}</h3>
                  <p className="text-xs text-stone-500 mt-1">{t('lot2.hubSetup.step1Desc')}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">{t('lot2.hubSetup.firstNameLabel')}</label>
                    <input type="text" required value={wizardData.firstName} onChange={(e) => updateData('firstName', e.target.value)} className={inputClass} placeholder={t('lot2.manualMember.firstNamePlaceholder')} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">{t('lot2.hubSetup.lastNameLabel')}</label>
                    <input type="text" required value={wizardData.lastName} onChange={(e) => updateData('lastName', e.target.value)} className={inputClass} placeholder={t('lot2.manualMember.lastNamePlaceholder')} />
                  </div>
                </div>

                <div className="bg-stone-50 p-4 rounded-lg border border-stone-200">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input type="checkbox" className="mt-1 w-4 h-4 accent-[var(--color-cordel-ocre)]" checked={wizardData.useBillingEmail} onChange={(e) => updateData('useBillingEmail', e.target.checked)} />
                    <div>
                      <span className="text-sm font-bold block text-stone-800">{t('lot2.hubSetup.useBillingEmail')}</span>
                      <span className="text-xs text-stone-500">{wizardData.billingEmail || t('lot2.hubSetup.noEmailDetected')}</span>
                    </div>
                  </label>

                  {!wizardData.useBillingEmail && (
                    <div className="mt-4 pt-4 border-t border-stone-200">
                      <label className="block text-xs font-bold text-stone-700 mb-1">{t('lot2.hubSetup.personalEmailLabel')}</label>
                      <input type="email" required={!wizardData.useBillingEmail} value={wizardData.personalEmail} onChange={(e) => updateData('personalEmail', e.target.value)} className={inputClass} placeholder={t('lot2.manualMember.emailPlaceholder')} />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">{t('lot2.hubSetup.passwordLabel')}</label>
                  <input type="password" required minLength="6" value={wizardData.password} onChange={(e) => updateData('password', e.target.value)} className={inputClass} placeholder={t('lot2.hubSetup.passwordPlaceholder')} />
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-6 animate-fade-in">
                <div className="border-l-4 border-[var(--color-cordel-ocre)] pl-4">
                  <h3 className="text-sm font-black uppercase text-stone-800">{t('lot2.hubSetup.step2Title')}</h3>
                  <p className="text-xs text-stone-500 mt-1">{t('lot2.hubSetup.step2Desc')}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">{t('lot2.hubSetup.assocNameLabel')}</label>
                    <input type="text" required value={wizardData.assocName} onChange={(e) => updateData('assocName', e.target.value)} className={inputClass} placeholder={t('lot2.hubSetup.assocNamePlaceholder')} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">{t('lot2.hubSetup.cityLabel')}</label>
                    <input type="text" required value={wizardData.city} onChange={(e) => updateData('city', e.target.value)} className={inputClass} placeholder={t('lot2.hubSetup.cityPlaceholder')} />
                    <p className="text-[10px] text-stone-500 mt-1">{t('lot2.hubSetup.cityHint')}</p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">{t('lot2.hubSetup.universeLabel')}</label>
                  <select value={wizardData.universeId || 'maracatu'} onChange={(e) => updateData('universeId', e.target.value)} className={`${inputClass} bg-white font-medium`}>
                    <option value="maracatu">{t('onboardingUi.universeMaracatu')}</option>
                    <option value="batucada">{t('onboardingUi.universeBatucada')}</option>
                    <option value="samba">{t('onboardingUi.universeSamba')}</option>
                    <option value="capoeira">{t('onboardingUi.universeCapoeira')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-2">{t('lot2.hubSetup.logoLabel')}</label>
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 bg-stone-100 rounded-full border-2 border-dashed border-stone-300 flex items-center justify-center overflow-hidden shrink-0">
                      {logoPreviewUrl ? <img src={logoPreviewUrl} alt="Logo" className="w-full h-full object-cover" /> : <span className="text-2xl opacity-30">🖼️</span>}
                    </div>
                    <div>
                      <input type="file" accept="image/*" id="logo-upload" className="hidden" onChange={(e) => { if (e.target.files?.[0]) setLogoFile(e.target.files[0]); }} />
                      <label htmlFor="logo-upload" className="px-4 py-2 bg-white border-2 border-stone-300 rounded-lg text-xs font-bold text-stone-700 cursor-pointer hover:bg-stone-50 transition-colors inline-block">
                        {t('lot2.hubSetup.selectImage')}
                      </label>
                      <p className="text-[10px] text-stone-500 mt-2">{t('lot2.hubSetup.logoHint')}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-6 animate-fade-in">
                <div className="border-l-4 border-[var(--color-cordel-ocre)] pl-4">
                  <h3 className="text-sm font-black uppercase text-stone-800">{t('lot2.hubSetup.step3Title')}</h3>
                  <p className="text-xs text-stone-500 mt-1">{t('lot2.hubSetup.step3Desc')}</p>
                </div>

                <div className="bg-stone-50 p-4 rounded-lg border border-stone-200">
                  <label className="block text-xs font-bold text-stone-800 mb-3 uppercase tracking-wider">{t('lot2.hubSetup.polesLabel')}</label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${wizardData.poles.percussion ? 'border-[var(--color-cordel-vert)] bg-green-50/50' : 'border-stone-200 bg-white'}`}>
                      <input type="checkbox" className="w-4 h-4 accent-[var(--color-cordel-vert)]" checked={wizardData.poles.percussion} onChange={() => handlePolesChange('percussion')} />
                      <span className="text-sm font-bold">🎵 {t('lot2.hubSetup.polePercussion')}</span>
                    </label>
                    <label className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${wizardData.poles.danse ? 'border-[var(--color-cordel-vert)] bg-green-50/50' : 'border-stone-200 bg-white'}`}>
                      <input type="checkbox" className="w-4 h-4 accent-[var(--color-cordel-vert)]" checked={wizardData.poles.danse} onChange={() => handlePolesChange('danse')} />
                      <span className="text-sm font-bold">🎭 {t('lot2.hubSetup.poleDance')}</span>
                    </label>
                    <label className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${wizardData.poles.chant ? 'border-[var(--color-cordel-vert)] bg-green-50/50' : 'border-stone-200 bg-white'}`}>
                      <input type="checkbox" className="w-4 h-4 accent-[var(--color-cordel-vert)]" checked={wizardData.poles.chant} onChange={() => handlePolesChange('chant')} />
                      <span className="text-sm font-bold">🎤 {t('lot2.hubSetup.poleVoice')}</span>
                    </label>
                  </div>
                  <p className="text-[10px] text-stone-500 mt-3 font-medium">{t('lot2.hubSetup.polesHint')}</p>
                </div>

                <div className="bg-stone-50 p-4 rounded-lg border border-stone-200">
                  <label className="block text-xs font-bold text-stone-800 mb-3 uppercase tracking-wider">{t('lot2.hubSetup.terminologyLabel')}</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" name="genre" value="feminin" checked={wizardData.genre === 'feminin'} onChange={() => updateData('genre', 'feminin')} className="w-4 h-4 accent-[var(--color-cordel-ocre)]" />
                      <span className="text-sm font-bold text-stone-700">{t('lot2.hubSetup.termFem')}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" name="genre" value="masculin" checked={wizardData.genre === 'masculin'} onChange={() => updateData('genre', 'masculin')} className="w-4 h-4 accent-[var(--color-cordel-ocre)]" />
                      <span className="text-sm font-bold text-stone-700">{t('lot2.hubSetup.termMasc')}</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </form>
        </div>

        <div className="flex-shrink-0 p-4 border-t border-dashed border-stone-300 flex items-center justify-between bg-stone-50">
          <button
            type="button"
            onClick={handlePrevStep}
            disabled={currentStep === 1 || saving}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg border transition-all cursor-pointer ${
              currentStep === 1
                ? 'opacity-40 border-stone-200 text-stone-400 cursor-not-allowed'
                : 'bg-white hover:bg-stone-100 border-stone-300 text-stone-800'
            }`}
          >
            ⬅️ {t('lot2.hubSetup.btnPrev')}
          </button>

          <CordelButton form="hub-setup-form" type="submit" variant="vert" disabled={saving} className="px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
            {saving
              ? `⏳ ${t('lot2.hubSetup.btnCreating')}`
              : (currentStep === 3 ? `🚀 ${t('lot2.hubSetup.btnFinish')}` : `${t('lot2.hubSetup.btnNext')} ➡️`)}
          </CordelButton>
        </div>
      </div>
    </div>
  );
}
