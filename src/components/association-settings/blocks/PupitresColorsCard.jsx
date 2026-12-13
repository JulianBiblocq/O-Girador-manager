import React from 'react';
import CordelCard from '../../CordelCard';

/**
 * Carte de personnalisation des couleurs des pupitres / instruments.
 * Extraite de InstrumentsCatalogBlock.jsx pour préserver la modularité (mode cliquet).
 */
export default function PupitresColorsCard({
  allPupitres = [],
  pupitresColors = {},
  handleColorChange,
  saving = false,
  tFunc
}) {
  const cordelPalette = [
    { hex: '#8b2a1a', label: tFunc('settings.organization.instrumentsCatalogBlock.terracotta') },
    { hex: '#d99f4d', label: tFunc('settings.organization.instrumentsCatalogBlock.ocre') },
    { hex: '#2d4a36', label: tFunc('settings.organization.instrumentsCatalogBlock.feuillage') },
    { hex: '#6e473b', label: tFunc('settings.organization.instrumentsCatalogBlock.ecorce') },
    { hex: '#3b5d6e', label: tFunc('settings.organization.instrumentsCatalogBlock.patine') },
    { hex: '#21201f', label: tFunc('settings.organization.instrumentsCatalogBlock.encre') },
    { hex: '#8c857b', label: tFunc('settings.organization.instrumentsCatalogBlock.ficelle') }
  ];

  return (
    <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5 mt-4">
      <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-3 flex items-center gap-1.5">
        {tFunc('settings.organization.instrumentsCatalogBlock.couleursDesPupitresInstruments')}
      </h3>
      <p className="text-[10px] text-cordel-master-dark/75 mb-4 text-left leading-relaxed">
        {tFunc('settings.organization.instrumentsCatalogBlock.configurezLesCouleursDesPupitres')}
      </p>

      <div className="flex flex-col gap-4 text-left">
        {allPupitres.map((pupitre) => {
          const activeColor = pupitresColors[pupitre] || '#8c857b';
          return (
            <div
              key={pupitre}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-dashed border-cordel-master-dark/10 last:border-b-0 last:pb-0"
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-4 h-4 rounded-full border border-encre-noire/35 shadow-[1px_1px_0px_0px_rgba(24,23,22,0.15)] shrink-0"
                  style={{ backgroundColor: activeColor }}
                />
                <span className="font-extrabold text-xs text-encre-noire">{pupitre}</span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Palette de couleurs Cordel */}
                <div className="flex items-center gap-1">
                  {cordelPalette.map((color) => {
                    const isSelected = activeColor.toLowerCase() === color.hex.toLowerCase();
                    return (
                      <button
                        key={color.hex}
                        type="button"
                        onClick={() => handleColorChange(pupitre, color.hex)}
                        disabled={saving}
                        className={`w-5 h-5 rounded-full border cursor-pointer transition-all hover:scale-105 active:scale-95 ${
                          isSelected
                            ? 'border-2 border-encre-noire ring-1 ring-encre-noire/40 scale-105'
                            : 'border-encre-noire/30 hover:border-encre-noire'
                        }`}
                        style={{ backgroundColor: color.hex }}
                        title={`${color.label} (${color.hex})`}
                      />
                    );
                  })}
                </div>

                <div className="w-px h-4 bg-cordel-master-dark/20 mx-1 hidden sm:block" />

                {/* Sélecteur de couleur personnalisée */}
                <label className="flex items-center gap-1.5 cursor-pointer text-[10px] font-bold text-cordel-master-dark/80 hover:text-encre-noire">
                  <input
                    type="color"
                    value={activeColor.startsWith('#') && activeColor.length === 7 ? activeColor : '#8c857b'}
                    onChange={(e) => handleColorChange(pupitre, e.target.value)}
                    disabled={saving}
                    className="w-5 h-5 p-0.5 rounded border border-encre-noire/30 bg-transparent cursor-pointer"
                  />
                  <span>{tFunc('settings.organization.instrumentsCatalogBlock.perso')}</span>
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </CordelCard>
  );
}
