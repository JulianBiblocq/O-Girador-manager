/**
 * Configuration statique des pôles institutionnels (Gouvernance, Secrétariat, Diffusion)
 * pour la matrice RBAC de `TabSecurity.jsx`.
 */

export const ORG_PERMISSION_POLES = [
  {
    id: "gouvernance",
    label: "🏛️ Gouvernance",
    labelKey: "settings.security.tabSecurity.gouvernance",
    desc: "Pilotage stratégique, réunions et délibérations du Conseil d'Administration",
    descKey: "settings.security.tabSecurity.pilotageStrategiqueReunionsEtDeliberations",
    tabs: [
      {
        id: "ca-reunions",
        label: "Réunions & PV",
        labelKey: "settings.security.tabSecurity.reunionsPv",
        desc: "Ordres du jour, délibérations et procès-verbaux de réunions",
        descKey: "settings.security.tabSecurity.ordresDuJourDeliberationsEt"
      },
      {
        id: "ca-reports",
        label: "Bilans & Rapports AG",
        labelKey: "settings.security.tabSecurity.bilansRapportsAg",
        desc: "Consolidation multi-pôles et bilans pour l'Assemblée Générale",
        descKey: "settings.security.tabSecurity.consolidationMultiPolesEtBilans"
      },
      {
        id: "ca-documents",
        label: "Registre & Statuts",
        labelKey: "settings.security.tabSecurity.registreStatuts",
        desc: "Documents officiels, statuts, règlement intérieur et PV officiels",
        descKey: "settings.security.tabSecurity.documentsOfficielsStatutsReglementInterieur"
      },
      {
        id: "ca-finances",
        label: "Synthèse Financière",
        labelKey: "settings.security.tabSecurity.syntheseFinanciere",
        desc: "Aperçu global des comptes, trésorerie et synthèses financières",
        descKey: "settings.security.tabSecurity.apercuGlobalDesComptesTresorerie"
      },
      {
        id: "ca-prestations",
        label: "Dates & Engagements",
        labelKey: "settings.security.tabSecurity.datesEngagements",
        desc: "Suivi stratégique des prestations, devis et engagements",
        descKey: "settings.security.tabSecurity.suiviStrategiqueDesPrestationsDevis"
      }
    ]
  },
  {
    id: "secretariat",
    label: "📋 Secrétariat",
    labelKey: "settings.security.tabSecurity.secretariat",
    desc: "Gestion statutaire, annuaire, bilans d'activité, registre des dates et documents officiels",
    descKey: "settings.security.tabSecurity.gestionStatutaireAnnuaireBilansD",
    tabs: [
      {
        id: "export-annu",
        label: "Annuaire & Exports",
        labelKey: "settings.security.tabSecurity.annuaireExports",
        desc: "Accès à la liste des adhérents et export CSV/Excel",
        descKey: "settings.security.tabSecurity.accesALaListeDes"
      },
      {
        id: "studio-events",
        label: "Registre des dates",
        labelKey: "settings.security.tabSecurity.registreDesDates",
        desc: "Tableau d'édition rapide et globale des événements",
        descKey: "settings.security.tabSecurity.tableauDEditionRapideEt"
      },
      {
        id: "varal-secretariat",
        label: "Documents officiels",
        labelKey: "settings.security.tabSecurity.documentsOfficiels",
        desc: "Documents administratifs et comptes-rendus officiels",
        descKey: "settings.security.tabSecurity.documentsAdministratifsEtComptesRendus"
      },
      {
        id: "secretariat-documents",
        label: "Chartes, Santé & Liens",
        labelKey: "settings.security.tabSecurity.chartesSanteLiens",
        desc: "Gestion des chartes, droits à l'image RGPD, attestations médicales et liens cloud",
        descKey: "settings.security.tabSecurity.gestionDesChartesDroitsA"
      }
    ]
  },
  {
    id: "diffusion",
    label: "🎷 Diffusion",
    labelKey: "settings.security.tabSecurity.diffusion",
    desc: "Suivi des prestations, opportunités de concerts et carnet de prospection",
    descKey: "settings.security.tabSecurity.suiviDesPrestationsOpportunitesDe",
    tabs: [
      {
        id: "gigs-pipeline",
        label: "Suivi des Prestations",
        labelKey: "settings.security.tabSecurity.suiviDesPrestations",
        desc: "Gestion de l'entonnoir des prestations (demandes, devis, options, factures)",
        descKey: "settings.security.tabSecurity.gestionDeLEntonnoirDes"
      },
      {
        id: "diffusion-contacts",
        label: "Carnet de contacts",
        labelKey: "poles.tabDiffusionContacts",
        desc: "Accès au carnet de prospection, imports CSV/.mbox et campagnes Brevo (hérite de Suivi des Prestations si non défini)",
        descKey: "settings.security.tabSecurity.carnetDeContactsDesc"
      }
    ]
  }
];
