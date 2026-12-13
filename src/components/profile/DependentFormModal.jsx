import React, { useState, useEffect } from 'react';
import CordelButton from '../CordelButton';
import { DEFAULT_CUSTOM_CATEGORIES } from '../../utils/categoryUtils';
import useModalEscape from '../../hooks/useModalEscape';
import { useTerminologyContext } from '../TerminologyContext';

export default function DependentFormModal({
  isOpen,
  onClose,
  onSave,
  initialData = null,
  instrumentsDisponibles = [],
  customCategories = DEFAULT_CUSTOM_CATEGORIES,
  saving = false,
  t = (k) => k
}) {
  const { hasDanceSection } = useTerminologyContext();
  const isEditing = !!initialData?.id;

  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [dateNaissance, setDateNaissance] = useState('');
  const [instrumentsJoues, setInstrumentsJoues] = useState([]);
  const [niveau, setNiveau] = useState('debutant');
  const [niveauDanse, setNiveauDanse] = useState('aucun');
  const [niveauxParInstrument, setNiveauxParInstrument] = useState({});
  const [formError, setFormError] = useState('');

  const niveauxOptions = customCategories && customCategories.length > 0 ? customCategories : ['debutant', 'confirme'];

  useModalEscape(isOpen, onClose, saving);

  useEffect(() => {
    setPrenom(initialData?.prenom || '');
    setNom(initialData?.nom || '');
    setDateNaissance(initialData?.dateNaissance || '');
    setInstrumentsJoues(initialData?.instrumentsJoues || (initialData?.instrument ? [initialData.instrument] : []));
    setNiveauxParInstrument(initialData?.niveauxParInstrument || {});
    setNiveau(initialData?.niveau || 'debutant');
    setNiveauDanse(initialData?.niveauDanse || 'aucun');
    setFormError('');
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleInstrumentToggle = (inst) => {
    setInstrumentsJoues((prev) => {
      if (prev.includes(inst)) {
        const next = prev.filter((i) => i !== inst);
        setNiveauxParInstrument((nPrev) => {
          const { [inst]: _removed, ...rest } = nPrev;
          return rest;
        });
        return next;
      }
      return [...prev, inst];
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!prenom.trim() || !nom.trim()) {
      setFormError(t('profileUi.dependentNamesRequired'));
      return;
    }

    setFormError('');
    try {
      await onSave({
        id: initialData?.id,
        prenom,
        nom,
        dateNaissance,
        instrumentsJoues,
        instrument: instrumentsJoues[0] || '',
        niveauxParInstrument,
        niveau,
        niveauDanse
      });
      onClose();
    } catch (err) {
      console.error('Erreur enregistrement dépendant :', err);
      setFormError(err.message || t('common.saveError'));
    }
  };

  const hasDanse = hasDanceSection && instrumentsJoues.some((inst) => inst.toLowerCase().includes('danse'));
  const visibleInstruments = hasDanceSection
    ? instrumentsDisponibles
    : (instrumentsDisponibles || []).filter((inst) => !String(inst || '').toLowerCase().includes('danse'));

  return (
    <div
      tabIndex={-1}
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 select-none outline-none animate-fade-in"
    >
      <div className="relative bg-[var(--theme-bg)] max-w-md w-full rounded-lg shadow-xl border-4 border-encre-noire max-h-[90dvh] flex flex-col overflow-hidden text-left mt-2 sm:mt-0">
        {/* 1. Header (Fixe) */}
        <div className="shrink-0 p-4 border-b-2 border-dashed border-cordel-master-dark/30 flex items-start justify-between gap-3 bg-cordel-bg-light select-none">
          <div className="flex-1 min-w-0 pr-2">
            <h3 className="font-black text-sm uppercase tracking-wider text-cordel-wood flex items-center gap-2 break-words">
              <span>👶</span> {isEditing ? t('profileUi.dependentEditTitle') : t('profileUi.dependentAddTitle')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -mt-2 rounded-lg text-encre-noire hover:text-cordel-wood hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer shrink-0 select-none touch-manipulation"
            title={t('profileUi.closeEscTitle')}
            aria-label={t('common.close')}
          >
            <span className="text-xl font-black leading-none pointer-events-none">✕</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4 text-xs">
            {formError && (
              <div className="text-xs font-bold text-red-600 bg-red-50 p-2.5 rounded border border-dashed border-red-400">
                ⚠️ {formError}
              </div>
            )}

            <div>
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-cordel-master-dark block mb-1">
                {t('userProfile.firstName')} <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                placeholder={t('profileUi.dependentFirstNamePlaceholder')}
                className="theme-input text-xs w-full py-2 px-3 bg-cordel-bg-light border-encre-noire/30 font-bold"
              />
            </div>

            <div>
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-cordel-master-dark block mb-1">
                {t('userProfile.lastName')} <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder={t('onboardingUi.lastNamePlaceholder')}
                className="theme-input text-xs w-full py-2 px-3 bg-cordel-bg-light border-encre-noire/30 font-bold"
              />
            </div>

            <div>
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-cordel-master-dark block mb-1">
                {t('userProfile.birthdate')}
              </label>
              <input
                type="date"
                value={dateNaissance}
                onChange={(e) => setDateNaissance(e.target.value)}
                className="theme-input text-xs w-full py-2 px-3 bg-cordel-bg-light border-encre-noire/30 font-bold"
              />
            </div>

            <div>
              <label className="text-[10px] font-extrabold uppercase tracking-wider text-cordel-master-dark block mb-1">
                {t('profileUi.instrumentsPlayedLabel')}
              </label>
              <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto p-2 bg-cordel-bg-light/60 border border-encre-noire/20 rounded">
                {visibleInstruments.map((inst) => (
                  <label key={inst} className="flex items-center gap-2 text-xs cursor-pointer select-none py-1 px-1.5 hover:bg-black/5 rounded">
                    <input
                      type="checkbox"
                      checked={instrumentsJoues.includes(inst)}
                      onChange={() => handleInstrumentToggle(inst)}
                      className="rounded text-cordel-wood focus:ring-0 cursor-pointer"
                    />
                    <span>{inst}</span>
                  </label>
                ))}
              </div>
            </div>

            {instrumentsJoues.length > 0 && (
              <div className="p-2.5 rounded bg-amber-50 dark:bg-amber-950/30 border border-cordel-wood/30 flex flex-col gap-2">
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-cordel-master-dark block mb-1">
                  {t('profileUi.levelPerInstrumentLabel')}
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {instrumentsJoues.map((inst) => (
                    <div key={inst} className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-cordel-wood">{inst}</span>
                      <select
                        value={niveauxParInstrument[inst] || 'debutant'}
                        onChange={(e) => setNiveauxParInstrument((prev) => ({ ...prev, [inst]: e.target.value }))}
                        className="theme-input text-[10px] font-bold py-1 px-1.5 w-32 bg-white"
                      >
                        <option value="debutant">{t('userProfile.levelBeginner')}</option>
                        {niveauxOptions.filter((cat) => cat.toLowerCase() !== 'debutant').map((cat) => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-extrabold uppercase tracking-wider text-cordel-master-dark block mb-1">
                  {t('profileUi.percussionLevelLabel')}
                </label>
                <select
                  value={niveau}
                  onChange={(e) => setNiveau(e.target.value)}
                  className="theme-input text-xs w-full py-2 px-2 bg-cordel-bg-light border-encre-noire/30 font-bold"
                >
                  <option value="aucun">🎵 {t('profileUi.noneLabel')}</option>
                  {customCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {hasDanse && (
                <div>
                  <label className="text-[10px] font-extrabold uppercase tracking-wider text-cordel-master-dark block mb-1">
                    {t('profileUi.danceLevelLabel')}
                  </label>
                  <select
                    value={niveauDanse}
                    onChange={(e) => setNiveauDanse(e.target.value)}
                    className="theme-input text-xs w-full py-2 px-2 bg-cordel-bg-light border-encre-noire/30 font-bold"
                  >
                    <option value="aucun">💃 {t('profileUi.noneLabel')}</option>
                    {customCategories.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0 p-4 border-t border-dashed border-cordel-master-dark/20 flex gap-2 justify-end bg-[var(--theme-bg)] pb-[max(env(safe-area-inset-bottom),1rem)]">
            <CordelButton
              type="button"
              variant="default"
              onClick={onClose}
              disabled={saving}
              className="text-xs px-4 py-2 shrink-0"
            >
              {t('common.cancel')}
            </CordelButton>
            <CordelButton
              type="submit"
              variant="vert"
              disabled={saving}
              className="text-xs px-5 py-2 font-bold uppercase tracking-wider shrink-0"
            >
              {saving
                ? t('onboarding.saving')
                : (isEditing ? t('profileUi.updateBtn') : t('profileUi.createProfileBtn'))}
            </CordelButton>
          </div>
        </form>
      </div>
    </div>
  );
}
