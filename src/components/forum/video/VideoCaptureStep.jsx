/**
 * Étape 1 de la modale vidéo éco : viseur caméra 480p, retournement avant/arrière,
 * chronomètre 90 s max et bouton d'import fichier de secours (< 30 Mo).
 */

import React, { useRef } from 'react';
import CordelButton from '../../CordelButton';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function VideoCaptureStep({
  cameraReady, cameraError, isRecording, elapsedSec, maxSeconds,
  onBindVideo, onFlipCamera, onStartRecording, onStopRecording, onFileImport, t
}) {
  const fileInputRef = useRef(null);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative w-full aspect-video rounded-md border-2 border-encre-noire bg-black/95 overflow-hidden flex items-center justify-center">
        <video ref={onBindVideo} autoPlay playsInline muted className="max-h-[50vh] w-auto max-w-full object-contain" />
        {!cameraReady && !cameraError && (
          <span className="absolute text-xs font-bold text-white/80 animate-pulse">{t('ecoVideo.initializingCamera')}</span>
        )}
        {isRecording && (
          <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-[var(--color-cordel-rouge)] text-white text-[11px] font-black tracking-wider animate-pulse">
            ● {t('ecoVideo.recordingBadge')} {formatClock(elapsedSec)} / {formatClock(maxSeconds)}
          </span>
        )}
        {cameraReady && !isRecording && (
          <button
            type="button" onClick={onFlipCamera}
            className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded bg-cordel-bg/90 text-encre-noire border border-encre-noire text-[10px] font-black uppercase cursor-pointer"
          >
            {t('ecoVideo.flipCamera')}
          </button>
        )}
      </div>

      {cameraError && (
        <div className="p-2.5 rounded border border-[var(--color-cordel-ocre)] bg-[var(--color-cordel-ocre)]/15 text-[11px] font-bold text-encre-noire">
          ⚠️ {t(`ecoVideo.${cameraError}`)}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {cameraReady && (
          !isRecording ? (
            <CordelButton type="button" variant="ocre" useExtremeBorder={true} onClick={onStartRecording} className="px-5 py-2 text-xs font-black uppercase tracking-wider">
              {t('ecoVideo.startRecord')}
            </CordelButton>
          ) : (
            <CordelButton
              type="button" variant="default" useExtremeBorder={true} onClick={onStopRecording}
              className="px-5 py-2 text-xs font-black uppercase tracking-wider bg-[var(--color-cordel-rouge)] text-white"
            >
              {t('ecoVideo.stopRecord')} ({formatClock(elapsedSec)})
            </CordelButton>
          )
        )}

        {!isRecording && (
          <>
            <input
              ref={fileInputRef} type="file" accept="video/*" className="hidden"
              onChange={(e) => { onFileImport(e.target.files?.[0]); e.target.value = ''; }}
            />
            <CordelButton type="button" variant="default" onClick={() => fileInputRef.current?.click()} className="px-3.5 py-2 text-xs font-bold">
              {t('ecoVideo.importVideoBtn')}
            </CordelButton>
          </>
        )}
      </div>
    </div>
  );
}
