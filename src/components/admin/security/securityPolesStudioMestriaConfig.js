/**
 * Configuration statique des pôles Studio, Pédagogie et Mestria
 * pour la matrice RBAC de `TabSecurity.jsx`.
 * Inclut l'action hors-onglet `trombinoscope-photo` dans le pôle Studio
 * sans ouvrir le pôle Studio dans la navigation latérale.
 */

export const STUDIO_MESTRIA_PERMISSION_POLES = [
  {
    id: "studio",
    label: "Studio",
    labelKey: "settings.security.tabSecurity.studio",
    desc: "Communication externe, réseaux sociaux, lettres d'info et photothèque",
    descKey: "settings.security.tabSecurity.communicationExterneReseauxSociauxLettres",
    tabs: [
      {
        id: "annonces-publish",
        label: "Le Mégaphone (Annonces)",
        labelKey: "settings.security.tabSecurity.leMegaphoneAnnonces",
        desc: "Autorise à rédiger, publier et gérer les annonces officielles sur le tableau de bord (ex: CA, Modérateur, Communication)",
        descKey: "settings.security.tabSecurity.autoriseARedigerPublierEt"
      },
      {
        id: "studio-social",
        label: "Réseaux & Médias",
        labelKey: "settings.security.tabSecurity.reseauxMedias",
        desc: "Gestion et publication sur les réseaux sociaux",
        descKey: "settings.security.tabSecurity.gestionEtPublicationSurLes"
      },
      {
        id: "newsletter",
        label: "Lettres d'info",
        labelKey: "settings.security.tabSecurity.lettresDInfo",
        desc: "Création et envoi de lettres d'information",
        descKey: "settings.security.tabSecurity.creationEtEnvoiDeLettres"
      },
      {
        id: "varal-photos",
        label: "Médiathèque Photos",
        labelKey: "settings.security.tabSecurity.mediathequePhotos",
        desc: "Dépôts et albums photos partagés des prestations",
        descKey: "settings.security.tabSecurity.depotsEtAlbumsPhotosPartages"
      },
      {
        id: "trombinoscope-photo",
        label: "Gérer les photos du Trombinoscope (Mode Studio)",
        labelKey: "security.permTrombinoscopePhoto",
        desc: "Autorise à ajouter, remplacer ou masquer un portrait dans le Trombinoscope (Mode Studio), sans ouvrir le pôle Studio.",
        descKey: "security.permTrombinoscopePhotoDesc",
        isActionPermission: true
      },
      {
        id: "studio-communication",
        label: "Communication & Brevo",
        labelKey: "settings.security.tabSecurity.communicationBrevo",
        desc: "Vidéo à la une, synchronisation Brevo, Cloud Functions et exports",
        descKey: "settings.security.tabSecurity.videoALaUneSynchronisation"
      },
      {
        id: "studio-lexique",
        label: "Lexique & Mentions",
        labelKey: "settings.security.tabSecurity.lexiqueMentions",
        desc: "Dictionnaire des termes musicaux, mentions légales et lexique",
        descKey: "settings.security.tabSecurity.dictionnaireDesTermesMusicauxMentions"
      }
    ]
  },
  {
    id: "pedagogie",
    label: "📚 Pédagogie",
    labelKey: "settings.security.tabSecurity.pedagogie",
    desc: "Transmission musicale, parcours et Varal pédagogique",
    descKey: "settings.security.tabSecurity.transmissionMusicaleParcoursEtVaral",
    tabs: [
      {
        id: "varal-manager",
        label: "Varal Pédagogique",
        labelKey: "settings.security.tabSecurity.varalPedagogique",
        desc: "Toadas, fiches de culture et tutoriels vidéo",
        descKey: "settings.security.tabSecurity.toadasFichesDeCultureEt"
      },
      {
        id: "mestre-pedagogy-qcm",
        label: "Défis",
        labelKey: "settings.security.tabSecurity.qcmQuiz",
        desc: "Gestion des questionnaires et seuils de validation",
        descKey: "settings.security.tabSecurity.gestionDesQuestionnairesEtSeuils"
      },
      {
        id: "mestre-pedagogy-dashboard",
        label: "Suivi & Analyse",
        labelKey: "settings.security.tabSecurity.suiviAnalyse",
        desc: "Visualisation de la progression et aisance des adhérents",
        descKey: "settings.security.tabSecurity.visualisationDeLaProgressionEt"
      }
    ]
  },
  {
    id: "mestre",
    label: "🥁 Mestria",
    labelKey: "settings.security.tabSecurity.mestria",
    desc: "Direction artistique et plan de scène",
    descKey: "settings.security.tabSecurity.directionArtistiqueEtPlanDe",
    tabs: [
      {
        id: "mestre-repertoire",
        label: "Répertoire",
        labelKey: "settings.security.tabSecurity.repertoire",
        desc: "Gestion de la setlist de saison et statut des morceaux",
        descKey: "settings.security.tabSecurity.gestionDeLaSetlistDe"
      },
      {
        id: "mestre-orientation",
        label: "Casting",
        labelKey: "settings.security.tabSecurity.casting",
        desc: "Gestion des affectations d'instruments et vœux d'évolution",
        descKey: "settings.security.tabSecurity.gestionDesAffectationsDInstruments"
      },
      {
        id: "mestre-stage-layout",
        label: "Plan de Scène",
        labelKey: "settings.security.tabSecurity.planDeScene",
        desc: "Création et disposition visuelle du placement scénique",
        descKey: "settings.security.tabSecurity.creationEtDispositionVisuelleDu"
      },
      {
        id: "mestre-mot-mestre",
        label: "Annonces",
        labelKey: "settings.security.tabSecurity.annonces",
        desc: "Publication des communications officielles du Mestre",
        descKey: "settings.security.tabSecurity.publicationDesCommunicationsOfficiellesDu"
      }
    ]
  }
];
