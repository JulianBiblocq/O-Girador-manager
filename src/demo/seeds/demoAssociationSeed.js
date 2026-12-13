/**
 * Seed Démo : Fiche Association « Maracatu Na Chuva », matrice de permissions,
 * comptes bancaires, kits logistiques et configuration complète de la Vitrine Mostrador.
 */

import {
  DEMO_GROUP_ID,
  DEMO_SVG_BANNER,
  DEMO_SVG_STAGE,
  DEMO_SVG_COSTUME
} from './demoSeedHelpers.js';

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
        logoUrl: '/brandings/logo-nachuva-girador.svg'
      },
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
        gouvernance: { read: ['mestre', 'bureau'], write: ['mestre', 'bureau'] },
        tresorerie: { read: ['mestre', 'bureau', 'tresorier'], write: ['mestre', 'tresorier'] },
        secretariat: { read: ['mestre', 'bureau', 'secretaire'], write: ['mestre', 'bureau', 'secretaire'] },
        diffusion: { read: ['mestre', 'bureau'], write: ['mestre', 'bureau'] },
        logistique: { read: ['mestre', 'bureau', 'lutherie'], write: ['mestre', 'lutherie'] },
        lutherie: { read: ['mestre', 'lutherie'], write: ['mestre', 'lutherie'] },
        costumerie: { read: ['mestre', 'bureau', 'costumerie'], write: ['mestre', 'costumerie'] },
        studio: { read: ['mestre', 'bureau'], write: ['mestre', 'bureau'] },
        pedagogie: { read: ['mestre', 'referent'], write: ['mestre', 'referent'] },
        mestre: { read: ['mestre'], write: ['mestre'] },
        vitrine: { read: ['mestre', 'bureau'], write: ['mestre', 'bureau'] },
        config: { read: ['mestre', 'bureau'], write: ['mestre'] }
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
      publicTheme: {
        isPublished: true,
        associationName: 'Maracatu Na Chuva',
        primaryColor: '#c05621',
        secondaryColor: '#2d6a4f',
        backgroundColor: '#F4ECD8',
        textColor: '#181716',
        buttonBgColor: '#c05621',
        buttonTextColor: '#FFFFFF',
        headingFont: 'Oswald',
        bodyFont: 'Roboto',
        logoUrl: '/brandings/logo-nachuva-girador.svg',
        heroImageUrl: DEMO_SVG_BANNER,
        galleryImages: [
          { url: DEMO_SVG_STAGE, caption: 'Cortejo sur les quais de la Ria' },
          { url: DEMO_SVG_COSTUME, caption: 'Atelier lutherie & costumes au Hangar' }
        ],
        publicCatchphrase: 'Quand le baque réchauffe le crachin',
        heroCatchphrase: 'Quand le baque réchauffe le crachin',
        publicDescription: "Troupe de Maracatu de Baque Virado & Danse basée à Locoal-Mendon (Ria d'Étel).",
        aboutText: "Née sur les rives de la Ria d'Étel, Maracatu Na Chuva rassemble 20 batuqueiras, batuqueiros et danseuses autour des rythmes du Pernambouc.",
        publicContactEmail: 'contact@maracatu-nachuva.bzh',
        publicContactPhone: '06 01 02 03 04',
        afficherVieAssociative: true,
        afficherRecrutement: true,
        afficherGalerie: true,
        afficherAgenda: true,
        enableOrganizerSection: true,
        afficherNewsletter: true,
        membershipTiers: [
          { id: 'tier_plein', title: 'Adhésion Plein Tarif', price: '60 € / an', description: 'Répétitions hebdomadaires, prêt instrument au local et accès complet Organizador.' },
          { id: 'tier_reduit', title: 'Tarif Réduit / Étudiant', price: '35 € / an', description: 'Même accès complet aux répétitions, ateliers et sorties publiques.' },
          { id: 'tier_soutien', title: 'Membre Soutien & Amis', price: '20 € / an', description: 'Soutien à la lutherie artisanale et invitations aux concerts de la Ria.' }
        ],
        bureauMembres: [
          { nom: 'Mestre da Ria', role: 'Direction artistique & Président' },
          { nom: 'Gaëlle-Dandara Le Gall', role: 'Trésorière & Costumerie' },
          { nom: 'Rozenn Le Guen', role: 'Secrétaire générale' }
        ]
      }
    }
  ];
}
