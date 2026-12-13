import React from 'react';

/**
 * Sections d'import de galerie d'images et de patrons PDF pour `WorkshopEditorModal`.
 * Extraites pour respecter le mode cliquet et la séparation des responsabilités.
 */
export default function WorkshopMediaUploadSection({
  images = [],
  pdfFiles = [],
  uploadingImage = false,
  uploadingPdf = false,
  onUploadImage,
  onRemoveImage,
  onUploadPdf,
  onRemovePdf,
  t
}) {
  return (
    <>
      {/* Galerie d'images & schémas */}
      <div className="flex flex-col gap-2 p-3 bg-cordel-bg-light/60 border border-dashed border-cordel-master-dark/20 rounded">
        <div className="flex justify-between items-center">
          <label className="text-[10px] uppercase font-extrabold text-cordel-wood">
            {t('mestre.repertoire.galleryPhotosPrefix')}{images.length})
          </label>
          <label className="cursor-pointer bg-cordel-wood text-white px-2.5 py-1 rounded text-[10px] font-bold hover:opacity-90">
            {uploadingImage ? t('wardrobeUi.uploadingMedia') : t('wardrobeUi.addImagesBtn')}
            <input
              type="file"
              accept="image/*"
              onChange={onUploadImage}
              disabled={uploadingImage}
              className="hidden"
            />
          </label>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
            {images.map((img, idx) => (
              <div key={idx} className="relative group border border-cordel-master-dark/20 rounded overflow-hidden bg-white">
                <img src={img.url} alt={img.name} className="w-full h-20 object-cover" />
                <button
                  type="button"
                  onClick={() => onRemoveImage(idx)}
                  className="absolute top-1 right-1 bg-red-600 text-white rounded-full w-5 h-5 text-xs font-extrabold flex items-center justify-center cursor-pointer shadow-xs hover:bg-red-800"
                  title={t('mestre.repertoire.deletePhotoTitle')}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Patrons & documents PDF */}
      <div className="flex flex-col gap-2 p-3 bg-cordel-bg-light/60 border border-dashed border-cordel-master-dark/20 rounded">
        <div className="flex justify-between items-center">
          <label className="text-[10px] uppercase font-extrabold text-cordel-wood">
            {t('mestre.repertoire.sewingPatternsPdfPrefix')}{pdfFiles.length})
          </label>
          <label className="cursor-pointer bg-cordel-wood text-white px-2.5 py-1 rounded text-[10px] font-bold hover:opacity-90">
            {uploadingPdf ? t('wardrobeUi.uploadingMedia') : t('wardrobeUi.addPdfsBtn')}
            <input
              type="file"
              accept="application/pdf"
              onChange={onUploadPdf}
              disabled={uploadingPdf}
              className="hidden"
            />
          </label>
        </div>

        {pdfFiles.length > 0 && (
          <div className="flex flex-col gap-1.5 pt-1">
            {pdfFiles.map((pdf, idx) => (
              <div key={idx} className="flex items-center justify-between bg-white/60 p-2 rounded border border-dashed border-cordel-master-dark/20">
                <span className="text-xs font-bold text-encre-noire truncate flex items-center gap-1.5">
                  📄 {pdf.name}
                </span>
                <button
                  type="button"
                  onClick={() => onRemovePdf(idx)}
                  className="text-red-700 hover:text-red-900 font-extrabold text-xs px-1.5 py-0.5 cursor-pointer"
                  title={t('mestre.repertoire.deleteDocumentTitle')}
                >
                  {t('mestre.repertoire.btnDeleteWithIcon')}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
