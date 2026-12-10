/**
 * Carte formulaire d'ajout / édition d'un signal du Mestre (< 90 lignes utiles).
 * Extrait de MestreSignalsManager.jsx pour sortir du Mode Cliquet.
 */
import React from 'react';
import CordelCard from '../CordelCard';
import { useTranslation } from '../LanguageContext';

export default function MestreSignalFormCard({
  editingId,
  formData,
  saving,
  onInputChange,
  onReset,
  onSubmit
}) {
  const { t } = useTranslation();

  return (
    <CordelCard variant="default" className="p-5">
      <h4 className="font-black text-xs uppercase tracking-widest text-cordel-wood mb-4 pb-2 border-b-2 border-dashed border-cordel-wood/30">
        {editingId ? `✏️ ${t('pedagogy.btnSaveSignal')}` : `➕ ${t('pedagogy.btnCreateSignal')}`}
      </h4>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div>
          <label className="block text-[10px] font-black uppercase text-encre-noire/60 mb-1">
            {t('pedagogy.cards.nomDuSignal')}
          </label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={onInputChange}
            placeholder={t('pedagogy.signalNamePlaceholder')}
            className="w-full p-2 text-xs border-2 border-encre-noire/20 rounded focus:outline-none focus:border-cordel-wood bg-[#fdfaf2]"
            required
          />
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase text-encre-noire/60 mb-1">
            {t('mestre.pedagogy.signalTypeLabel')}
          </label>
          <select
            name="type"
            value={formData.type}
            onChange={onInputChange}
            className="w-full p-2 text-xs border-2 border-encre-noire/20 rounded focus:outline-none focus:border-cordel-wood bg-[#fdfaf2]"
          >
            <option value="visuel">{t('pedagogy.cards.visuelGesteMainRegard')}</option>
            <option value="sonore">{t('pedagogy.cards.sonoreSiffletApitoVoix')}</option>
            <option value="autre">{t('pedagogy.cards.autre')}</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase text-encre-noire/60 mb-1">
            {t('pedagogy.cards.descriptionGeste')}
          </label>
          <textarea
            name="description"
            value={formData.description}
            onChange={onInputChange}
            placeholder={t('pedagogy.signalInstructionPlaceholder')}
            className="w-full p-2 text-xs border-2 border-encre-noire/20 rounded focus:outline-none focus:border-cordel-wood bg-[#fdfaf2] min-h-[80px]"
            required
          />
        </div>

        <div>
          <label className="block text-[10px] font-black uppercase text-encre-noire/60 mb-1">
            {t('pedagogy.cards.urlDeLImageGif')}
          </label>
          <input
            type="url"
            name="imageUrl"
            value={formData.imageUrl}
            onChange={onInputChange}
            placeholder="https://..."
            className="w-full p-2 text-xs border-2 border-encre-noire/20 rounded focus:outline-none focus:border-cordel-wood bg-[#fdfaf2]"
          />
        </div>

        <div className="flex gap-2 mt-2">
          {editingId && (
            <button
              type="button"
              onClick={onReset}
              className="flex-1 py-2 text-[10px] font-black uppercase border-2 border-encre-noire/20 text-encre-noire/60 rounded hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              {t('pedagogy.cards.annuler')}
            </button>
          )}
          <button
            type="submit"
            disabled={saving || !formData.name.trim()}
            className="flex-1 py-2 text-[10px] font-black uppercase bg-cordel-wood text-white rounded shadow hover:bg-[#6a1f12] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving ? '...' : t('pedagogy.btnSaveSignal')}
          </button>
        </div>
      </form>
    </CordelCard>
  );
}
