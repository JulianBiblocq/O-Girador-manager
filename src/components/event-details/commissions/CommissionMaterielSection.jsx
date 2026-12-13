import React, { useState } from 'react';
import { useTranslation } from '../../LanguageContext';

const STATUS_MATERIEL_OPTIONS = [
  { value: 'a_trouver', labelKey: 'eventCommissionsUi.matOptionToFind', color: 'bg-amber-100 text-amber-900 border-[var(--color-cordel-ocre)]' },
  { value: 'reserve', labelKey: 'eventCommissionsUi.matOptionReserved', color: 'bg-blue-100 text-blue-900 border-blue-400' },
  { value: 'au_local', labelKey: 'eventCommissionsUi.matOptionAtLocal', color: 'bg-emerald-100 text-emerald-900 border-[var(--color-cordel-vert)]' }
];

/**
 * Sous-composant du tiroir « Matériel & Outillage ».
 * Checklist logistique des besoins matériels (valeurs de statut invariantes Firestore).
 */
export default function CommissionMaterielSection({
  besoins = [],
  onChangeBesoins
}) {
  const { t } = useTranslation();
  const [article, setArticle] = useState('');
  const [quantite, setQuantite] = useState(1);
  const [apportePar, setApportePar] = useState('');
  const [status, setStatus] = useState('a_trouver');

  const handleAddBesoin = (e) => {
    e.preventDefault();
    if (!article.trim()) return;

    const newBesoin = {
      id: `mat_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      article: article.trim(),
      quantite: Number(quantite) || 1,
      apportePar: apportePar.trim() || '',
      status: status || 'a_trouver'
    };

    onChangeBesoins([...besoins, newBesoin]);
    setArticle('');
    setQuantite(1);
    setApportePar('');
    setStatus('a_trouver');
  };

  const handleStatusChange = (id, newStatus) => {
    onChangeBesoins(besoins.map((b) => (b.id === id ? { ...b, status: newStatus } : b)));
  };

  const handleDeleteBesoin = (id) => {
    onChangeBesoins(besoins.filter((b) => b.id !== id));
  };

  const sectionHeading = besoins.length > 1
    ? t('eventCommissionsUi.materielSectionTitleMany', { count: besoins.length })
    : t('eventCommissionsUi.materielSectionTitleOne', { count: besoins.length });

  return (
    <div className="flex flex-col gap-3 p-3 bg-cordel-bg/50 rounded-lg border border-encre-noire/20 text-xs">
      <div className="flex items-center justify-between">
        <h4 className="font-black uppercase text-encre-noire flex items-center gap-1.5">
          <span>📦</span> {sectionHeading}
        </h4>
      </div>

      {/* Liste des matériels */}
      <div className="flex flex-col gap-2 max-h-52 overflow-y-auto pr-1">
        {besoins.length === 0 ? (
          <p className="text-[11px] text-stone-500 italic p-2 text-center">
            {t('eventCommissionsUi.materielEmpty')}
          </p>
        ) : (
          besoins.map((item) => {
            const currentStatus = STATUS_MATERIEL_OPTIONS.find((s) => s.value === item.status) || STATUS_MATERIEL_OPTIONS[0];

            return (
              <div
                key={item.id}
                className="flex items-center justify-between p-2 rounded border border-encre-noire/20 bg-white"
              >
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-encre-noire">
                      {item.quantite > 1 ? `(${item.quantite}x) ` : ''}{item.article}
                    </span>
                    <select
                      value={item.status}
                      onChange={(e) => handleStatusChange(item.id, e.target.value)}
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${currentStatus.color}`}
                    >
                      {STATUS_MATERIEL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {t(opt.labelKey)}
                        </option>
                      ))}
                    </select>
                  </div>
                  {item.apportePar && (
                    <span className="text-[10px] text-stone-500 mt-0.5">
                      {t('eventCommissionsUi.materielProvidedBy', { name: item.apportePar })}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteBesoin(item.id)}
                  className="text-stone-400 hover:text-[var(--color-cordel-rouge)] p-1 text-xs"
                  title={t('eventCommissionsUi.materielDeleteTitle')}
                >
                  ✕
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Formulaire ajout matériel */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-encre-noire/10">
        <input
          type="text"
          placeholder={t('eventCommissionsUi.materielArticlePlaceholder')}
          value={article}
          onChange={(e) => setArticle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              handleAddBesoin(e);
            }
          }}
          className="flex-1 min-w-[140px] px-2 py-1.5 rounded border border-encre-noire/30 bg-white text-xs"
        />
        <input
          type="number"
          min="1"
          max="100"
          value={quantite}
          onChange={(e) => setQuantite(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              handleAddBesoin(e);
            }
          }}
          className="w-14 px-1.5 py-1.5 rounded border border-encre-noire/30 bg-white text-xs"
          title={t('eventCommissionsUi.materielQuantityTitle')}
        />
        <input
          type="text"
          placeholder={t('eventCommissionsUi.materielBroughtByPlaceholder')}
          value={apportePar}
          onChange={(e) => setApportePar(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              handleAddBesoin(e);
            }
          }}
          className="w-28 px-2 py-1.5 rounded border border-encre-noire/30 bg-white text-xs"
        />
        <button
          type="button"
          onClick={handleAddBesoin}
          disabled={!article.trim()}
          className="px-3 py-1.5 font-black rounded border border-encre-noire bg-[var(--color-cordel-vert)] text-white hover:opacity-90 disabled:opacity-40 cursor-pointer"
        >
          {t('eventCommissionsUi.materielAddBtn')}
        </button>
      </div>
    </div>
  );
}
