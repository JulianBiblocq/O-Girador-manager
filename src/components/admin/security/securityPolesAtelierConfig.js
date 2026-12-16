/**
 * Configuration statique des pôles d'atelier (Lutherie, Costumerie)
 * pour la matrice RBAC de `TabSecurity.jsx`.
 */

export const ATELIER_PERMISSION_POLES = [
  {
    id: "lutherie",
    label: "🪚 Lutherie & Atelier",
    labelKey: "settings.security.tabSecurity.lutherieAtelier",
    desc: "Artisanat, modèles d'instruments, établi, pièces détachées et outillage",
    descKey: "settings.security.tabSecurity.artisanatModelesDInstrumentsEtabli",
    tabs: [
      {
        id: "inventory-projects",
        label: "Établi & chantiers",
        labelKey: "settings.security.tabSecurity.etabliChantiers",
        desc: "Suivi des chantiers de fabrication et réparations lourdes",
        descKey: "settings.security.tabSecurity.suiviDesChantiersDeFabrication"
      },
      {
        id: "instrument-models",
        label: "Modèles d'instruments",
        labelKey: "settings.security.tabSecurity.modelesDInstruments",
        desc: "Fiches techniques, nomenclatures et gabarits de fabrication",
        descKey: "settings.security.tabSecurity.fichesTechniquesNomenclaturesEtGabarits"
      },
      {
        id: "inventory-parts",
        label: "Pièces détachées",
        labelKey: "settings.security.tabSecurity.piecesDetachees",
        desc: "Gestion des stocks de fûts, cercles, peaux et accastillage",
        descKey: "settings.security.tabSecurity.gestionDesStocksDeFuts"
      },
      {
        id: "inventory-supplies",
        label: "Matières premières",
        labelKey: "settings.security.tabSecurity.matieresPremieres",
        desc: "Suivi des cordes, tirants, vernis et consommables",
        descKey: "settings.security.tabSecurity.suiviDesCordesTirantsVernis"
      },
      {
        id: "workshop-tools",
        label: "Outillage",
        labelKey: "settings.security.tabSecurity.outillage",
        desc: "Inventaire des outils et machines de l'atelier",
        descKey: "settings.security.tabSecurity.inventaireDesOutilsEtMachines"
      },
      {
        id: "varal-lutherie",
        label: "Varal Lutherie",
        labelKey: "settings.security.tabSecurity.varalLutherie",
        desc: "Tutoriels et plans de fabrication artisanale",
        descKey: "settings.security.tabSecurity.tutorielsEtPlansDeFabrication"
      },
      {
        id: "canValidateWorkshopSteps",
        label: "Validation d'atelier & Fiche suiveuse",
        labelKey: "settings.security.tabSecurity.validationDAtelierFicheSuiveuse",
        desc: "Autorise à valider les étapes d'usinage et à demander des retouches sur l'établi",
        descKey: "settings.security.tabSecurity.autoriseAValiderLesEtapes"
      }
    ]
  },
  {
    id: "costumerie",
    label: "🧵 Costumerie",
    labelKey: "settings.security.tabSecurity.costumerie",
    desc: "Artisanat textile, confection des tenues, patrons, tissus et mensurations",
    descKey: "settings.security.tabSecurity.artisanatTextileConfectionDesTenues",
    tabs: [
      {
        id: "wardrobe-projects",
        label: "Établi de confection",
        labelKey: "settings.security.tabSecurity.etabliDeConfection",
        desc: "Suivi des projets et chantiers couture en cours",
        descKey: "settings.security.tabSecurity.suiviDesProjetsEtChantiers"
      },
      {
        id: "wardrobe-models",
        label: "Modèles & Patrons",
        labelKey: "settings.security.tabSecurity.modelesPatrons",
        desc: "Gestion des modèles de costumes et pièces requises",
        descKey: "settings.security.tabSecurity.gestionDesModelesDeCostumes"
      },
      {
        id: "wardrobe-pieces",
        label: "Vestiaire physique",
        labelKey: "settings.security.tabSecurity.vestiairePhysique",
        desc: "Stock unitaire des tenues, état et prêts aux membres",
        descKey: "settings.security.tabSecurity.stockUnitaireDesTenuesEtat"
      },
      {
        id: "wardrobe-supplies",
        label: "Tissus & Mercerie",
        labelKey: "settings.security.tabSecurity.tissusMercerie",
        desc: "Gestion des rouleaux de tissus, fils, boutons et consommables",
        descKey: "settings.security.tabSecurity.gestionDesRouleauxDeTissus"
      },
      {
        id: "wardrobe-tools",
        label: "Machines & Outils",
        labelKey: "settings.security.tabSecurity.machinesOutils",
        desc: "Inventaire des machines à coudre, surjeteuses et outils",
        descKey: "settings.security.tabSecurity.inventaireDesMachinesACoudre"
      },
      {
        id: "wardrobe-sizes",
        label: "Tailles & Mensurations",
        labelKey: "settings.security.tabSecurity.taillesMensurations",
        desc: "Tableau des tailles et mensurations des danseurs et musiciens",
        descKey: "settings.security.tabSecurity.tableauDesTaillesEtMensurations"
      },
      {
        id: "varal-costumerie",
        label: "Varal Costumerie",
        labelKey: "settings.security.tabSecurity.varalCostumerie",
        desc: "Patrons de coupe et fiches techniques de couture",
        descKey: "settings.security.tabSecurity.patronsDeCoupeEtFiches"
      }
    ]
  }
];
