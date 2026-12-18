import React from 'react';
import { getSocialVideoThumbnail } from '../../utils/videoUtils';
import { useTranslation } from '../LanguageContext';

/**
 * Encart de saisie et sauvegarde du lien vidéo YouTube / réseaux d'un événement
 * dans le Studio Social (extrait de `StudioSocial.jsx`).
 */
export default function StudioVideoLinkBox({
  socialVideoUrl = '',
  onChangeUrl,
  onSave,
  saving = false
}) {
  const { t } = useTranslation();
  const hasThumbnail = Boolean(socialVideoUrl && getSocialVideoThumbnail(socialVideoUrl));

  return (
    <div className="flex flex-col gap-1.5 p-3 bg-cordel-bg-light border border-dashed border-cordel-master-dark/20 rounded-[5px]">
      <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark flex items-center justify-between">
        <span>🎬 {t('studio.communication.video')}</span>
        {hasThumbnail && (
          <span className="text-[9px] text-green-700 font-extrabold px-1.5 py-0.5 bg-green-100 border border-green-400 rounded select-none">
            {t('studio.communication.miniatureYoutubeDetectee')}
          </span>
        )}
      </label>
      <div className="flex gap-2 items-center">
        <input
          type="url"
          value={socialVideoUrl}
          onChange={(e) => onChangeUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=..."
          className="theme-input text-xs font-bold flex-1 bg-white"
        />
        <button
          type="button"
          onClick={onSave}
          disabled={saving || !socialVideoUrl.trim()}
          className="px-3 py-1.5 bg-cordel-wood text-white text-xs font-bold rounded-[3px_5px] shadow-[1px_1px_0px_0px_#181716] hover:brightness-105 cursor-pointer disabled:opacity-50 shrink-0"
        >
          {saving ? '...' : (t('common.save') || 'Enregistrer')}
        </button>
      </div>
      <p className="text-[9.5px] font-semibold text-cordel-master-dark/70 italic">
        {t('studio.communication.laMiniatureVideoSeraAutomatiquement')}
      </p>
    </div>
  );
}
