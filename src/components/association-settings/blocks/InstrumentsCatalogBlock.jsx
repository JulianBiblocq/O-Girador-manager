import React, { useState, useMemo } from 'react';
import CordelCard from '../../CordelCard';
import CordelButton from '../../CordelButton';
import { useTranslation } from '../../LanguageContext';
import { computePupitresList } from '../../../utils/tagUtils';
import {
  normalizePupitreKey,
  resolvePupitreSpecialtiesMap,
  createDisabledPupitreSpecialtyConfig
} from '../../../utils/pupitreSpecialtiesUtils';
import PupitreSpecialtyDrawer from './PupitreSpecialtyDrawer';
import PupitresColorsCard from './PupitresColorsCard';

export default function InstrumentsCatalogBlock({ formData = {}, handleChange, saving, t }) {
  const { t: tHook } = useTranslation();
  const tFunc = t || tHook;
  const safeFormData = formData || {};
  const { instrumentsDisponibles = [], linkedInstruments = [], pupitresColors = {} } = safeFormData;

  const rawPupitres = [
    'Mestre',
    ...linkedInstruments.map(g => {
      const instrumentsArray = g.instruments || (Array.isArray(g) ? g : [g.inst1, g.inst2]);
      return g.name ? g.name.trim() : instrumentsArray.join(' + ');
    }).filter(Boolean),
    ...instrumentsDisponibles.filter(inst => {
      const isInLinked = linkedInstruments.some(g => {
        const instrumentsArray = g.instruments || (Array.isArray(g) ? g : [g.inst1, g.inst2]);
        return instrumentsArray.includes(inst);
      });
      return !isInLinked;
    })
  ];

  const seen = new Set();
  const allPupitres = rawPupitres.filter(p => {
    const lower = p.toLowerCase().trim();
    if (seen.has(lower)) return false;
    seen.add(lower);
    return true;
  });

  const consolidatedPupitres = useMemo(
    () => computePupitresList(instrumentsDisponibles, linkedInstruments),
    [instrumentsDisponibles, linkedInstruments]
  );

  const specialtiesMap = useMemo(
    () => resolvePupitreSpecialtiesMap(formData || {}),
    [formData]
  );

  const handlePupitreSpecialtyChange = (pupitreName, nextConfig) => {
    const key = normalizePupitreKey(pupitreName);
    if (!key) return;
    handleChange('pupitreSpecialties', {
      ...specialtiesMap,
      [key]: nextConfig
    });
  };

  const handleColorChange = (pupitreName, hexColor) => {
    const updated = {
      ...pupitresColors,
      [pupitreName]: hexColor
    };
    handleChange('pupitresColors', updated);
  };

  const [newInstrument, setNewInstrument] = useState('');
  const [newPupitreName, setNewPupitreName] = useState('');
  const [selectedInstrumentsForLink, setSelectedInstrumentsForLink] = useState([]);

  const handleAddInstrument = () => {
    const trimmed = newInstrument.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    if (lower === 'danse' || lower === 'mestre' || lower === 'direction') {
      alert(tFunc('settings.organization.instrumentsCatalogBlock.laDanseEstGereeNativement'));
      return;
    }
    if (instrumentsDisponibles.includes(trimmed)) {
      alert(tFunc('settings.organization.instrumentsCatalogBlock.cetInstrumentExisteDeja'));
      return;
    }
    handleChange('instrumentsDisponibles', [...instrumentsDisponibles, trimmed]);
    setNewInstrument('');
  };

  const handleRemoveInstrument = (instToRemove) => {
    const updatedInsts = instrumentsDisponibles.filter(i => i !== instToRemove);
    handleChange('instrumentsDisponibles', updatedInsts);

    const updatedLinks = linkedInstruments.filter(group => {
      const insts = group.instruments || (Array.isArray(group) ? group : [group.inst1, group.inst2]);
      return !insts.includes(instToRemove);
    });
    handleChange('linkedInstruments', updatedLinks);
  };

  const handleLinkInstruments = () => {
    if (selectedInstrumentsForLink.length < 2) return;
    
    const sortedGroup = [...selectedInstrumentsForLink].sort();
    
    const exists = linkedInstruments.some(group => {
      const g = group.instruments || (Array.isArray(group) ? group : [group.inst1, group.inst2]);
      if (g.length !== sortedGroup.length) return false;
      const sortedG = [...g].sort();
      return sortedG.every((val, index) => val === sortedGroup[index]);
    });
    
    if (exists) {
      alert(tFunc('settings.organization.instrumentsCatalogBlock.cetteLiaisonExisteDeja'));
      return;
    }
    
    const defaultName = sortedGroup.join(' & ');
    const pupitreObj = {
      id: `pupitre_${Date.now()}`,
      name: newPupitreName.trim() || defaultName,
      instruments: sortedGroup
    };
    
    handleChange('linkedInstruments', [...linkedInstruments, pupitreObj]);
    setSelectedInstrumentsForLink([]);
    setNewPupitreName('');
  };

  const handleRemoveLink = (indexToRemove) => {
    handleChange('linkedInstruments', linkedInstruments.filter((_, idx) => idx !== indexToRemove));
  };

  return (
    <>
      <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
        <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-3">
          {tFunc('settings.organization.instrumentsCatalogBlock.pupitresInstruments')}
        </h3>
        
        <div className="flex flex-col gap-2 pb-3 border-b border-dashed border-cordel-master-dark/15 text-left">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cordel-master-dark">
            {tFunc('settings.organization.instrumentsCatalogBlock.ajouterUnInstrument')}
          </span>
          <div className="flex gap-2">
            <input 
              type="text"
              value={newInstrument}
              onChange={(e) => setNewInstrument(e.target.value)}
              placeholder={tFunc('settings.organization.instrumentsCatalogBlock.exAgbeChant')}
              className="theme-input text-xs font-bold py-1.5 flex-1 bg-cordel-bg-light"
            />
            <CordelButton 
              type="button"
              variant="ocre"
              useExtremeBorder={true}
              onClick={handleAddInstrument}
              disabled={saving}
              className="text-[10px] px-3 uppercase tracking-widest font-black shrink-0"
            >
              {tFunc('settings.organization.instrumentsCatalogBlock.ajouter')}
            </CordelButton>
          </div>
          <p className="text-[10px] text-cordel-master-dark/70 italic mt-0.5">
            💡 <strong>{tFunc('settings.organization.instrumentsCatalogBlock.precision')}</strong>{tFunc('settings.organization.instrumentsCatalogBlock.configurezUniquementLesInstrumentsPhysiques')} <strong>{tFunc('settings.organization.instrumentsCatalogBlock.danse')}</strong> {tFunc('settings.organization.instrumentsCatalogBlock.disciplineAutonomeEtLe')} <strong>{tFunc('settings.organization.instrumentsCatalogBlock.mestre')}</strong> {tFunc('settings.organization.instrumentsCatalogBlock.roleDeDirectionSontGeres')}
          </p>
        </div>

        {/* Instruments list */}
        <div className="flex flex-col gap-2 mt-3 text-left">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cordel-master-dark mb-1">
            {tFunc('settings.organization.instrumentsCatalogBlock.instrumentsConfigures')}
          </span>
          {instrumentsDisponibles.length === 0 ? (
            <span className="text-[10px] italic opacity-60">
              {tFunc('settings.organization.instrumentsCatalogBlock.aucunInstrumentConfigure')}
            </span>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
              {instrumentsDisponibles.map((inst, index) => (
                <span 
                  key={inst + index}
                  className="theme-stamp-badge theme-stamp-badge-wood text-[9px] px-2 py-0.5 border-dashed flex items-center gap-1.5"
                >
                  {inst}
                  <button 
                    type="button"
                    onClick={() => handleRemoveInstrument(inst)}
                    className="text-[9px] hover:text-red-500 font-bold ml-1 cursor-pointer select-none"
                    title={tFunc('settings.organization.instrumentsCatalogBlock.supprimer')}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </CordelCard>

      <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5 mt-4">
        <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-3">
          🔗 {tFunc('settings.organization.instrumentsCatalogBlock.instrumentsLiesPupitres')}
        </h3>
        
        {/* Form to link instruments */}
        <div className="flex flex-col gap-3 pb-3 border-b border-dashed border-cordel-master-dark/15 text-xs">
          <div className="flex flex-col gap-2 text-left">
            <div className="flex flex-col gap-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark">
                {tFunc('settings.organization.instrumentsCatalogBlock.nomDuPupitreOptionnel')}
              </label>
              <input 
                type="text"
                value={newPupitreName}
                onChange={(e) => setNewPupitreName(e.target.value)}
                placeholder={tFunc('settings.organization.instrumentsCatalogBlock.nomDuPupitreOptionnel')}
                className="theme-input text-xs font-bold py-1.5 bg-cordel-bg-light w-full"
              />
            </div>

            <div className="flex flex-col gap-1 mt-1">
              <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark mb-1">
                {tFunc('settings.organization.instrumentsCatalogBlock.selectionnerLesInstrumentsDuPupitre')}
              </label>
              <div className="flex flex-wrap gap-2 p-3 border-2 border-dashed border-[var(--cordel-border)] rounded-[4px_8px_3px_6px] bg-[var(--cordel-master-bg)] max-h-40 overflow-y-auto">
                {instrumentsDisponibles.map(inst => {
                  const isSelected = selectedInstrumentsForLink.includes(inst);
                  return (
                    <label 
                      key={inst} 
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[4px_8px_3px_6px] border border-[var(--cordel-border)] cursor-pointer select-none text-[10px] font-bold transition-all ${
                        isSelected 
                          ? 'bg-[var(--cordel-wood)] text-white shadow-sm' 
                          : 'bg-[var(--cordel-bg)] text-[var(--cordel-text)] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          if (isSelected) {
                            setSelectedInstrumentsForLink(prev => prev.filter(i => i !== inst));
                          } else {
                            setSelectedInstrumentsForLink(prev => [...prev, inst]);
                          }
                        }}
                        className="hidden"
                      />
                      {inst}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
          
          <div className="flex justify-end">
            <CordelButton 
              type="button"
              variant="ocre"
              useExtremeBorder={true}
              onClick={handleLinkInstruments}
              disabled={saving || selectedInstrumentsForLink.length < 2}
              className="py-1.5 text-[10px] px-3 uppercase tracking-widest font-black shrink-0"
            >
              {tFunc('settings.organization.instrumentsCatalogBlock.creerLePupitre')}
            </CordelButton>
          </div>
        </div>

        {/* Display configured groups */}
        <div className="flex flex-col gap-2 mt-3 text-left">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cordel-master-dark mb-1">
            {tFunc('settings.organization.instrumentsCatalogBlock.pupitresConfigures')}
          </span>
          {linkedInstruments.length === 0 ? (
            <span className="text-[10px] italic opacity-60">
              {tFunc('settings.organization.instrumentsCatalogBlock.aucunPupitreConfigurePourLe')}
            </span>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
              {linkedInstruments.map((group, index) => {
                const instrumentsArray = group.instruments || (Array.isArray(group) ? group : [group.inst1, group.inst2]);
                const groupLabel = group.name 
                  ? `${group.name} (${instrumentsArray.join(' + ')})` 
                  : instrumentsArray.join(' + ');
                return (
                  <span 
                    key={index}
                    className="theme-stamp-badge theme-stamp-badge-wood text-[9px] px-2 py-0.5 border-dashed flex items-center gap-1.5"
                  >
                    {groupLabel}
                    <button 
                      type="button"
                      onClick={() => handleRemoveLink(index)}
                      className="text-[9px] hover:text-red-500 font-bold ml-1 cursor-pointer select-none"
                      title={tFunc('settings.organization.instrumentsCatalogBlock.supprimer')}
                    >
                      ✕
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </CordelCard>

      {/* Sous-rôles / Spécialités configurables par pupitre consolidé */}
      {consolidatedPupitres.length > 0 && (
        <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5 mt-4">
          <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-2">
            {tFunc('settings.organization.pupitreSpecialties.cardTitle')}
          </h3>
          <p className="text-[10px] text-cordel-master-dark/75 mb-3 text-left leading-relaxed">
            {tFunc('settings.organization.pupitreSpecialties.cardDescription')}
          </p>
          <div className="flex flex-col gap-2">
            {consolidatedPupitres.map((pupitreName) => {
              const key = normalizePupitreKey(pupitreName);
              const config = specialtiesMap[key] || createDisabledPupitreSpecialtyConfig();
              return (
                <PupitreSpecialtyDrawer
                  key={pupitreName}
                  pupitreName={pupitreName}
                  config={config}
                  onChangeConfig={(nextCfg) => handlePupitreSpecialtyChange(pupitreName, nextCfg)}
                  saving={saving}
                />
              );
            })}
          </div>
        </CordelCard>
      )}

      <PupitresColorsCard
        allPupitres={allPupitres}
        pupitresColors={pupitresColors}
        handleColorChange={handleColorChange}
        saving={saving}
        tFunc={tFunc}
      />
    </>
  );
}
