/**
 * Utilitaires de classification et constantes des cordes du Varal de documents.
 * Sépare la logique pure de typage (Comptes-rendus, Administratif, Médias) du hook `useVaralData`.
 */

/**
 * Catégories par défaut suspendues sur le Varal de documents.
 */
export const DEFAULT_VARAL_CATEGORIES = [
  { id: 'Toadas', nom: 'Toadas', actif: true, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false },
  { id: 'Culture', nom: 'Culture', actif: true, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false },
  { id: 'TutosFabrication', nom: 'Tutos Fabrication', actif: true, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false },
  { id: 'PhotosPrestations', nom: 'Photos Prestations', actif: true, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false },
  { id: 'ComptesRendus', nom: 'Documents administratifs', actif: true, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: true },
  { id: 'TutorielsVideo', nom: 'Tutoriels Vidéo', actif: false, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false },
  { id: 'Administratif', nom: 'Administratif', actif: false, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false },
  { id: 'Costumerie', nom: 'Costumerie & Patrons', actif: false, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false }
];

/**
 * Table de correspondance par défaut reliant chaque pôle métier à ses cordes natives du Varal.
 */
export const DEFAULT_POLE_ROPES = {
  pedagogie: ['Toadas', 'Culture'],
  secretariat: ['ComptesRendus', 'Administratif'],
  gouvernance: ['ComptesRendus', 'Administratif'],
  studio: ['PhotosPrestations'],
  lutherie: ['TutosFabrication'],
  costumerie: ['TutosFabrication', 'Costumerie', 'TutosCostumes', 'PatronsCostumes']
};

/**
 * Détermine si un document porte un tag ou une métadonnée explicite de compte-rendu ou PV.
 */
export const hasReportTag = (docItem) => {
  if (!docItem) return false;
  const sousCat = (docItem.sousCategorie || docItem.sousCategorieFiche || '').toLowerCase();
  if (sousCat.includes('compte') || sousCat.includes('rendu') || sousCat.includes('pv') || sousCat.includes('procès') || sousCat.includes('proces')) {
    return true;
  }
  if (Array.isArray(docItem.tags)) {
    return docItem.tags.some((t) => {
      const val = (typeof t === 'string' ? t : (t?.label || t?.nom || t?.name || '')).toLowerCase().trim();
      return val === 'cr' || val === 'pv' || val.includes('compte-rendu') || val.includes('compte rendu') || val.includes('procès-verbal') || val.includes('proces-verbal');
    });
  }
  return false;
};

/**
 * Détermine si un document relève STRICTEMENT des comptes-rendus de réunion (Livret ROUGE).
 */
export const isReportDoc = (docItem) => {
  if (!docItem) return false;
  if (docItem.type === 'report' || docItem.typeDoc === 'report') return true;
  if (docItem.type === 'reunion_pv' || docItem.typeDoc === 'reunion_pv') return true;
  if (docItem.type === 'reunion' || docItem.typeDoc === 'reunion' || docItem.reunionData) return true;
  if (docItem.categoryId === 'ComptesRendus' || docItem.categorie === 'ComptesRendus') return true;
  if (hasReportTag(docItem)) return true;
  return false;
};

/**
 * Détermine si un document relève STRICTEMENT des documents administratifs statutaires fixes (Livret BLEU).
 */
export const isAdministrativeDoc = (docItem) => {
  if (!docItem) return false;
  if (
    docItem.type === 'report' || docItem.typeDoc === 'report' ||
    docItem.type === 'reunion_pv' || docItem.typeDoc === 'reunion_pv' ||
    docItem.type === 'reunion' || docItem.typeDoc === 'reunion' ||
    docItem.reunionData ||
    docItem.categoryId === 'ComptesRendus' || docItem.categorie === 'ComptesRendus'
  ) {
    return false;
  }
  const sousCat = (docItem.sousCategorie || docItem.sousCategorieFiche || '').toLowerCase();
  if (sousCat.includes('compte') || sousCat.includes('rendu') || sousCat.includes('pv') || sousCat.includes('procès') || sousCat.includes('proces')) {
    return false;
  }
  if (Array.isArray(docItem.tags) && docItem.tags.some((t) => {
    const val = (typeof t === 'string' ? t : (t?.label || t?.nom || t?.name || '')).toLowerCase().trim();
    return val === 'cr' || val === 'pv' || val.includes('compte-rendu') || val.includes('compte rendu') || val.includes('procès-verbal') || val.includes('proces-verbal');
  })) {
    return false;
  }

  if (docItem.typeDoc === 'statuts' || docItem.type === 'statuts') return true;
  if (docItem.categoryId === 'Administratif' || docItem.categorie === 'Administratif') return true;
  const titre = (docItem.titre || '').toLowerCase();
  return titre.includes('statut') || titre.includes('règlement') || titre.includes('reglement') ||
    titre.includes('rib') || titre.includes('assurance') || titre.includes("conseil d'administration") ||
    titre.includes('composition du bureau') || titre.includes('compo ca') || titre.includes('administratif');
};

/**
 * Détermine le type fonctionnel d'un document selon ses propriétés ou son extension.
 */
