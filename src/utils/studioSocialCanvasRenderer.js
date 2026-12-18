/**
 * Moteur de rendu Canvas pour les visuels générés par le Studio Social (<= 145 lignes utiles).
 * Extrait de `StudioSocial.jsx` avec prise en charge dynamique de la locale (`fr-FR | pt-BR`).
 */

function loadCanvasImage(src, onTainted) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    img.onload = () => resolve(img);
    img.onerror = () => {
      const fallbackImg = new Image();
      fallbackImg.src = src;
      fallbackImg.onload = () => {
        if (onTainted) onTainted();
        resolve(fallbackImg);
      };
      fallbackImg.onerror = (err) => reject(err);
    };
  });
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || '').split(' ');
  const lines = [];
  let currentLine = words[0] || '';

  for (let i = 1; i < words.length; i++) {
    const word = words[i];
    if (ctx.measureText(`${currentLine} ${word}`).width < maxWidth) {
      currentLine += ` ${word}`;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

/**
 * Dessine l'affiche carrée d'un événement sur le canvas cible du Studio Social.
 */
export async function renderStudioSocialCanvas({
  canvas,
  selectedEvent,
  backgroundImageUrl,
  logoUrl,
  intlLocale = 'fr-FR',
  defaultEventLabel = 'Événement',
  atTimePrefix = 'à',
  onCanvasError
}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (onCanvasError) onCanvasError(false);

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  let bgImg = null;
  if (backgroundImageUrl) {
    try {
      bgImg = await loadCanvasImage(backgroundImageUrl, () => onCanvasError && onCanvasError(true));
    } catch (err) {
      console.error('Canvas - Erreur chargement image :', err);
      if (onCanvasError) onCanvasError(true);
    }
  }

  if (bgImg) {
    const canvasRatio = canvas.width / canvas.height;
    const imgRatio = bgImg.width / bgImg.height;
    const drawHeight = imgRatio > canvasRatio ? bgImg.height : bgImg.width / canvasRatio;
    const drawWidth = imgRatio > canvasRatio ? bgImg.height * canvasRatio : bgImg.width;
    const drawX = imgRatio > canvasRatio ? (bgImg.width - drawWidth) / 2 : 0;
    const drawY = imgRatio > canvasRatio ? 0 : (bgImg.height - drawHeight) / 2;
    ctx.drawImage(bgImg, drawX, drawY, drawWidth, drawHeight, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = '#f4ecd8';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 15;
    ctx.strokeRect(15, 15, canvas.width - 30, canvas.height - 30);
  }

  if (selectedEvent) {
    const gradient = ctx.createLinearGradient(0, canvas.height * 0.4, 0, canvas.height);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(0.35, 'rgba(0, 0, 0, 0.7)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0.95)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, canvas.height * 0.4, canvas.width, canvas.height * 0.6);
  }

  let logoImg = null;
  if (logoUrl) {
    try {
      logoImg = await loadCanvasImage(logoUrl);
    } catch (err) {
      console.error('Canvas - Erreur logo :', err);
    }
  }

  if (logoImg) {
    const logoSize = 130;
    const x = canvas.width - logoSize - 50;
    const y = 50;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + logoSize / 2, y + logoSize / 2, logoSize / 2 + 6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + logoSize / 2, y + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logoImg, x, y, logoSize, logoSize);
    ctx.restore();
  }

  if (selectedEvent) {
    ctx.textAlign = 'left';
    const typeText = (selectedEvent.type || defaultEventLabel).toUpperCase();
    ctx.font = '900 22px Roboto, system-ui, sans-serif';
    ctx.fillStyle = '#d99f4d';
    ctx.fillText(typeText, 60, canvas.height - 330);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px Cactus, Georgia, serif';
    const titleLines = wrapCanvasText(ctx, selectedEvent.titre || '', canvas.width - 120);
    let textY = canvas.height - 250;
    titleLines.forEach((line) => {
      ctx.fillText(line, 60, textY);
      textY += 70;
    });

    ctx.font = '600 26px Roboto, system-ui, sans-serif';
    ctx.fillStyle = '#e5e7eb';
    const rawDate = selectedEvent.dateDebut || selectedEvent.date || '';
    const dateObj = typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())
      ? new Date(...rawDate.trim().split('-').map((n, idx) => (idx === 1 ? parseInt(n, 10) - 1 : parseInt(n, 10))))
      : new Date(rawDate);
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    let dateString = !isNaN(dateObj.getTime()) ? `📅 ${dateObj.toLocaleDateString(intlLocale, options)}` : '';
    if (selectedEvent.horairesPassages) {
      dateString += ` (${selectedEvent.horairesPassages})`;
    } else {
      const hours = String(dateObj.getHours()).padStart(2, '0');
      const minutes = String(dateObj.getMinutes()).padStart(2, '0');
      if (hours !== '00' || minutes !== '00') {
        dateString += ` ${atTimePrefix} ${hours}h${minutes}`;
      }
    }
    ctx.fillText(dateString, 60, textY + 15);
    if (selectedEvent.lieu) {
      ctx.fillText(`📍 ${selectedEvent.lieu}`, 60, textY + 65);
    }
  }
}
