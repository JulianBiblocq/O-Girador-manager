/**
 * Sous-module Seed Démo : Les 4 fiches Culture de la corde Varal `Culture`
 * (Orixás bicolore, Nations et Mestres, Histoire & Cortège, Cuisine).
 */

import { DEMO_GROUP_ID } from './demoSeedHelpers.js';

export function buildDemoVaralCultureSeed() {
  return [
    {
      id: 'demo_doc_culture_iemanja',
      groupId: DEMO_GROUP_ID,
      categoryId: 'Culture',
      categorie: 'Culture',
      type: 'culture_fiche',
      categorieFiche: 'Orixás',
      themeCulture: 'orixas',
      personnageOrisha: 'Iemanjá',
      couleur1: '#1d4ed8',
      couleur2: '#e0f2fe',
      titre: "Iemanjá, Reine des Marées et de l'Océan",
      order: 4,
      dateAjout: '2026-09-12T10:00:00.000Z',
      chapitres: [
        {
          id: 'c1',
          titre: 'Symbolique des eaux salées',
          texte: "Iemanjá protège les navigateurs, les pêcheurs et les cortèges côtiers. Ses couleurs sont le bleu profond et l'argent cristallin."
        }
      ]
    },
    {
      id: 'demo_doc_culture_nations_mestres',
      groupId: DEMO_GROUP_ID,
      categoryId: 'Culture',
      categorie: 'Culture',
      type: 'culture_fiche',
      categorieFiche: 'Nations & Mestres',
      themeCulture: 'nations_mestres',
      titre: 'Nations Historiques de Recife & Lignée des Mestres',
      order: 5,
      dateAjout: '2026-09-14T10:00:00.000Z',
      chapitres: [
        {
          id: 'c2',
          titre: 'Nações de Baque Virado',
          texte: 'De Leão Coroado (1863) à Porto Rico et Estrela Brilhante, chaque Nation porte une signature de baque, un étendard et un Mestre gardien de la tradition.'
        }
      ]
    },
    {
      id: 'demo_doc_culture_cortejo',
      groupId: DEMO_GROUP_ID,
      categoryId: 'Culture',
      categorie: 'Culture',
      type: 'culture_fiche',
      categorieFiche: 'Histoire & Cortège',
      themeCulture: 'cortejo',
      titre: 'Le Cortejo Royal : Dama do Paço, Calunga & Baianas',
      order: 6,
      dateAjout: '2026-09-16T10:00:00.000Z',
      chapitres: [
        {
          id: 'c3',
          titre: 'Architecture du défilé',
          texte: "Le cortège ouvre avec le Porta-Estandarte et la Dama do Paço portant la Calunga, entourés des Baianas précédant le Roi, la Reine et le Batuque."
        }
      ]
    },
    {
      id: 'demo_doc_culture_cuisine',
      groupId: DEMO_GROUP_ID,
      categoryId: 'Culture',
      categorie: 'Culture',
      type: 'culture_fiche',
      categorieFiche: 'Cuisine',
      themeCulture: 'cuisine',
      titre: 'Saveurs du Nordeste : Acarajé, Vatapá & Tapioca',
      order: 7,
      dateAjout: '2026-09-18T10:00:00.000Z',
      chapitres: [
        {
          id: 'c4',
          titre: 'Partage convivial après répétition',
          texte: 'Recette traditionnelle des beignets de haricots fradinho à la pâte de crevettes et lait de coco.'
        }
      ]
    }
  ];
}
