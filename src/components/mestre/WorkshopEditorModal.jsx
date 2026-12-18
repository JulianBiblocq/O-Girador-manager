import React, { useState } from 'react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../../firebase';
import { createWorkshopTutorial, updateWorkshopTutorial } from '../../services/wardrobeDomainService';
import CordelButton from '../CordelButton';
import { XiloClose } from '../XiloIcons';
import { useTranslation } from '../LanguageContext';
import { useModalEscape } from '../../hooks/useModalEscape';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import { useAssociationCurrency } from '../../hooks/useAssociationCurrency';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import WorkshopMediaUploadSection from './WorkshopMediaUploadSection';

/**
 * WorkshopEditorModal Component
 * Modal form for creating and editing Atelier Couture tutorials with rich media:
 * title, short description, cost, material list, step-by-step instructions, video URL,
 * and multiple image & PDF file uploads to Firebase Storage under `workshops_media/`.
 */
export default function WorkshopEditorModal({ groupId, workshop, onClose, onSaved }) {
  const { t } = useTranslation();
  const { toast, showToast, clearToast } = useAgendaToast();
  const { symbol: currencySymbol } = useAssociationCurrency(groupId);

  // Fermeture accessible avec la touche Échap
  useModalEscape(true, onClose);
  const [formData, setFormData] = useState({
    titre: workshop?.titre || '',
    description: workshop?.description || '',
    cost: workshop?.cost !== undefined ? String(workshop.cost) : '',
    isPublished: workshop?.isPublished !== false,
    materiel: workshop?.materiel || '',
    content: workshop?.content || '',
    videoUrl: workshop?.videoUrl || '',
    images: workshop?.images || [],
    pdfFiles: workshop?.pdfFiles || []
  });

  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  // Upload image/patron file to Firebase Storage under `workshops_media/{groupId}/{workshopId}/`
  const handleUploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(t('mestre.repertoire.alertSelectImageFile'), 'error');
      return;
    }

    setUploadingImage(true);
    try {
      const folderId = workshop?.id || 'temp_' + Date.now();
      const storageRef = ref(storage, `workshops_media/${groupId || 'global'}/${folderId}/images/${Date.now()}_${file.name}`);
      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);

      setFormData(prev => ({
        ...prev,
        images: [...prev.images, { name: file.name, url: downloadURL }]
      }));
    } catch (err) {
      console.error("WorkshopEditorModal - Image upload error:", err);
      showToast(t('mestre.repertoire.alertUploadImageError'), 'error');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = (index) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  };

  // Upload PDF document file to Firebase Storage under `workshops_media/{groupId}/{workshopId}/`
  const handleUploadPdf = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      showToast(t('mestre.repertoire.alertSelectPdfFile'), 'error');
      return;
    }

    setUploadingPdf(true);
    try {
      const folderId = workshop?.id || 'temp_' + Date.now();
      const storageRef = ref(storage, `workshops_media/${groupId || 'global'}/${folderId}/pdfs/${Date.now()}_${file.name}`);
      const snapshot = await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);

      setFormData(prev => ({
        ...prev,
        pdfFiles: [...prev.pdfFiles, { name: file.name, url: downloadURL }]
      }));
    } catch (err) {
      console.error("WorkshopEditorModal - PDF upload error:", err);
      showToast(t('mestre.repertoire.alertUploadPdfError'), 'error');
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  };

  const handleRemovePdf = (index) => {
    setFormData(prev => ({
      ...prev,
      pdfFiles: prev.pdfFiles.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.titre.trim()) {
      setErrorMsg(t('wardrobeUi.workshopTitleRequired'));
      return;
    }

    setSaving(true);
    setErrorMsg('');

    try {
      const payload = {
        groupId: groupId || '',
        titre: formData.titre.trim(),
        description: formData.description.trim(),
        cost: parseFloat(formData.cost) || 0,
        isPublished: Boolean(formData.isPublished),
        materiel: formData.materiel.trim(),
        content: formData.content.trim(),
        videoUrl: formData.videoUrl.trim(),
        images: formData.images,
        pdfFiles: formData.pdfFiles,
        updatedAt: new Date().toISOString()
      };

      if (workshop?.id) {
        await updateWorkshopTutorial({ groupId, workshopId: workshop.id, updates: payload });
      } else {
        await createWorkshopTutorial({ groupId, workshopData: { ...payload, createdAt: new Date().toISOString() } });
      }

      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      console.error("WorkshopEditorModal - Submit error:", err);
      setErrorMsg(t('wardrobeUi.workshopSaveError', { message: err?.message || String(err) }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-encre-noire/70 backdrop-blur-xs select-none outline-none animate-fade-in"
    >
      <div className="relative w-full max-w-3xl max-h-90-safe flex flex-col rounded-lg bg-cordel-bg border-2 border-cordel-master-dark/40 shadow-2xl overflow-hidden text-left mt-2 sm:mt-0">
        {/* 1. Header (Fixe) */}
        <div className="shrink-0 p-4 border-b-2 border-dashed border-cordel-master-dark/25 flex items-start justify-between gap-3 bg-cordel-bg">
          <div className="flex-1 min-w-0 pr-2">
            <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] uppercase tracking-wider mb-1 inline-block">
              {t('mestre.repertoire.workshopEditorTitle')}
            </span>
            <h3 className="font-heading font-black text-lg text-encre-noire tracking-wide break-words">
              {workshop ? t('wardrobeUi.editWorkshopHeading') : t('wardrobeUi.createWorkshopHeading')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -mt-2 rounded-lg text-cordel-wood hover:text-red-600 hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer shrink-0 select-none touch-manipulation"
            title={t('mestre.repertoire.closeEscapeTitle')}
            aria-label={t('common.close')}
          >
            <XiloClose size={20} />
          </button>
        </div>

        {/* Form Wrapper */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* 2. Body (Défilable verticalement) */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3 bg-red-100 border border-red-400 text-red-700 text-xs font-bold rounded">
                ⚠️ {errorMsg}
              </div>
            )}

            {/* Title & Cost */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 flex flex-col gap-1">
                <label className="text-[10px] uppercase font-extrabold text-cordel-wood">
                  {t('mestre.repertoire.workshopTitleLabel')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="titre"
                  value={formData.titre}
                  onChange={handleChange}
                  required
                  placeholder={t('wardrobeUi.workshopTitlePlaceholder')}
                  className="theme-input font-bold text-xs"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-extrabold text-cordel-wood">
                  {t('wardrobeUi.costEstimatedWithCurrency', { symbol: currencySymbol })}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  name="cost"
                  value={formData.cost}
                  onChange={handleChange}
                  placeholder={t('mestre.repertoire.costPlaceholder')}
                  className="theme-input font-bold text-xs"
                />
              </div>
            </div>

            {/* Description & Visibility Status */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 flex flex-col gap-1">
                <label className="text-[10px] uppercase font-extrabold text-cordel-wood">
                  {t('mestre.repertoire.shortDescLabel')}
                </label>
                <input
                  type="text"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder={t('mestre.repertoire.shortDescPlaceholder')}
                  className="theme-input font-bold text-xs"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] uppercase font-extrabold text-cordel-wood">
                  {t('mestre.repertoire.publicationStatusLabel')}
                </label>
                <label className="flex items-center gap-2 mt-2 cursor-pointer font-bold select-none">
                  <input
                    type="checkbox"
                    name="isPublished"
                    checked={formData.isPublished}
                    onChange={handleChange}
                    className="w-4 h-4 accent-cordel-wood cursor-pointer"
                  />
                  <span>{formData.isPublished ? t('wardrobeUi.statusPublished') : t('wardrobeUi.statusDraft')}</span>
                </label>
              </div>
            </div>

            {/* Material List */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold text-cordel-wood">
                {t('mestre.repertoire.materialsAndSuppliesLabel')}
              </label>
              <textarea
                rows={3}
                name="materiel"
                value={formData.materiel}
                onChange={handleChange}
                placeholder={t('mestre.repertoire.materialsPlaceholder')}
                className="theme-input text-xs resize-none"
              />
            </div>

            {/* Step-by-Step Content instructions */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold text-cordel-wood">
                {t('mestre.repertoire.instructionsAndStepsLabel')}
              </label>
              <textarea
                rows={6}
                name="content"
                value={formData.content}
                onChange={handleChange}
                placeholder={t('mestre.repertoire.stepsInstructionsPlaceholder')}
                className="theme-input text-xs font-mono resize-none"
              />
            </div>

            {/* Video Tutorial URL */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-extrabold text-cordel-wood">
                {t('mestre.repertoire.tutorialVideoLinkLabel')}
              </label>
              <input
                type="url"
                name="videoUrl"
                value={formData.videoUrl}
                onChange={handleChange}
                placeholder={t('wardrobeUi.videoUrlPlaceholder')}
                className="theme-input font-bold text-xs"
              />
            </div>

            <WorkshopMediaUploadSection
              images={formData.images}
              pdfFiles={formData.pdfFiles}
              uploadingImage={uploadingImage}
              uploadingPdf={uploadingPdf}
              onUploadImage={handleUploadImage}
              onRemoveImage={handleRemoveImage}
              onUploadPdf={handleUploadPdf}
              onRemovePdf={handleRemovePdf}
              t={t}
            />
          </div>

          {/* 3. Footer / Modal Actions (Fixe en bas) */}
          <div className="shrink-0 p-4 border-t-2 border-dashed border-cordel-master-dark/20 flex justify-end gap-2.5 bg-[var(--theme-bg)] pb-[max(env(safe-area-inset-bottom),1rem)]">
            <CordelButton
              type="button"
              variant="default"
              onClick={onClose}
              disabled={saving}
              className="py-2 px-4 text-xs font-bold uppercase shrink-0"
            >
              {t('common.cancel')}
            </CordelButton>
            <CordelButton
              type="submit"
              variant="ocre"
              useExtremeBorder={true}
              disabled={saving}
              className="py-2 px-5 text-xs font-black uppercase tracking-wider shrink-0"
            >
              {saving ? t('common.saving') : (workshop ? t('wardrobeUi.saveWorkshopChangesBtn') : t('wardrobeUi.publishWorkshopBtn'))}
            </CordelButton>
          </div>
        </form>
      </div>
      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}
