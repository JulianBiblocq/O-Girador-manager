/**
 * Table statique de résolution des vues internes SPA (`viewName -> { poleId, tabId }`).
 * Extraite de `src/App.jsx` dans le cadre du protocole anti-monolithe (Lot 9.1).
 * Conserve l'alias `tag-manager` et enregistre l'onglet officiel `config-badges`.
 */

export const STATIC_VIEW_ROUTE_MAP = {
  profile: { poleId: 'mon-espace', tabId: 'profil' },
  profil: { poleId: 'mon-espace', tabId: 'profil' },
  'mon-parcours': { poleId: 'mon-espace', tabId: 'mon-parcours' },
  trombinoscope: { poleId: 'mon-espace', tabId: 'trombinoscope' },
  forum: { poleId: 'mon-espace', tabId: 'forum' },
  'porte-voix': { poleId: 'mon-espace', tabId: 'forum' },
  repertoire: { poleId: 'mon-espace', tabId: 'repertoire' },
  materiel: { poleId: 'mon-espace', tabId: 'materiel' },
  vestiaire: { poleId: 'mon-espace', tabId: 'vestiaire' },
  'mon-vestiaire': { poleId: 'mon-espace', tabId: 'vestiaire' },

  'export-annu': { poleId: 'secretariat', tabId: 'export-annu' },
  'studio-events': { poleId: 'secretariat', tabId: 'studio-events' },
  'varal-secretariat': { poleId: 'secretariat', tabId: 'varal-secretariat' },
  'secretariat-documents': { poleId: 'secretariat', tabId: 'secretariat-documents' },

  'reunion-manager': { poleId: 'gouvernance', tabId: 'ca-reunions' },
  'ca-reunions': { poleId: 'gouvernance', tabId: 'ca-reunions' },
  'activity-reports': { poleId: 'gouvernance', tabId: 'ca-reports' },
  'secretariat-reports': { poleId: 'gouvernance', tabId: 'ca-reports' },
  'ca-reports': { poleId: 'gouvernance', tabId: 'ca-reports' },

  inventory: { poleId: 'logistique', tabId: 'inventory' },
  'logistics-kits': { poleId: 'logistique', tabId: 'logistics-kits' },
  'logistics-carpool': { poleId: 'logistique', tabId: 'logistics-carpool' },
  orders: { poleId: 'logistique', tabId: 'orders' },

  'wardrobe-pieces': { poleId: 'costumerie', tabId: 'wardrobe-pieces' },
  'wardrobe-projects': { poleId: 'costumerie', tabId: 'wardrobe-projects' },
  'wardrobe-models': { poleId: 'costumerie', tabId: 'wardrobe-models' },
  'wardrobe-supplies': { poleId: 'costumerie', tabId: 'wardrobe-supplies' },
  'wardrobe-tools': { poleId: 'costumerie', tabId: 'wardrobe-tools' },
  'wardrobe-sizes': { poleId: 'costumerie', tabId: 'wardrobe-sizes' },
  'varal-costumerie': { poleId: 'costumerie', tabId: 'varal-costumerie' },

  'inventory-projects': { poleId: 'lutherie', tabId: 'inventory-projects' },
  'instrument-models': { poleId: 'lutherie', tabId: 'instrument-models' },
  'inventory-parts': { poleId: 'lutherie', tabId: 'inventory-parts' },
  'inventory-supplies': { poleId: 'lutherie', tabId: 'inventory-supplies' },
  'workshop-tools': { poleId: 'lutherie', tabId: 'workshop-tools' },
  'varal-lutherie': { poleId: 'lutherie', tabId: 'varal-lutherie' },

  'kilometric-reimbursement': { poleId: 'tresorerie', tabId: 'frais-km' },
  'reports-exports': { poleId: 'tresorerie', tabId: 'reports-exports' },

  diffusion: { poleId: 'diffusion', tabId: 'gigs-pipeline' },
  'gigs-pipeline': { poleId: 'diffusion', tabId: 'gigs-pipeline' },
  'diffusion-contacts': { poleId: 'diffusion', tabId: 'diffusion-contacts' },

  'studio-social': { poleId: 'studio', tabId: 'studio-social' },
  'studio-lexique': { poleId: 'studio', tabId: 'studio-lexique' },
  newsletter: { poleId: 'studio', tabId: 'newsletter' },
  'varal-photos': { poleId: 'studio', tabId: 'varal-photos' },
  'studio-communication': { poleId: 'studio', tabId: 'studio-communication' },

  'varal-manager': { poleId: 'pedagogie', tabId: 'varal-manager' },
  'mestre-categories': { poleId: 'mestre', tabId: 'mestre-categories' },
  'mestre-repertoire': { poleId: 'mestre', tabId: 'mestre-repertoire' },
  'mestre-orientation': { poleId: 'mestre', tabId: 'mestre-orientation' },
  'mestre-stage-layout': { poleId: 'mestre', tabId: 'mestre-stage-layout' },
  'mestre-mot-mestre': { poleId: 'mestre', tabId: 'mestre-mot-mestre' },

  'system-admin': { poleId: 'config', tabId: 'system-admin' },
  'tag-manager': { poleId: 'config', tabId: 'tag-manager' },
  'association-settings': { poleId: 'config', tabId: 'config-identity' },
  'config-identity': { poleId: 'config', tabId: 'config-identity' },
  'config-profile': { poleId: 'config', tabId: 'config-profile' },
  'config-agenda': { poleId: 'config', tabId: 'config-agenda' },
  'config-badges': { poleId: 'config', tabId: 'config-badges' },
  'config-security': { poleId: 'config', tabId: 'config-security' },
  'config-comms': { poleId: 'config', tabId: 'config-comms' },
  'config-modules': { poleId: 'config', tabId: 'config-modules' }
};
