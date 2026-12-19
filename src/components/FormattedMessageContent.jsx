import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import DOMPurify from 'dompurify';

const LIGHT_BG_COLOR_RE = /^(?:white|ivory|cream|beige|linen|cornsilk|oldlace|floralwhite|seashell|whitesmoke|snow|honeydew|aliceblue|ghostwhite|mintcream|azure|lightyellow|lemonchiffon|papayawhip|blanchedalmond|moccasin|antiquewhite|wheat|yellow|lavenderblush)$/i;
const LIGHT_BG_CLASS_RE = /^bg-(?:white|cream|(?:amber|yellow|orange|red|green|emerald|blue|sky|indigo|stone|neutral|gray|slate|zinc)-(?:50|100|200))(?:\/(?:[6-9]\d|100))?$/;
const LIGHT_BG_TAGS = 'div, blockquote, pre, code, mark, p, span, td, th, li';

function parseRgbValues(colorStr) {
  const value = String(colorStr || '').trim().toLowerCase();
  if (!value || value === 'transparent' || value === 'none') return null;
  if (LIGHT_BG_COLOR_RE.test(value)) return [255, 255, 255, 1];
  const hexMatch = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    const h = hexMatch[1];
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16), 1];
  }
  const rgbMatch = value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
  if (!rgbMatch) return null;
  return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3]), rgbMatch[4] === undefined ? 1 : Number(rgbMatch[4])];
}

function isLightColor(colorStr) {
  const parsed = parseRgbValues(colorStr);
  if (!parsed || parsed[3] < 0.5) return false;
  const luminance = (0.2126 * parsed[0] + 0.7152 * parsed[1] + 0.0722 * parsed[2]) / 255;
  return luminance >= 0.65;
}

/**
 * Marque automatiquement tout encadré interne HTML à fond clair/crème
 * afin d'imposer une encre sombre fixe (#181716) dans les bulles vertes et en mode sombre.
 */
function markLightBackgroundElements(cleanHtml) {
  if (!cleanHtml || typeof DOMParser === 'undefined') return cleanHtml;
  const doc = new DOMParser().parseFromString(cleanHtml, 'text/html');
  doc.body.querySelectorAll(LIGHT_BG_TAGS).forEach((el) => {
    if (el.classList.contains('og-forum-mention')) return;
    const isMark = el.tagName.toLowerCase() === 'mark';
    const hasLightClass = Array.from(el.classList).some((cls) => LIGHT_BG_CLASS_RE.test(cls));
    const hasLightInline = isLightColor(el.style?.backgroundColor);
    if (isMark || hasLightClass || hasLightInline) {
      el.classList.add('og-forum-msg-light-box');
    }
  });
  return doc.body.innerHTML;
}

/**
 * FormattedMessageContent Component
 * - Parses YouTube, Vimeo, Dailymotion video URLs and converts them into responsive embed iframes
 * - Sanitizes raw HTML using DOMPurify to empêcher XSS attacks while allowing safe tags (iframe, img, a, formatting)
 * - Locks dark ink contrast on light/cream nested boxes retroactively
 */
