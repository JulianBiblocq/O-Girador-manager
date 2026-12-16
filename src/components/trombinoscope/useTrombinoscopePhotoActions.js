import { useState, useRef, useCallback } from 'react';
import { useAvatarUpload } from '../../hooks/useAvatarUpload';

/**
 * Hook d'actions photo du Trombinoscope : ouverture caméra arrière ou galerie,
 * compression HEIC/JPEG et ouverture de l'éditeur xylogravure Cordel pour un membre cible.
 */
export function useTrombinoscopePhotoActions({
  effectivePhotoURL,
  showToast,
  t
}) {
  const [showEditor, setShowEditor] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [activeTargetMember, setActiveTargetMember] = useState(null);
  const targetMemberRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const { compressAndPrepareFile, cropImageToSquareCover, isCompressing } = useAvatarUpload();

  const assignTargetMember = useCallback((member) => {
    targetMemberRef.current = member || null;
    setActiveTargetMember(member || null);
  }, []);

  const openCameraForMember = useCallback((member) => {
    assignTargetMember(member);
    if (cameraInputRef.current) {
      cameraInputRef.current.click();
    }
  }, [assignTargetMember]);

  const openFileImportForMember = useCallback((member) => {
    assignTargetMember(member);
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, [assignTargetMember]);

  const handleFileSelected = useCallback(async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const base64 = await compressAndPrepareFile(file);
      if (base64) {
        setSelectedImage(base64);
        setShowEditor(true);
      }
    } catch (err) {
      console.error('Trombinoscope - Erreur sélection photo :', err);
      showToast(t('trombiUi.photoReadError'), 'error');
    } finally {
      if (e.target) e.target.value = '';
    }
  }, [compressAndPrepareFile, showToast, t]);

  const handleEditPhoto = useCallback((photoURL, targetMember = null) => {
    assignTargetMember(targetMember);
    const currentPhoto = photoURL || (targetMember ? targetMember.photoURL : effectivePhotoURL);
    if (!currentPhoto && fileInputRef.current) {
      fileInputRef.current.click();
      return;
    }
    setSelectedImage(currentPhoto || null);
    setShowEditor(true);
  }, [assignTargetMember, effectivePhotoURL]);

  const closeEditor = useCallback(() => {
    setShowEditor(false);
    setSelectedImage(null);
    assignTargetMember(null);
  }, [assignTargetMember]);

  return {
    showEditor,
    selectedImage,
    activeTargetMember,
    targetMemberRef,
    fileInputRef,
    cameraInputRef,
    isCompressing,
    cropImageToSquareCover,
    openCameraForMember,
    openFileImportForMember,
    handleFileSelected,
    handleEditPhoto,
    closeEditor
  };
}
