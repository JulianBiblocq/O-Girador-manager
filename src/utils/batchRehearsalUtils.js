/**
 * Utilitaires purs pour la génération en lot des répétitions de la saison.
 * Extrait de `BatchRehearsalModal.jsx` (protocole anti-monolithe).
 */

/**
 * Calcule toutes les dates (YYYY-MM-DD) correspondant au jour de semaine demandé sur la plage donnée.
 */
export function computeRehearsalOccurrences(startDateStr, endDateStr, selectedDay) {
  if (!startDateStr || !endDateStr) return [];
  const list = [];
  const current = new Date(`${startDateStr}T00:00:00`);
  const end = new Date(`${endDateStr}T23:59:59`);
  if (isNaN(current.getTime()) || isNaN(end.getTime()) || current > end) return [];

  while (current <= end) {
    if (current.getDay() === selectedDay) {
      const yyyy = current.getFullYear();
      const mm = String(current.getMonth() + 1).padStart(2, '0');
      const dd = String(current.getDate()).padStart(2, '0');
      list.push(`${yyyy}-${mm}-${dd}`);
    }
    current.setDate(current.getDate() + 1);
  }
  return list;
}

/**
 * Construit le document Firestore d'une répétition générée en lot.
 */
export function buildBatchRehearsalEventDoc({ groupId, dateStr, template, sendPushNotification }) {
  return {
    groupId: String(groupId),
    type: 'repetition',
    titre: (template.titre || 'Répétition').trim(),
    date: `${dateStr}T${template.heureDebut || '19:30'}`,
    dateDebut: `${dateStr}T${template.heureDebut || '19:30'}`,
    dateFin: `${dateStr}T${template.heureFin || '22:00'}`,
    lieu: template.lieu || '',
    lieuId: template.lieuId || null,
    latitude: template.latitude !== undefined && template.latitude !== null ? Number(template.latitude) : null,
    longitude: template.longitude !== undefined && template.longitude !== null ? Number(template.longitude) : null,
    includesPercussion: template.includesPercussion !== false,
    includesDance: template.includesDance !== false,
    isPublic: Boolean(template.isPublic),
    enableCarpool: Boolean(template.enableCarpool),
    enableInscriptions: true,
    status: 'confirme',
    setlist: [],
    inscriptions: [],
    description: template.description || '',
    volunteerShifts: [],
    requiresValidation: false,
    montantRecette: 0,
    montantDepense: 0,
    budgetDepenses: [],
    activerRecolteMedias: false,
    publierSurVaral: false,
    sendPushNotification: Boolean(sendPushNotification),
    clientNotified: true
  };
}

/**
 * Construit le modèle initial de répétition en résolvant le lieu par défaut configuré sur l'association.
 */
export function buildInitialBatchRehearsalTemplate({ defaultLocationsByEventType, lieuxImportants, adresseLocal }) {
  const defaultLieuId = defaultLocationsByEventType?.repetition;
  let initialLieu = adresseLocal || '';
  let initialLieuId = null;
  let initialLat = null;
  let initialLng = null;

  if (defaultLieuId && Array.isArray(lieuxImportants)) {
    const found = lieuxImportants.find((l) => l.id === defaultLieuId);
    if (found) {
      initialLieu = found.nom && found.adresse ? `${found.nom} - ${found.adresse}` : found.adresse || found.nom;
      initialLieuId = found.id;
      initialLat = found.latitude || null;
      initialLng = found.longitude || null;
    }
  }

  return {
    titre: 'Répétition',
    heureDebut: '19:30',
    heureFin: '22:00',
    lieu: initialLieu,
    lieuId: initialLieuId,
    latitude: initialLat,
    longitude: initialLng,
    includesPercussion: true,
    includesDance: true,
    isPublic: false,
    enableCarpool: false,
    description: ''
  };
}
