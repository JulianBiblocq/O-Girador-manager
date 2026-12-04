/**
 * Hook de capture vidéo basse résolution (480p ~600 kbps, 90 s max) adapté aux percussions :
 * - Désactive echoCancellation / noiseSuppression / autoGainControl pour préserver les frappes
 * - Mémorise la durée réelle enregistrée (repli si video.duration vaut Infinity sur WebM Android)
 */
import { useState, useRef, useCallback, useEffect } from 'react';

const MAX_RECORD_SECONDS = 90;
const MAX_IMPORT_BYTES = 30 * 1024 * 1024;
const PREFERRED_MIMES = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];

function resolveMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
  return PREFERRED_MIMES.find((m) => MediaRecorder.isTypeSupported(m)) || '';
}

export default function useEcoVideoRecorder() {
  const [facingMode, setFacingMode] = useState('environment');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedDurationSec, setRecordedDurationSec] = useState(0);
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const streamRef = useRef(null);
  const videoElRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const startMsRef = useRef(0);
  const previewUrlRef = useRef('');

  const clearTimer = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  }, []);

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) { URL.revokeObjectURL(previewUrlRef.current); previewUrlRef.current = ''; }
  }, []);

  const stopStream = useCallback(() => {
    clearTimer();
    if (streamRef.current) { streamRef.current.getTracks().forEach((t) => t.stop()); streamRef.current = null; }
    if (videoElRef.current) videoElRef.current.srcObject = null;
    setCameraReady(false);
  }, [clearTimer]);

  const startCamera = useCallback(async (targetFacing = facingMode) => {
    stopStream();
    setCameraError('');
    if (!navigator?.mediaDevices?.getUserMedia) { setCameraError('cameraUnavailable'); return; }
    const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    const mkVideo = (withFacing) => ({
      ...(withFacing ? { facingMode: targetFacing } : {}),
      width: { ideal: 854, max: 854 }, height: { ideal: 480, max: 480 }, frameRate: { ideal: 24, max: 30 }
    });
    try {
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ video: mkVideo(true), audio }); }
      catch { stream = await navigator.mediaDevices.getUserMedia({ video: mkVideo(false), audio }); }
      streamRef.current = stream;
      if (videoElRef.current) videoElRef.current.srcObject = stream;
      setCameraReady(true);
    } catch { setCameraError('cameraUnavailable'); }
  }, [facingMode, stopStream]);

  const bindPreviewVideo = useCallback((node) => {
    videoElRef.current = node;
    if (node && streamRef.current && node.srcObject !== streamRef.current) node.srcObject = streamRef.current;
  }, []);

  const stopRecording = useCallback(() => {
    clearTimer();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
  }, [clearTimer]);

  const startRecording = useCallback(() => {
    if (!streamRef.current || typeof MediaRecorder === 'undefined') return;
    chunksRef.current = [];
    const mimeType = resolveMimeType();
    const recorder = new MediaRecorder(streamRef.current, { videoBitsPerSecond: 600_000, audioBitsPerSecond: 64_000, ...(mimeType ? { mimeType } : {}) });
    recorderRef.current = recorder;
    startMsRef.current = Date.now();
    setElapsedSec(0); setIsRecording(true);
    recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunksRef.current.push(e.data); };
    recorder.onstop = () => {
      const exactSec = Math.min(MAX_RECORD_SECONDS, Math.max(1, Number(((Date.now() - startMsRef.current) / 1000).toFixed(1))));
      stopStream(); revokePreview();
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || 'video/webm' });
      const nextUrl = URL.createObjectURL(blob);
      previewUrlRef.current = nextUrl;
      setRecordedDurationSec(exactSec); setCapturedBlob(blob); setPreviewUrl(nextUrl); setIsRecording(false);
    };
    recorder.start(250);
    timerRef.current = setInterval(() => {
      const sec = (Date.now() - startMsRef.current) / 1000;
      setElapsedSec(Math.min(MAX_RECORD_SECONDS, Math.floor(sec)));
      if (sec >= MAX_RECORD_SECONDS) stopRecording();
    }, 250);
  }, [revokePreview, stopRecording, stopStream]);

  const flipCamera = useCallback(() => {
    if (isRecording) return;
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next); startCamera(next);
  }, [facingMode, isRecording, startCamera]);

  const handleFileImport = useCallback((file) => {
    if (!file) return;
    if (file.type && !file.type.startsWith('video/')) { setCameraError('invalidVideoFile'); return; }
    if (file.size >= MAX_IMPORT_BYTES) { setCameraError('fileTooLarge'); return; }
    stopStream(); revokePreview();
    const nextUrl = URL.createObjectURL(file);
    previewUrlRef.current = nextUrl;
    setCameraError(''); setRecordedDurationSec(0); setCapturedBlob(file); setPreviewUrl(nextUrl);
  }, [revokePreview, stopStream]);

  const resetCapture = useCallback(() => {
    revokePreview();
    setCapturedBlob(null); setPreviewUrl(''); setRecordedDurationSec(0); setElapsedSec(0);
    startCamera(facingMode);
  }, [facingMode, revokePreview, startCamera]);

  useEffect(() => {
    startCamera('environment');
    return () => { stopStream(); revokePreview(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    facingMode, cameraReady, cameraError, isRecording, elapsedSec, maxSeconds: MAX_RECORD_SECONDS,
    recordedDurationSec, capturedBlob, previewUrl, bindPreviewVideo,
    startRecording, stopRecording, flipCamera, handleFileImport, resetCapture, stopStream
  };
}
