import React from 'react';

/**
 * Affiche un contenu culturel en HTML riche, en objet bilingue `{ fr, pt }` ou en texte brut.
 */
export function renderCultureHtmlOrText(content, extraClass = '') {
  if (!content) return null;
  if (typeof content === 'object') {
    if (content.fr || content.pt) {
      return (
        <div className={`flex flex-col gap-1 ${extraClass}`}>
          {content.fr && <div>{content.fr}</div>}
          {content.pt && <div className="italic text-stone-600 dark:text-stone-400">{content.pt}</div>}
        </div>
      );
    }
    content = content.text || content.texte || content.description || content.contenu || '';
  }
  const isHtml = typeof content === 'string' && /<[a-z][\s\S]*>/i.test(content);
  if (isHtml) {
    return (
      <div
        className={`[&_p]:mb-2 [&_b]:font-black [&_strong]:font-black ${extraClass}`}
        dangerouslySetInnerHTML={{ __html: content }}
      />
    );
  }
  const safeContent = typeof content === 'string' || typeof content === 'number' ? content : String(content);
  return <div className={`whitespace-pre-wrap ${extraClass}`}>{safeContent}</div>;
}

/**
 * Extrait une couleur hexadécimale depuis une chaîne ou un tableau de palette.
 */
export function extractCultureThemeColor(val, idx, defaultColor = null) {
  if (typeof val === 'string' && val.trim()) {
    return idx === 0 ? val.trim() : defaultColor;
  }
  if (Array.isArray(val) && val[idx]) {
    return val[idx];
  }
  return defaultColor;
}
