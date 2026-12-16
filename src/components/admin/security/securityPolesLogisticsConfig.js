/**
 * Configuration statique des pôles Trésorerie et Logistique
 * pour la matrice RBAC de `TabSecurity.jsx`.
 */

export const LOGISTICS_PERMISSION_POLES = [
  {
    id: "tresorerie",
    label: "🪙 Trésorerie",
    labelKey: "settings.security.tabSecurity.tresorerie",
    desc: "Gestion financière, cotisations et frais kilométriques",
    descKey: "settings.security.tabSecurity.gestionFinanciereCotisationsEtFrais",
    tabs: [
      {
        id: "dashboard-finance",
        label: "Synthèse",
        labelKey: "settings.security.tabSecurity.synthese",
        desc: "Aperçu global de la trésorerie et synthèses",
        descKey: "settings.security.tabSecurity.apercuGlobalDeLaTresorerie"
      },
      {
        id: "cotisations",
        label: "Cotisations",
        labelKey: "settings.security.tabSecurity.cotisations",
        desc: "Suivi et enregistrement des adhésions et cotisations",
        descKey: "settings.security.tabSecurity.suiviEtEnregistrementDesAdhesions"
      },
      {
        id: "events-finances",
        label: "Événements",
        labelKey: "settings.security.tabSecurity.evenements",
        desc: "Suivi financier dédié aux prestations et événements",
        descKey: "settings.security.tabSecurity.suiviFinancierDedieAuxPrestations"
      },
      {
        id: "operations-diverses",
        label: "Opérations",
        labelKey: "settings.security.tabSecurity.operations",
        desc: "Saisie des recettes et dépenses courantes hors événements",
        descKey: "settings.security.tabSecurity.saisieDesRecettesEtDepenses"
      },
      {
        id: "frais-km",
        label: "Frais",
        labelKey: "settings.security.tabSecurity.frais",
        desc: "Validation et remboursement des indemnités kilométriques",
        descKey: "settings.security.tabSecurity.validationEtRemboursementDesIndemnites"
      },
      {
        id: "reports-exports",
        label: "Exports",
        labelKey: "settings.security.tabSecurity.exports",
        desc: "Génération du grand livre et exports comptables",
        descKey: "settings.security.tabSecurity.generationDuGrandLivreEt"
      }
    ]
  },
  {
    id: "logistique",
    label: "📦 Logistique",
    labelKey: "settings.security.tabSecurity.logistique",
    desc: "Inventaire du parc d'instruments, commandes groupées, convois et malles régie",
    descKey: "settings.security.tabSecurity.inventaireDuParcDInstruments",
    tabs: [
      {
        id: "inventory",
        label: "Parc Instruments & Cautions",
        labelKey: "settings.security.tabSecurity.parcInstrumentsCautions",
        desc: "Gestion du parc d'instruments, cautions et état du matériel",
        descKey: "settings.security.tabSecurity.gestionDuParcDInstruments"
      },
      {
        id: "orders",
        label: "Commandes Groupées",
        labelKey: "settings.security.tabSecurity.commandesGroupees",
        desc: "Suivi des achats et commandes de matériel",
        descKey: "settings.security.tabSecurity.suiviDesAchatsEtCommandes"
      },
      {
        id: "logistics-carpool",
        label: "Convois & Flotte Véhicules",
        labelKey: "settings.security.tabSecurity.convoisFlotteVehicules",
        desc: "Point de départ convoi, barème km et règles de transport",
        descKey: "settings.security.tabSecurity.pointDeDepartConvoiBareme"
      },
      {
        id: "logistics-kits",
        label: "Malles Régie & Trousses Secours",
        labelKey: "settings.security.tabSecurity.mallesRegieTroussesSecours",
        desc: "Gestion des malles régie, trousses de secours, maquillage et outillage",
        descKey: "settings.security.tabSecurity.gestionDesMallesRegieTrousses"
      }
    ]
  }
];
