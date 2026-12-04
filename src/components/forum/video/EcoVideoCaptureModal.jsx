/**
 * Modale conteneur Cordel de capture vidéo basse résolution (480p ~600 kbps, 90 s max) :
 * Enchaîne VideoCaptureStep (prise de vue / import secours) et VideoTrimStep (coupe + titre + envoi).
 */

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import CordelButton from '../../CordelButton';
import { useTranslation } from '../../LanguageContext';
import useEcoVideoRecorder from '../../../hooks/useEcoVideoRecorder';
import { uploadAndProcessPupitreVideo } from '../../../utils/pupitreVideoUploadService';
import VideoCaptureStep from './VideoCaptureStep';
import VideoTrimStep from './VideoTrimStep';

function EcoVideoCaptureDialog({
  onClose, groupId, defaultTitle = '', defaultPupitreId = null,
  allowPupitreSelect = false, pupitresOptions = [], eventId = null, onVideoReady
}) {
  const { t } = useTranslation();
  const rec = useEcoVideoRecorder();

  const [title, setTitle] = useState(defaultTitle || '');
  const [pupitreId, setPupitreId] = useState(defaultPupitreId || '');
  const [totalDuration, setTotalDuration] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitError, setSubmitError] = useState('');

  const isTrimStage = Boolean(rec.capturedBlob && rec.previewUrl);

  const handleClose = () => {
    if (isUploading) return;
    rec.stopStream();
    onClose();
  };

  const handleDurationResolved = (dur) => {
    setTotalDuration(dur);
    setTrimStart(0);
    setTrimEnd(Math.min(dur, 90));
  };

  const handleRetake = () => {
    if (isUploading) return;
    setSubmitError('');
    setTotalDuration(0); setTrimStart(0); setTrimEnd(0);
    rec.resetCapture();
  };

  const handleConfirmAndSend = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) { setSubmitError(t('ecoVideo.titleRequiredError')); return; }
    setSubmitError('');
    setIsUploading(true);
    setUploadProgress(0);
    try {
      const effectiveEnd = trimEnd > trimStart ? trimEnd : Math.min(Math.max(1, rec.recordedDurationSec || 1), 90);
      const effectivePupitre = pupitreId || defaultPupitreId || null;
      const result = await uploadAndProcessPupitreVideo({
        fileBlob: rec.capturedBlob,
        groupId,
        trimStart,
        trimEnd: effectiveEnd,
        title: cleanTitle,
        pupitreId: effectivePupitre,
        eventId,
        onProgress: setUploadProgress
      });
      if (onVideoReady) {
        await onVideoReady({ ...result, title: cleanTitle, pupitreId: effectivePupitre, eventId: eventId || null });
      }
      rec.stopStream();
      onClose();
    } catch (err) {
      setSubmitError(err?.message || t('common.saveError'));
    } finally {
      setIsUploading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs select-none">
      <div className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-lg bg-cordel-bg border-2 border-encre-noire shadow-[4px_4px_0px_0px_var(--encre-noire)] overflow-hidden text-left">
        <div className="shrink-0 p-3.5 border-b-2 border-dashed border-encre-noire/25 flex items-center justify-between gap-2 bg-cordel-bg-light">
          <div>
            <h3 className="text-sm font-black uppercase tracking-wider text-cordel-wood">{t('ecoVideo.modalTitle')}</h3>
            <p className="text-[10px] font-semibold text-encre-noire/70">{t('ecoVideo.modalSubtitle')}</p>
          </div>
          <button type="button" onClick={handleClose} disabled={isUploading} className="w-7 h-7 rounded border border-encre-noire/30 bg-cordel-bg hover:bg-cordel-hover font-black text-xs text-encre-noire cursor-pointer disabled:opacity-40">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5">
          {!isTrimStage ? (
            <VideoCaptureStep
              cameraReady={rec.cameraReady} cameraError={rec.cameraError}
              isRecording={rec.isRecording} elapsedSec={rec.elapsedSec} maxSeconds={rec.maxSeconds}
              onBindVideo={rec.bindPreviewVideo} onFlipCamera={rec.flipCamera}
              onStartRecording={rec.startRecording} onStopRecording={rec.stopRecording}
              onFileImport={rec.handleFileImport} t={t}
            />
          ) : (
            <VideoTrimStep
              previewUrl={rec.previewUrl} recordedDurationSec={rec.recordedDurationSec}
              totalDuration={totalDuration} onDurationResolved={handleDurationResolved}
              trimStart={trimStart} setTrimStart={setTrimStart} trimEnd={trimEnd} setTrimEnd={setTrimEnd}
              title={title} setTitle={setTitle} pupitreId={pupitreId} setPupitreId={setPupitreId}
              allowPupitreSelect={allowPupitreSelect} pupitresOptions={pupitresOptions}
              isUploading={isUploading} uploadProgress={uploadProgress} errorMsg={submitError} t={t}
            />
          )}
        </div>

        {isTrimStage && (
          <div className="shrink-0 p-3.5 border-t-2 border-dashed border-encre-noire/20 bg-cordel-bg-light flex items-center justify-between gap-2">
            <CordelButton type="button" variant="default" onClick={handleRetake} disabled={isUploading} className="px-3.5 py-2 text-xs font-bold">
              {t('ecoVideo.retakeBtn')}
            </CordelButton>
            <CordelButton type="button" variant="vert" useExtremeBorder={true} onClick={handleConfirmAndSend} disabled={isUploading || !title.trim()} className="px-4 py-2 text-xs font-black uppercase tracking-wider">
              {t('ecoVideo.confirmSendBtn')}
            </CordelButton>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export default function EcoVideoCaptureModal(props) {
  if (!props.isOpen) return null;
  return <EcoVideoCaptureDialog {...props} />;
}
