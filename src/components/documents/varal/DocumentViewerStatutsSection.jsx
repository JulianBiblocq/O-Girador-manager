import React from 'react';
import { useTranslation } from '../../LanguageContext';

/**
 * Sous-composant extrait de `DocumentViewerModal.jsx` affichant les Statuts constitutifs (<= 145 lignes utiles).
 */
export default function DocumentViewerStatutsSection({ docItem }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-4">
      {(docItem.siegeSocial || docItem.resume) && (
        <div className="bg-amber-50/80 border-2 border-dashed border-[var(--color-cordel-ocre,#c05621)]/40 p-4 rounded-[6px_10px_4px_8px] flex flex-col gap-2 text-xs">
          {docItem.siegeSocial && (
            <div className="flex items-center gap-2 text-stone-800 font-bold">
              <span>🏢</span>
              <span><strong>{t('studioVaralUi.statutsHeadquartersLabel')}</strong> {docItem.siegeSocial}</span>
            </div>
          )}
          {docItem.resume && (
            <p className="text-stone-700 leading-relaxed italic border-t border-dashed border-encre-noire/10 pt-2">
              {docItem.resume}
            </p>
          )}
        </div>
      )}

      {docItem.signataires?.length > 0 && (
        <div className="bg-white/80 p-3.5 rounded border border-dashed border-encre-noire/20 flex flex-col gap-1.5 text-xs">
          <span className="text-[9px] font-black uppercase tracking-wider text-cordel-wood">
            {t('studioVaralUi.statutsSignatoriesLabel')}
          </span>
          <div className="flex flex-wrap gap-2 mt-1">
            {docItem.signataires.map((sig, i) => (
              <div key={i} className="flex items-center gap-1.5 px-2.5 py-1 bg-neutral-100 rounded border border-encre-noire/15 text-xs font-bold text-stone-800">
                <span>{sig.role === 'Président' ? '👑' : sig.role === 'Secrétaire' ? '✒️' : '💰'}</span>
                <span>{sig.nom}</span>
                <span className="text-[9px] font-semibold text-stone-500 italic">({sig.role})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {docItem.points?.length > 0 ? (
        <div className="flex flex-col gap-3">
          {docItem.points.map((art, idx) => (
            <div key={art.id || idx} className="p-4 bg-white border-2 border-encre-noire/20 rounded-[4px_6px_3px_5px] shadow-xs flex flex-col gap-2 text-xs">
              <span className="font-extrabold text-cordel-wood border-b border-dashed border-encre-noire/15 pb-1 text-sm">
                📜 {art.titre}
              </span>
              <p className="opacity-90 leading-relaxed font-medium whitespace-pre-wrap pl-2 text-encre-noire">
                {art.notesCR || art.texte || art.contenu}
              </p>
            </div>
          ))}
        </div>
      ) : (docItem.contenuTexte || docItem.texte) ? (
        <div className="p-4 bg-white border border-encre-noire/20 rounded shadow-xs text-xs whitespace-pre-wrap leading-relaxed font-medium text-encre-noire">
          {docItem.contenuTexte || docItem.texte}
        </div>
      ) : null}
    </div>
  );
}
