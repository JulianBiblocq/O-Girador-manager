import React, { useState, useEffect } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelButton from '../CordelButton';
import { extractYouTubeVideoId } from '../common/LiteYouTubeEmbed';
import { useTranslation } from '../LanguageContext';

/**
 * Modale d'administration directe pour configurer la « Vidéo à la une » du Dashboard.
 * Permet d'ajouter, modifier, désactiver ou prévisualiser une vidéo YouTube sans quitter l'Accueil.
 */
export default function ModalVideoALaUne({ isOpen, onClose, videoALaUne, groupId }) {
  const { t } = useTranslation();
  const [url, setUrl] = useState('');
  const [titre, setTitre] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setUrl(videoALaUne?.url || '');
    setTitre(videoALaUne?.titre || '');
    setActive(videoALaUne?.active ?? true);
    setErrorMsg('');
    setSaving(false);
  }, [isOpen, videoALaUne]);

  if (!isOpen) return null;

  const currentVideoId = extractYouTubeVideoId(url);

  const handleSave = async (shouldBeActive = active) => {
    if (!groupId) {
      setErrorMsg(t('lot9Ui.modalVideoNoGroupError'));
      return;
    }
    const cleanUrl = url.trim();
    const cleanTitre = titre.trim();
    if (shouldBeActive && !cleanUrl) {
      setErrorMsg(t('lot9Ui.modalVideoMissingUrlError'));
      return;
    }
    if (shouldBeActive && !extractYouTubeVideoId(cleanUrl)) {
      setErrorMsg(t('lot9Ui.modalVideoUnrecognizedError'));
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      await updateDoc(doc(db, 'associations', groupId), {
        videoALaUne: { url: cleanUrl, titre: cleanTitre, active: Boolean(shouldBeActive) }
      });
      onClose();
    } catch (err) {
      console.error("ModalVideoALaUne - Erreur lors de la sauvegarde :", err);
      setErrorMsg(t('lot9Ui.modalVideoSaveError', { detail: err.message || String(err) }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in select-none outline-none"
    >
      <div className="max-w-lg w-full bg-cordel-bg text-left relative rounded-[8px_12px_10px_9px] border-2 border-encre-noire shadow-[4px_4px_0px_0px_#181716] overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-4 border-b-2 border-dashed border-cordel-master-dark/25 flex items-center justify-between bg-cordel-bg">
          <div className="flex items-center gap-2">
            <span className="text-xl">🎬</span>
            <div>
              <h3 className="font-heading font-black text-sm uppercase tracking-wide text-cordel-wood">
                {t('lot9Ui.featuredVideoHomeTitle')}
              </h3>
              <p className="text-[10px] text-cordel-master-dark/75 font-semibold">
                {t('lot9Ui.modalVideoSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="w-7 h-7 rounded border border-encre-noire/30 bg-white hover:bg-neutral-100 flex items-center justify-center font-bold text-xs text-encre-noire cursor-pointer disabled:opacity-50"
            title={t('common.close')}
          >
            ✕
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex flex-col gap-4">
          <div className="p-3 bg-white/70 border border-encre-noire/20 rounded flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-black uppercase text-encre-noire block">
                {t('lot9Ui.modalVideoStatusLabel')}
              </span>
              <span className="text-[10px] text-cordel-master-dark/75">
                {active ? t('lot9Ui.modalVideoVisibleDesc') : t('lot9Ui.modalVideoHiddenDesc')}
              </span>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-stone-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--color-cordel-vert,#2d6a4f)] relative"></div>
              <span className="text-xs font-bold text-encre-noire select-none">
                {active ? t('lot9Ui.modalVideoActive') : t('lot9Ui.modalVideoHidden')}
              </span>
            </label>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-cordel-master-dark mb-1">
              {t('lot9Ui.modalVideoUrlLabel')}
            </label>
            <input
              type="text"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setErrorMsg('');
              }}
              placeholder="https://www.youtube.com/watch?v=... / https://youtu.be/..."
              disabled={saving}
              className="w-full px-3 py-2 text-xs font-semibold bg-white border border-cordel-master-dark/30 rounded focus:outline-hidden focus:border-cordel-wood shadow-inner"
            />
            <p className="text-[10px] text-cordel-master-dark/65 mt-1 italic">
              {t('lot9Ui.modalVideoUrlHint')}
            </p>
          </div>

          {currentVideoId ? (
            <div className="flex flex-col gap-2 p-2.5 bg-emerald-50 border border-emerald-300 rounded">
              <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
                <span>✓</span>
                <span>{t('lot9Ui.modalVideoValidId')} <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-emerald-200">{currentVideoId}</code></span>
              </div>

              <div className="relative aspect-video w-full rounded overflow-hidden border border-encre-noire/30 bg-black">
                <img
                  src={`https://img.youtube.com/vi/${currentVideoId}/hqdefault.jpg`}
                  alt="YouTube"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                  <span className="w-10 h-10 rounded-full bg-[var(--color-cordel-rouge,#8b2a1a)] text-white flex items-center justify-center text-sm font-bold shadow-md pl-0.5">
                    ▶
                  </span>
                </div>
              </div>
            </div>
          ) : url.trim() ? (
            <div className="flex items-center gap-2 p-2 bg-amber-50 border border-amber-300 rounded text-[var(--color-cordel-ocre,#c05621)] text-xs font-bold">
              <span>⚠️</span>
              <span>{t('lot9Ui.modalVideoInvalidLink')}</span>
            </div>
          ) : null}

          <div>
            <label className="block text-[10px] font-black uppercase tracking-wider text-cordel-master-dark mb-1">
              {t('lot9Ui.modalVideoTitleLabel')}
            </label>
            <input
              type="text"
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder={t('lot9Ui.modalVideoTitlePlaceholder')}
              disabled={saving}
              className="w-full px-3 py-2 text-xs font-semibold bg-white border border-cordel-master-dark/30 rounded focus:outline-hidden focus:border-cordel-wood shadow-inner"
            />
          </div>

          {errorMsg && (
            <div className="p-2 bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold rounded">
              ⚠️ {errorMsg}
            </div>
          )}
        </div>

        <div className="p-3 border-t-2 border-dashed border-cordel-master-dark/20 bg-cordel-bg flex items-center justify-between gap-2 flex-wrap">
          {videoALaUne?.url ? (
            <CordelButton
              type="button"
              variant="rouge"
              useExtremeBorder={true}
              onClick={() => handleSave(false)}
              disabled={saving}
              className="text-[10px] font-black uppercase tracking-wider px-3 py-1.5"
            >
              {t('lot9Ui.modalVideoRemoveBtn')}
            </CordelButton>
          ) : <div />}

          <div className="flex items-center gap-2 ml-auto">
            <CordelButton
              type="button"
              variant="default"
              onClick={onClose}
              disabled={saving}
              className="text-[10px] font-black uppercase tracking-wider px-3 py-1.5"
            >
              {t('common.cancel')}
            </CordelButton>
            <CordelButton
              type="button"
              variant="vert"
              useExtremeBorder={true}
              onClick={() => handleSave(active)}
              disabled={saving}
              className="text-[10px] font-black uppercase tracking-wider px-4 py-1.5 shadow-[2px_2px_0px_0px_#181716]"
            >
              {saving ? t('lot9Ui.modalVideoSaving') : t('lot9Ui.modalVideoSaveBtn')}
            </CordelButton>
          </div>
        </div>
      </div>
    </div>
  );
}
