/**
 * Seed Démo : Fiche Association « Maracatu Na Chuva », matrice de permissions,
 * comptes bancaires, kits logistiques et configuration complète de la Vitrine Mostrador.
 */

import { DEMO_GROUP_ID } from './demoSeedHelpers.js';
import { buildDemoMostradorPublicTheme } from './demoMostradorThemeSeed.js';
import { DEMO_DIFFUSION_BREVO_SUMMARY } from '../../data/demoDiffusionContactsExtra.js';

export function buildDemoAssociationSeed() {
  return [
    {
      id: DEMO_GROUP_ID,
      nom: 'Maracatu Na Chuva',
      rna: 'W561009999',
      siret: '89123456700012',
      ville: "Locoal-Mendon (Ria d'Étel)",
      adresseLocal: "Hangar associatif de l'Isthme, 56550 Locoal-Mendon",
      adresseSiegeSocial: "Hangar associatif de l'Isthme, 56550 Locoal-Mendon",
      adresse: "Hangar associatif de l'Isthme, 56550 Locoal-Mendon",
      adresseCP: '56550',
      adresseVille: 'Locoal-Mendon',
      universe: 'maracatu',
      currency: 'EUR',
      defaultLanguage: 'fr',
      hasDanceSection: true,
      devise: 'Quand le baque réchauffe le crachin',
      majoriteFeminine: true,
      activerPresenceEnLigne: true,
      onboardingCompleted: true,
      agendaEnableStageLayout: true,
      agendaEnableMaybeStatus: true,
      wardrobeMemberMode: 'personal',
      enabledModules: null,
      features: { repertoireEleves: true, defisEnLigne: true },
      branding: {
        appName: 'Maracatu Na Chuva',
        colors: { background: '#f4ecd8', primary: '#c05621', secondary: '#2d6a4f', text: '#181716' },
        logoUrl: '/brandings/logo-nachuva-pur.svg',
        combinedLogoUrl: '/brandings/logo-nachuva-girador.svg'
      },
      combinedLogoUrl: '/brandings/logo-nachuva-girador.svg',
      tagsDisponibles: [
        { id: 'mestre', nomM: 'Mestre', nomF: 'Mestra', isSystem: true },
        { id: 'bureau', nomM: 'Bureau', nomF: 'Bureau', isSystem: true },
        { id: 'tresorier', nomM: 'Trésorier', nomF: 'Trésorière', isSystem: true },
        { id: 'secretaire', nomM: 'Secrétaire', nomF: 'Secrétaire', isSystem: true },
        { id: 'referent', nomM: 'Référent', nomF: 'Référente' },
        { id: 'lutherie', nomM: 'Lutherie', nomF: 'Lutherie' },
        { id: 'costumerie', nomM: 'Costumerie', nomF: 'Costumerie' },
        { id: 'batuqueiro', nomM: 'Batuqueiro', nomF: 'Batuqueira' },
        { id: 'danseur', nomM: 'Danseur', nomF: 'Danseuse' },
        { id: 'covoit', nomM: 'Covoiturage', nomF: 'Covoiturage' }
      ],
      permissionsMatrice: {
        gouvernance: ['mestre', 'bureau'],
        tresorerie: ['mestre', 'tresorier'],
        secretariat: ['mestre', 'secretaire'],
        diffusion: ['mestre', 'referent'],
        logistique: ['mestre', 'lutherie'],
        lutherie: ['mestre', 'lutherie'],
        costumerie: ['mestre', 'costumerie'],
        studio: ['mestre', 'secretaire'],
        pedagogie: ['mestre', 'referent'],
        mestre: ['mestre'],
        vitrine: ['mestre', 'secretaire'],
        config: ['mestre']
      },
      instrumentsDisponibles: [
        'Alfaia Marcante', 'Alfaia Meião', 'Alfaia Repique',
        'Caixa', 'Gonguê', 'Mineiro', 'Agbê', 'Danse'
      ],
      linkedInstruments: [
        { name: 'Alfaias', instruments: ['Alfaia Marcante', 'Alfaia Meião', 'Alfaia Repique'] },
        { name: 'Sementes', instruments: ['Agbê', 'Mineiro'] }
      ],
      logisticsKits: [
        { pupitre: 'Alfaia Marcante', accessories: ['demo_sup_baq_alfaia', 'demo_sup_sangle_nylon'] },
        { pupitre: 'Caixa', accessories: ['demo_sup_baq_caixa', 'demo_sup_sangle_nylon'] }
      ],
      bankAccounts: [
        { id: 'acc_courant', name: 'Compte Courant', balance: 2840.00, threshold: 500, updatedAt: '2026-11-01' },
        { id: 'acc_livreta', name: 'Livret Associatif', balance: 3500.00, threshold: 1000, updatedAt: '2026-11-01' },
        { id: 'acc_caisse', name: 'Caisse liquide', balance: 185.00, threshold: 50, updatedAt: '2026-11-01' }
      ],
      montantAdhesion: 60,
      montantCotisation: 60,
      montantCautionDefaut: 150,
      categoriesTransactions: ['Prestations', 'Adhésions', 'Subventions', 'Matériel', 'Lutherie', 'Costumerie', 'Assurance', 'Local', 'Autre'],
      optionsCotisation: [
        { id: 'opt_costume', nom: 'Location Costume Scène', montant: 20 },
        { id: 'opt_stage', nom: 'Accès Masterclasses', montant: 30 }
      ],
      mentionTVA: 'Association loi 1901 exonérée de TVA (art. 261-7-1 du CGI)',
      ribIban: 'FR76 1234 5678 9012 3456 7890 123',
      titulaireCompte: 'Association Maracatu Na Chuva',
      domiciliationBancaire: "Crédit Maritime — Agence d'Étel",
      vitrineViews: 412,
      motDuMestre: "Bravo pour l'énergie du dernier filage ! On peaufine les appels de Baque Virado pour la Fête Maritime de la Ria.",
      motDuMestreAuteur: 'Mestre da Ria',
      motDuMestrePublie: true,
      youtubePlaylists: [
        { id: 'pl_demo_prestations', label: 'Prestations', playlistId: 'PLdemoPrestations01' },
        { id: 'pl_demo_ateliers', label: 'Ateliers & Filages', playlistId: 'PLdemoAteliers02' }
      ],
      videoALaUne: {
        active: true,
        titre: 'Dernières vidéos du groupe',
        url: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
        pinnedVideoTitle: "Filage d'ensemble — Stage d'hiver",
        playlistId: '',
        playlistUrl: '',
        maxItems: 12,
        items: [
          { videoId: 'M7lc1UVf-VE', title: "Filage d'ensemble — Stage d'hiver", isPinned: true },
          { videoId: 'aqz-KE-bpKQ', title: 'Captation scénique — Fête du port', isPinned: false },
          { videoId: 'ScMzIvxBSi4', title: 'Atelier rythmique et cohésion de groupe', isPinned: false }
        ],
        updatedAt: '2026-11-15T10:00:00.000Z'
      },
      diffusionFollowUpEnabled: true,
      diffusionFollowUpDelayDays: 20,
      diffusionFollowUpDayMode: 'business',
      diffusionFollowUpTemplateId: '102',
      diffusionAutoSyncBrevoEnabled: true,
      diffusionDailyQuotaWarnThreshold: 200,
      diffusionBrevoSummary: { ...DEMO_DIFFUSION_BREVO_SUMMARY },
      publicTheme: buildDemoMostradorPublicTheme()
    }
  ];
}