export default function FormattedMessageContent({ content, className = '' }) {
  const [fullscreenImage, setFullscreenImage] = useState(null);

  const sanitizedContent = useMemo(() => {
    if (!content) return '';

    let html = content;

    // Convert plain text newlines to <br/> if content does not contain HTML tags
    const hasHtmlTags = /<[a-z][\s\S]*>/i.test(html);
    if (!hasHtmlTags) {
      html = html.replace(/\n/g, '<br/>');
    }

    // Process YouTube URLs (watch?v=, youtu.be/, embed/, shorts/)
    const youtubeRegex = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})(?:\S+)?/gi;
    html = html.replace(youtubeRegex, (match, videoId) => {
      return `<div class="my-2.5 w-full max-w-lg aspect-video rounded-md overflow-hidden border border-encre-noire/20 shadow-[2px_2px_0px_0px_rgba(24,23,22,0.15)] bg-black">
        <iframe 
          src="https://www.youtube.com/embed/${videoId}" 
          class="w-full h-full border-0" 
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
          allowfullscreen
          loading="lazy"
        ></iframe>
      </div>`;
    });

    // Process Vimeo URLs (vimeo.com/VIDEO_ID)
    const vimeoRegex = /(?:https?:\/\/)?(?:www\.)?vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/[^/]*\/videos\/|album\/\d+\/video\/|video\/|)(\d+)(?:[^\s]*)/gi;
    html = html.replace(vimeoRegex, (match, videoId) => {
      return `<div class="my-2.5 w-full max-w-lg aspect-video rounded-md overflow-hidden border border-encre-noire/20 shadow-[2px_2px_0px_0px_rgba(24,23,22,0.15)] bg-black">
        <iframe 
          src="https://player.vimeo.com/video/${videoId}" 
          class="w-full h-full border-0" 
          allow="autoplay; fullscreen; picture-in-picture" 
          allowfullscreen
          loading="lazy"
        ></iframe>
      </div>`;
    });

    // Process Dailymotion URLs (dailymotion.com/video/VIDEO_ID)
    const dailymotionRegex = /(?:https?:\/\/)?(?:www\.)?dailymotion\.com\/video\/([a-zA-Z0-9]+)(?:[^\s]*)/gi;
    html = html.replace(dailymotionRegex, (match, videoId) => {
      return `<div class="my-2.5 w-full max-w-lg aspect-video rounded-md overflow-hidden border border-encre-noire/20 shadow-[2px_2px_0px_0px_rgba(24,23,22,0.15)] bg-black">
        <iframe 
          src="https://www.dailymotion.com/embed/video/${videoId}" 
          class="w-full h-full border-0" 
          allow="autoplay; fullscreen; picture-in-picture" 
          allowfullscreen
          loading="lazy"
        ></iframe>
      </div>`;
    });

    // Mise en valeur des mentions de membres (@Prénom Nom ou @Prénom)
    const mentionRegex = /(^|[^\w@])@([a-zA-ZÀ-ÿ0-9_-]+(?:\s[a-zA-ZÀ-ÿ0-9_-]+)?)/g;
    html = html.replace(mentionRegex, (match, prefix, name) => {
      return `${prefix}<span class="og-forum-mention inline-flex items-center px-1.5 py-0.5 rounded font-black text-[11px] select-all shadow-xs">@${name}</span>`;
    });

    // Normalisation automatique des liens d'images Framaspace / Nextcloud
    html = html.replace(/(https?:\/\/[^/]+)\/index\.php\/apps\/files_sharing\/publicpreview\?token=([a-zA-Z0-9_-]+)[^"'\s]*/gi, (match, domain, token) => {
      return `${domain}/s/${token}/preview`;
    });

    // Sanitize with DOMPurify puis verrouillage rétroactif des encadrés clairs
    const cleanHtml = DOMPurify.sanitize(html, {
      ADD_TAGS: ['iframe', 'img', 'span'],
      ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling', 'src', 'width', 'height', 'target', 'rel', 'class', 'style', 'alt', 'loading'],
      ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i
    });
    return markLightBackgroundElements(cleanHtml);
  }, [content]);

  const handleContainerClick = (e) => {
    if (e.target.tagName === 'IMG') {
      setFullscreenImage({ src: e.target.src, alt: e.target.alt || 'Image agrandie' });
    }
  };

  return (
    <>
      <div 
        className={`prose dark:prose-invert max-w-none text-xs leading-relaxed font-semibold text-left break-words overflow-hidden ${className} [&_img]:max-w-[140px] [&_img]:max-h-[140px] [&_img]:object-cover [&_img]:cursor-zoom-in [&_img]:hover:opacity-80 [&_img]:transition-opacity [&_img]:rounded-md [&_img]:shadow-sm [&_img]:border-2 [&_img]:border-encre-noire/20 [&_img]:my-2`}
        dangerouslySetInnerHTML={{ __html: sanitizedContent }}
        onClick={handleContainerClick}
      />

      {fullscreenImage && createPortal(
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm cursor-zoom-out select-none animate-fade-in"
          onClick={() => setFullscreenImage(null)}
        >
          <button 
            type="button"
            className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/30 text-white rounded-full text-2xl font-bold cursor-pointer transition-colors backdrop-blur-md"
            onClick={() => setFullscreenImage(null)}
            title="Fermer"
          >
            ✕
          </button>
          <img 
            src={fullscreenImage.src} 
            alt={fullscreenImage.alt} 
            className="max-w-[95vw] max-h-[95vh] object-contain rounded-md shadow-2xl cursor-default"
            onClick={(e) => e.stopPropagation()} 
          />
        </div>,
        document.body
      )}
    </>
  );
}
