import React from 'react';

/**
 * Corps déplié d'une fiche livret multimédia dans `AtelierCouture`.
 * Affiche le matériel, les étapes, la vidéo embarquée, la galerie de patrons et les PDF.
 */
export default function AtelierCoutureBookletBody({
  workshop,
  embedVideo,
  onSelectLightboxImage,
  t
}) {
  return (
    <div className="mt-4 pt-4 border-t-2 border-dashed border-cordel-master-dark/20 flex flex-col gap-5 text-xs text-encre-noire leading-relaxed">
      {/* Matériel nécessaire */}
      {workshop.materiel && (
        <div className="bg-amber-50/70 dark:bg-amber-950/30 p-3.5 rounded border border-dashed border-amber-600/30 flex flex-col gap-1.5">
          <h4 className="font-heading font-black text-xs text-cordel-wood uppercase tracking-wider flex items-center gap-1.5">
            {t('costumerie.materielNecessaire')}
          </h4>
          <div className="whitespace-pre-wrap font-medium opacity-90 pl-1">
            {workshop.materiel}
          </div>
        </div>
      )}

      {/* Étapes de fabrication */}
      {workshop.content && (
        <div className="flex flex-col gap-1.5">
          <h4 className="font-heading font-black text-xs text-cordel-wood uppercase tracking-wider flex items-center gap-1.5">
            {t('costumerie.etapesDeFabricationPasA')}
          </h4>
          <div className="bg-white/60 dark:bg-black/30 p-4 rounded border border-dashed border-cordel-master-dark/20 whitespace-pre-wrap leading-relaxed">
            {workshop.content}
          </div>
        </div>
      )}

      {/* Vidéo de démonstration */}
      {embedVideo && (
        <div className="flex flex-col gap-2">
          <h4 className="font-heading font-black text-xs text-cordel-wood uppercase tracking-wider flex items-center gap-1.5">
            {t('costumerie.tutorielVideoDeDemonstration')}
          </h4>
          <div className="relative w-full aspect-video rounded-lg overflow-hidden border-2 border-encre-noire shadow-md bg-black">
            <iframe
              src={embedVideo}
              title={t('wardrobeUi.videoIframeTitle', { title: workshop.titre })}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* Galerie d'images et patrons */}
      {workshop.images && workshop.images.length > 0 && (
        <div className="flex flex-col gap-2">
          <h4 className="font-heading font-black text-xs text-cordel-wood uppercase tracking-wider flex items-center gap-1.5">
            {t('costumerie.patronsImagesDeDemonstration')}{workshop.images.length})
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {workshop.images.map((img, idx) => (
              <div
                key={idx}
                onClick={() => onSelectLightboxImage(img.url)}
                className="relative group border-2 border-encre-noire rounded overflow-hidden bg-white aspect-square cursor-pointer shadow-sm hover:scale-[1.02] transition-transform"
              >
                <img
                  src={img.url}
                  alt={img.name || t('wardrobeUi.patternImageAlt')}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-encre-noire/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-black uppercase tracking-wider">
                  {t('costumerie.agrrandir')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Documents PDF joints */}
      {workshop.pdfFiles && workshop.pdfFiles.length > 0 && (
        <div className="flex flex-col gap-2">
          <h4 className="font-heading font-black text-xs text-cordel-wood uppercase tracking-wider flex items-center gap-1.5">
            {t('costumerie.documentsJointsPdfPatronsA')}
          </h4>
          <div className="flex flex-wrap gap-2">
            {workshop.pdfFiles.map((pdf, idx) => (
              <a
                key={idx}
                href={pdf.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 bg-cordel-wood text-white hover:bg-cordel-wood/90 px-3 py-2 rounded font-extrabold text-xs border border-encre-noire shadow-[2px_2px_0px_0px_#181716] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
              >
                <span>📄 {pdf.name}</span>
                <span className="text-[9px] uppercase bg-white/20 px-1.5 py-0.5 rounded">
                  {t('costumerie.ouvrirTelecharger')}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
