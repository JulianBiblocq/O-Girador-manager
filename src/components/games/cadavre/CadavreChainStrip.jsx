import React from 'react';
import PatternVisualizer from '../../pedagogy/PatternVisualizer';

/**
 * Frise Cordel horizontale résumant les maillons assemblés avant le vote du Conseil de la Roda.
 */
export default function CadavreChainStrip({ chain = {} }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 pt-1">
      <div className="min-w-[130px] flex-1 p-2.5 bg-white border border-cordel-master-dark/30 rounded shadow-sm text-center">
        <span className="text-[9px] font-mono font-bold text-cordel-wood uppercase block">1. Morceau</span>
        <span className="text-xs font-black text-encre-noire block mt-0.5 truncate">
          {chain.piece?.titre || 'Inconnu'}
        </span>
      </div>
      <div className="min-w-[130px] flex-1 p-2.5 bg-white border border-cordel-master-dark/30 rounded shadow-sm text-center">
        <span className="text-[9px] font-mono font-bold text-cordel-wood uppercase block">2. Pupitre</span>
        <span className="text-xs font-black text-encre-noire block mt-0.5 truncate">
          {chain.instrument || 'Inconnu'}
        </span>
      </div>
      <div className="min-w-[160px] flex-[1.4] p-2 bg-white border border-cordel-master-dark/30 rounded shadow-sm flex flex-col items-center">
        <span className="text-[9px] font-mono font-bold text-cordel-wood uppercase block">3. Tablature</span>
        {chain.patternChoice?.pattern ? (
          <PatternVisualizer patternArray={chain.patternChoice.pattern} beatResolution={4} />
        ) : (
          <span className="text-[10px] text-cordel-master-dark/60 mt-1">Non définie</span>
        )}
      </div>
      <div className="min-w-[140px] flex-1 p-2.5 bg-white border border-cordel-master-dark/30 rounded shadow-sm text-center">
        <span className="text-[9px] font-mono font-bold text-cordel-wood uppercase block">4. Signal Mestre</span>
        <span className="text-xs font-black text-encre-noire block mt-0.5 truncate">
          {chain.signalChoice?.signal?.name || chain.signalChoice?.signal?.nom || 'Inconnu'}
        </span>
      </div>
      {chain.bonusChoice && (
        <div className="min-w-[140px] flex-1 p-2.5 bg-white border border-cordel-master-dark/30 rounded shadow-sm text-center">
          <span className="text-[9px] font-mono font-bold text-cordel-wood uppercase block">5. Bonus</span>
          <span className="text-[10px] font-bold text-encre-noire block mt-0.5 truncate">
            {chain.bonusChoice.bonusText}
          </span>
        </div>
      )}
    </div>
  );
}
