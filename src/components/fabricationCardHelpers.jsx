import React from 'react';
import DOMPurify from 'dompurify';

/**
 * Helpers de rendu pur et de classification pour `FabricationCard.jsx`.
 */
export function renderRichContent(content, className = '') {
  if (!content || typeof content !== 'string') return null;
  const hasHtml = /<[a-z][\s\S]*>/i.test(content);
  if (hasHtml) {
    const cleanHtml = DOMPurify.sanitize(content, {
      ALLOWED_TAGS: [
        'p', 'b', 'strong', 'i', 'em', 'u', 's', 'strike',
        'ul', 'ol', 'li', 'a', 'br', 'span',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'div', 'hr',
      ],
      ALLOWED_ATTR: ['href', 'target', 'rel', 'class', 'style'],
    });
    return (
      <div
        className={`[&_p]:mb-2.5 last:[&_p]:mb-0 [&_strong]:font-black [&_b]:font-black [&_em]:italic [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2 [&_li]:mb-1 leading-relaxed ${className}`}
        dangerouslySetInnerHTML={{ __html: cleanHtml }}
      />
    );
  }
  return <div className={`whitespace-pre-wrap leading-relaxed ${className}`}>{content}</div>;
}

/** Affiche une image ou boucle vidéo encadrée au style Cordel. */
export function renderFabricationMedia(url, fallbackAlt) {
  if (!url) return null;
  const isVideo = url.toLowerCase().includes('.mp4') || url.toLowerCase().includes('video');
  const mediaContainerClass =
    'relative bg-[#fdfaf2] p-2 md:p-3 shadow-[3px_3px_0px_0px_var(--color-cordel-wood)] border-[var(--theme-border-width)] border-[var(--theme-border-style)] border-[var(--color-cordel-wood)] transform rotate-[1deg] w-full max-w-lg mx-auto';

  if (isVideo) {
    return (
      <div className={mediaContainerClass}>
        <video
          src={url}
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-auto object-cover rounded-[var(--theme-border-radius)] block"
        />
      </div>
    );
  }
  return (
    <div className={mediaContainerClass}>
      <img
        src={url}
        alt={fallbackAlt}
        className="w-full h-auto object-cover rounded-[var(--theme-border-radius)] block"
      />
    </div>
  );
}

/** Normalise une liste de tags (chaîne séparée par virgule/retour ligne ou tableau). */
export function normalizeFabricationTags(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.filter(Boolean);
  if (typeof val === 'string') {
    return val.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

/** Détermine le sous-domaine artisanal d'une fiche de fabrication. */
export function detectFabricationDomain(fabrication) {
  const isArtisanat =
    fabrication?.thematiqueFabrication === 'artisanat' ||
    fabrication?.domaine === 'artisanat' ||
    fabrication?.sousCategorie === 'artisanat' ||
    /artisanat|reliure|carnet|livre|cuir|accessoire|pochoir/i.test(fabrication?.titre || '') ||
    /artisanat|reliure|carnet|livre|cuir|accessoire|pochoir/i.test(fabrication?.instrumentConcerne || '');

  const isCostumerie =
    !isArtisanat &&
    (fabrication?.thematiqueFabrication === 'costumerie' ||
      fabrication?.sousCategorie === 'costumerie' ||
      /costume|couture|patron|habit|veste|coiffe/i.test(fabrication?.titre || '') ||
      /costume|couture|patron/i.test(fabrication?.instrumentConcerne || ''));

  return { isArtisanat, isCostumerie };
}
