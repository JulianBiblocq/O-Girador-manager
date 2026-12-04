/**
 * Étape de prévisualisation en boucle, découpe Début/Fin (pas de 0,1 s, écart min 1 s)
 * et saisie du titre obligatoire de l'extrait vidéo (< 140 lignes).
 */

import React, { useRef } from 'react';

const MAX_CLIP_DURATION = 90;

export default function VideoTrimStep({
  previewUrl, recordedDurationSec = 0, totalDuration = 0, onDurationResolved,
  trimStart = 0, setTrimStart, trimEnd = 0, setTrimEnd,
  title = '', setTitle, pupitreId = '', setPupitreId,
  allowPupitreSelect = false, pupitresOptions = [],
  isUploading = false, uploadProgress = 0, errorMsg = '', t
}) {
  const videoRef = useRef(null);
  const minGap = totalDuration >= 1 ? 1 : Math.max(0.5, totalDuration);
  const keptDuration = Math.max(0, Number((trimEnd - trimStart).toFixed(1)));

  const handleLoadedMetadata = (e) => {
    const raw = e.currentTarget.duration;
    const resolved = Number.isFinite(raw) && raw > 0 ? raw : (recordedDurationSec > 0 ? recordedDurationSec : 1);
    onDurationResolved(Number(resolved.toFixed(1)));
  };

  const handleTimeUpdate = (e) => {
    const el = e.currentTarget;
    if (trimEnd > trimStart && (el.currentTime >= trimEnd || el.currentTime < trimStart - 0.15)) {
      el.currentTime = trimStart;
      if (el.paused) el.play().catch(() => {});
    }
  };

  const handleStartChange = (val) => {
    const maxAllowedStart = Math.max(0, Number((trimEnd - minGap).toFixed(1)));
    const nextStart = Math.min(Math.max(0, Number(val)), maxAllowedStart);
    setTrimStart(nextStart);
    if (trimEnd - nextStart > MAX_CLIP_DURATION) {
      setTrimEnd(Number((nextStart + MAX_CLIP_DURATION).toFixed(1)));
    }
    if (videoRef.current) videoRef.current.currentTime = nextStart;
  };

  const handleEndChange = (val) => {
    const minAllowedEnd = Math.min(totalDuration, Number((trimStart + minGap).toFixed(1)));
    const maxAllowedEnd = Math.min(totalDuration, Number((trimStart + MAX_CLIP_DURATION).toFixed(1)));
    const nextEnd = Math.max(minAllowedEnd, Math.min(Number(val), maxAllowedEnd));
    setTrimEnd(nextEnd);
    if (videoRef.current) videoRef.current.currentTime = Math.max(trimStart, nextEnd - 1.2);
  };

  return (
    <div className="flex flex-col gap-3 text-left">
      <div className="w-full rounded-md border-2 border-encre-noire bg-black/90 overflow-hidden flex items-center justify-center">
        <video
          ref={videoRef} src={previewUrl} playsInline muted={false} controls autoPlay
          onLoadedMetadata={handleLoadedMetadata} onTimeUpdate={handleTimeUpdate}
          className="max-h-[40vh] w-auto max-w-full mx-auto block"
        />
      </div>

      <div className="p-3 rounded-md bg-cordel-bg-light border border-encre-noire/25 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] font-black uppercase tracking-wider text-cordel-wood">{t('ecoVideo.trimSectionTitle')}</span>
          <span className="px-2 py-0.5 rounded text-[10px] font-black bg-[var(--color-cordel-vert)] text-white border border-encre-noire">
            {t('ecoVideo.keptDurationBadge', { duration: keptDuration.toFixed(1) })}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-[11px] font-bold text-encre-noire">
            <span>{t('ecoVideo.trimStartLabel', { time: trimStart.toFixed(1) })}</span>
            <input
              type="range" min={0} max={Math.max(0.1, totalDuration)} step={0.1} value={trimStart}
              disabled={isUploading || totalDuration <= minGap}
              onChange={(e) => handleStartChange(e.target.value)}
              className="w-full accent-[var(--cordel-wood)] cursor-pointer"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold text-encre-noire">
            <span>{t('ecoVideo.trimEndLabel', { time: trimEnd.toFixed(1) })}</span>
            <input
              type="range" min={0} max={Math.max(0.1, totalDuration)} step={0.1} value={trimEnd}
              disabled={isUploading || totalDuration <= minGap}
              onChange={(e) => handleEndChange(e.target.value)}
              className="w-full accent-[var(--cordel-wood)] cursor-pointer"
            />
          </label>
        </div>
      </div>

      <label className="flex flex-col gap-1">
        <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood">{t('ecoVideo.videoTitleLabel')}</span>
        <input
          type="text" required maxLength={90} value={title} disabled={isUploading}
          onChange={(e) => setTitle(e.target.value)} placeholder={t('ecoVideo.videoTitlePlaceholder')}
          className="theme-input w-full text-xs font-bold"
        />
      </label>

      {allowPupitreSelect && pupitresOptions.length > 0 && (
        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-cordel-wood">{t('ecoVideo.pupitreSelectLabel')}</span>
          <select value={pupitreId || ''} disabled={isUploading} onChange={(e) => setPupitreId(e.target.value)} className="theme-input w-full text-xs font-bold">
            <option value="">{t('ecoVideo.pupitreGeneralOption')}</option>
            {pupitresOptions.map((opt) => {
              const val = typeof opt === 'string' ? opt : opt.value;
              const label = typeof opt === 'string' ? opt : opt.label;
              return <option key={val} value={val}>{label}</option>;
            })}
          </select>
        </label>
      )}

      {isUploading && (
        <div className="flex flex-col gap-1.5 p-2.5 rounded bg-cordel-bg-light border border-encre-noire/30">
          <span className="text-[11px] font-bold text-encre-noire">⏳ {t('ecoVideo.uploadingProgress', { percent: uploadProgress })}</span>
          <div className="w-full h-2.5 rounded-full bg-cordel-bg border border-encre-noire overflow-hidden">
            <div className="h-full bg-[var(--color-cordel-vert)] transition-all duration-200" style={{ width: `${uploadProgress}%` }} />
          </div>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="p-2 rounded border border-[var(--color-cordel-rouge)] bg-[var(--color-cordel-rouge)]/10 text-[11px] font-bold text-[var(--color-cordel-rouge)]">
          ⚠️ {errorMsg}
        </div>
      )}
    </div>
  );
}
