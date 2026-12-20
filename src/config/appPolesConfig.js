/**
 * Configuration canonique des pôles métiers et de leurs onglets dans Organizador.
 * Source unique consommée par `App.jsx`, `LayoutShell.jsx` et les tests de permissions.
 */

function makePole(id, label, tabs = [], extra = {}) {
  return {
    id,
    label,
    labelKey: `poles.${id}`,
    ...extra,
    tabs
  };
}

export const POLES_CONFIG = [
  makePole('accueil', 'Accueil', []),
  makePole('mon-espace', 'Espace', [
    { id: 'profil', label: 'Profil', labelKey: 'tabProfil' },
    { id: 'mon-parcours', label: 'Défis', labelKey: 'tabParcours' },
    { id: 'agenda', label: 'Agenda', labelKey: 'tabAgenda' },
    { id: 'repertoire', label: 'Répertoire', labelKey: 'tabRepertoire' },
    { id: 'atelier', label: 'Atelier', labelKey: 'tabAtelier' },
    { id: 'materiel', label: 'Instruments', labelKey: 'tabMateriel' },
    { id: 'vestiaire', label: 'Vestiaire', labelKey: 'tabVestiaire' },
    { id: 'trombinoscope', label: 'Trombinoscope', labelKey: 'tabTrombinoscope' },
    { id: 'forum', label: 'Porte-voix', labelKey: 'tabForum' },
    { id: 'varal', label: 'Varal', labelKey: 'tabVaral' }
  ]),
  makePole('gouvernance', 'Gouvernance', [
    { id: 'ca-reunions', label: 'Réunions & PV', labelKey: 'tabCaReunions' },
    { id: 'ca-reports', label: 'Bilans & Rapports AG', labelKey: 'tabCaReports' },
    { id: 'ca-documents', label: 'Registre & Statuts', labelKey: 'tabCaDocuments' },
    { id: 'ca-finances', label: 'Synthèse Financière', labelKey: 'tabCaFinances' },
    { id: 'ca-prestations', label: 'Dates & Engagements', labelKey: 'tabCaPrestations' }
  ], { defaultTab: 'ca-reunions' }),
  makePole('secretariat', 'Secrétariat', [
    { id: 'export-annu', label: 'Annuaire & Exports', labelKey: 'tabExportAnnu' },
    { id: 'studio-events', label: 'Registre des dates', labelKey: 'tabStudioEvents' },
    { id: 'varal-secretariat', label: 'Documents officiels', labelKey: 'tabVaralSecretariat' },
    { id: 'secretariat-documents', label: 'Chartes, Santé & Liens', labelKey: 'tabSecretariatDocuments' }
  ]),
  makePole('diffusion', 'Diffusion', [
    { id: 'gigs-pipeline', label: 'Suivi des prestations', labelKey: 'tabGigsPipeline' },
    { id: 'diffusion-contacts', label: 'Carnet de contacts', labelKey: 'tabDiffusionContacts' }
  ]),
  makePole('tresorerie', 'Trésorerie', [
    { id: 'dashboard-finance', label: 'Synthèse', labelKey: 'tabDashboard' },
    { id: 'cotisations', label: 'Cotisations', labelKey: 'tabCotisations' },
    { id: 'events-finances', label: 'Événements', labelKey: 'tabEvents' },
    { id: 'operations-diverses', label: 'Opérations', labelKey: 'tabOperations' },
    { id: 'frais-km', label: 'Frais', labelKey: 'tabFraisKm' },
    { id: 'reports-exports', label: 'Exports', labelKey: 'tabReports' }
  ]),
  makePole('logistique', 'Logistique', [
    { id: 'inventory', label: 'Parc Instruments & Cautions', labelKey: 'tabInventory' },
    { id: 'orders', label: 'Commandes Groupées', labelKey: 'tabOrders' },
    { id: 'logistics-carpool', label: 'Convois & Flotte Véhicules', labelKey: 'tabLogisticsCarpool' },
    { id: 'logistics-kits', label: 'Malles Régie & Trousses Secours', labelKey: 'tabLogisticsKits' }
  ]),
  makePole('lutherie', 'Lutherie', [
    { id: 'inventory-projects', label: 'Établi & chantiers', labelKey: 'tabInventoryProjects' },
    { id: 'instrument-models', label: "Modèles d'instruments", labelKey: 'tabInstrumentModels' },
    { id: 'inventory-parts', label: 'Pièces détachées', labelKey: 'tabInventoryParts' },
    { id: 'inventory-supplies', label: 'Matières premières', labelKey: 'tabInventorySupplies' },
    { id: 'workshop-tools', label: 'Outillage', labelKey: 'tabWorkshopTools' },
    { id: 'varal-lutherie', label: 'Varal Lutherie', labelKey: 'tabVaralLutherie' }
  ]),
  makePole('costumerie', 'Costumerie', [
    { id: 'wardrobe-projects', label: 'Établi de confection', labelKey: 'tabWardrobeProjects' },
    { id: 'wardrobe-models', label: 'Modèles & Patrons', labelKey: 'tabWardrobeModels' },
    { id: 'wardrobe-pieces', label: 'Vestiaire physique', labelKey: 'tabWardrobePieces' },
    { id: 'wardrobe-supplies', label: 'Tissus & Mercerie', labelKey: 'tabWardrobeSupplies' },
    { id: 'wardrobe-tools', label: 'Machines & Outils', labelKey: 'tabWardrobeTools' },
    { id: 'wardrobe-sizes', label: 'Tailles & Mensurations', labelKey: 'tabWardrobeSizes' },
    { id: 'varal-costumerie', label: 'Varal Costumerie', labelKey: 'tabVaralCostumerie' }
  ]),
  makePole('studio', 'Studio', [
    { id: 'studio-social', label: 'Réseaux & Médias', labelKey: 'tabStudioSocial' },
    { id: 'newsletter', label: "Lettres d'info", labelKey: 'tabNewsletter' },
    { id: 'varal-photos', label: 'Médiathèque Photos', labelKey: 'tabVaralPhotos' },
    { id: 'studio-communication', label: 'Communication & Brevo', labelKey: 'tabStudioCommunication' },
    { id: 'studio-lexique', label: 'Lexique & Mentions', labelKey: 'tabStudioLexique' }
  ]),
  makePole('pedagogie', 'Pédagogie', [
    { id: 'varal-manager', label: 'Varal', labelKey: 'tabVaralManager' },
    { id: 'mestre-pedagogy-qcm', label: 'Défis', labelKey: 'tabMestrePedagogyQcm' },
    { id: 'mestre-pedagogy-dashboard', label: 'Suivi et Analyse', labelKey: 'tabMestrePedagogyDashboard' }
  ]),
  makePole('mestre', 'Mestria', [
    { id: 'mestre-repertoire', label: '📜 Répertoire', labelKey: 'tabMestreRepertoire' },
    { id: 'mestre-orientation', label: 'Casting & Orientation', labelKey: 'tabMestreOrientation' },
    { id: 'mestre-stage-layout', label: 'Plan de Scène', labelKey: 'tabMestreStage' },
    { id: 'mestre-mot-mestre', label: 'Annonces du Mestre', labelKey: 'tabMestreMotMestre' }
  ]),
  makePole('vitrine', 'Vitrine', [
    { id: 'vitrine-general', label: 'Général & SEO', labelKey: 'tabVitrineGeneral' },
    { id: 'vitrine-presentation', label: 'Présentation', labelKey: 'tabVitrinePresentation' },
    { id: 'vitrine-organisateur', label: 'Organisateur & Technique', labelKey: 'tabVitrineOrganisateur' },
    { id: 'vitrine-galerie', label: 'Galerie Photo', labelKey: 'tabVitrineGalerie' },
    { id: 'vitrine-recrutement', label: 'Recrutement & Vie Associative', labelKey: 'tabVitrineRecrutement' },
    { id: 'vitrine-reseaux', label: 'Réseaux & Newsletter', labelKey: 'tabVitrineReseaux' },
    { id: 'vitrine-apparence', label: 'Apparence', labelKey: 'tabVitrineApparence' }
  ]),
  makePole('config', 'Configuration', [
    { id: 'config-identity', label: 'Identité légale & Juridique', labelKey: 'tabConfigIdentity' },
    { id: 'config-profile', label: 'Inscription, Profils & Pupitres', labelKey: 'tabConfigProfile' },
    { id: 'config-agenda', label: 'Agenda & Lieux', labelKey: 'tabConfigAgenda' },
    { id: 'config-badges', label: 'Badges', labelKey: 'tabConfigBadges' },
    { id: 'config-security', label: "Droits d'accès & Sécurité", labelKey: 'tabConfigSecurity' },
    { id: 'config-comms', label: 'Communication, E-mails & Automatisations', labelKey: 'tabConfigComms' },
    { id: 'config-modules', label: 'Modules, Apparence & Médias', labelKey: 'tabConfigModules' }
  ])
];