export const getDocType = (docItem) => {
  if (!docItem) return 'pdf';
  if (docItem.type === 'projet_presentation' || docItem.typeDoc === 'projet_presentation') return 'projet_presentation';
  if (docItem.type === 'cordel_commission' || docItem.typeDoc === 'cordel_commission') return 'cordel_commission';
  if (docItem.type) return docItem.type;
  if (docItem.typeDoc) return docItem.typeDoc;
  const cat = (docItem.categorie || docItem.categoryId || '').toLowerCase();
  if (cat.startsWith('projet_')) return 'cordel_commission';
  if (cat.includes('toada')) return 'song';
  if (cat.includes('culture') || cat.includes('fiche')) return 'culture_fiche';

  const url = docItem.fileUrl || '';
  if (url.includes('drive.google.com/drive/folders') || url.includes('dropbox.com') || url.includes('onedrive')) return 'dossier_externe';
  if (url.includes('.mp3') || url.includes('.wav') || url.includes('.ogg') || url.includes('.m4a')) return 'audio';
  if (url.includes('.mp4') || url.includes('.webm') || url.includes('youtube.com') || url.includes('youtu.be') || url.includes('vimeo.com')) return 'video';
  if (url.includes('.jpg') || url.includes('.jpeg') || url.includes('.png') || url.includes('.svg') || url.includes('.webp')) return 'image';
  if (url.startsWith('http') && !url.includes('.pdf')) return 'web';
  return 'pdf';
};

/**
 * Résout l'identifiant de corde Varal par défaut à partir des catégories configurées
 * de l'association (priorité à la première corde active réelle, repli 'Toadas' pour compatibilité).
 */
export const resolveDefaultVaralCategory = (varalCategories = [], fallbackId = 'Toadas') => {
  if (Array.isArray(varalCategories) && varalCategories.length > 0) {
    const firstActive = varalCategories.find((cat) => cat && cat.actif !== false && cat.id);
    if (firstActive) return firstActive.id;
    const firstAny = varalCategories.find((cat) => cat && cat.id);
    if (firstAny) return firstAny.id;
  }
  return fallbackId;
};

/**
 * Détermine la catégorie initiale d'un document dans le formulaire d'upload du Varal
 * en respectant les cordes personnalisées de l'association active.
 */
export const resolveInitialDocumentCategory = ({
  targetCategory = null,
  varalCategories = [],
  documentToEdit = null,
  initialSharedData = null
} = {}) => {
  if (targetCategory) {
    const matchById = varalCategories.find((c) => c.id === targetCategory);
    if (matchById) return matchById.id;
    const matchByName = varalCategories.find((c) => c.nom === targetCategory);
    if (matchByName) return matchByName.id;
    return targetCategory;
  }
  const fallbackCategory = resolveDefaultVaralCategory(varalCategories, 'Toadas');
  if (!documentToEdit) {
    if (initialSharedData?.file) {
      const pdfCat = varalCategories.find((c) => c.id === 'Administratif' || c.id === 'ComptesRendus');
      if (pdfCat) return pdfCat.id;
    }
    if (initialSharedData?.externalUrl) {
      const vidCat = varalCategories.find((c) => c.id === 'TutorielsVideo' || c.id === 'PhotosPrestations');
      if (vidCat) return vidCat.id;
    }
    return fallbackCategory;
  }
  const match = (documentToEdit.categoryId && varalCategories.find((c) => c.id === documentToEdit.categoryId))
    || (documentToEdit.categorie && varalCategories.find((c) => c.nom === documentToEdit.categorie))
    || (documentToEdit.categorie && varalCategories.find((c) => c.id === documentToEdit.categorie));
  return match ? match.id : (documentToEdit.categoryId || documentToEdit.categorie || fallbackCategory);
};

/**
 * Résout l'identifiant canonique de la corde Varal sur laquelle suspendre un document.
 * Garantit le rattachement à `'Culture'` pour toute fiche culturelle (`type === 'culture_fiche'`
 * ou `categorie === 'Culture'`), même si `categoryId` est absent, ainsi que les fusions
 * historiques (`Administratif` → `ComptesRendus`, `Costumerie` → `TutosFabrication`).
 */
export const resolveVaralDocCategoryId = (docItem, allVaralCategories = [], normalizeCategoryId = null) => {
  if (!docItem || typeof docItem !== 'object') return 'Autre';
  const rawCat = docItem.categoryId || docItem.categorie || '';
  let catId;

  if (typeof rawCat === 'string' && rawCat.startsWith('projet_')) {
    catId = rawCat;
  } else {
    const normCat = typeof normalizeCategoryId === 'function'
      ? normalizeCategoryId(rawCat)
      : String(rawCat || '').trim();
    if (normCat === 'TutorielsVideo') {
      catId = 'TutorielsVideo';
    } else {
      const catObj = (docItem.categoryId && allVaralCategories.find((c) => c.id === docItem.categoryId))
        || (docItem.categorie && allVaralCategories.find((c) => c.nom === docItem.categorie))
        || (docItem.categorie && allVaralCategories.find((c) => c.id === docItem.categorie));
      if (catObj) {
        catId = catObj.id;
      } else if (
        normCat === 'Culture' ||
        String(rawCat || '').trim().toLowerCase() === 'culture' ||
        docItem.type === 'culture_fiche' ||
        docItem.typeDoc === 'culture_fiche'
      ) {
        catId = 'Culture';
      } else {
        catId = 'Autre';
      }
    }
  }

  if (catId === 'Administratif') {
    return 'ComptesRendus';
  }
  if (catId === 'Costumerie' || catId === 'TutosCostumes' || catId === 'PatronsCostumes') {
    return 'TutosFabrication';
  }
  return catId;
};

/**
 * Détermine si un document doit être visible dans la vue courante du Varal.
 * Préserve strictement la règle d'Accueil : hors pôle métier (`poleId` nul ou `'accueil'`),
 * un document marqué `isHidden: true` reste masqué pour tous les profils, y compris les encadrants.
 */
export const isVaralDocVisibleForView = (docItem, { isAuthorized = false, poleId = null } = {}) => {
  if (!docItem) return false;
  const isManagementView = Boolean(poleId && poleId !== 'accueil');
  const canSeeHidden = Boolean(isAuthorized) && isManagementView;
  return !docItem.isHidden || canSeeHidden;
};


