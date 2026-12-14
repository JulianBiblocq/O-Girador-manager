/**
 * Seed Démo : Pôle Costumerie & Vestiaire.
 * Inclut 2 modèles de tenues complets (mannequin interactif), 8 pièces en stock
 * (dont la tenue complète attribuée à Yann-Bento) et 1 chantier couture actif.
 */

import { DEMO_GROUP_ID } from './demoSeedHelpers.js';

export function buildDemoWardrobeSeed() {
  const costumes = [
    {
      id: 'demo_costume_batuque',
      groupId: DEMO_GROUP_ID,
      title: 'Tenue Batuque — Marée Haute',
      category: 'batuque',
      description: 'Tenue officielle des percussionnistes pour les sorties et festivals maritimes.',
      pieces: [
        { id: 'piece_coiffe_bandana', name: 'Coiffe / Bandana Ocre Brodé', emplacement: 'tete', obligatoire: true },
        { id: 'piece_chemise_maracatu', name: 'Chemise Coton Na Chuva', emplacement: 'torse', obligatoire: true },
        { id: 'piece_pantalon_lin', name: 'Pantalon Lin Écru Renforcé', emplacement: 'jambes', obligatoire: true },
        { id: 'piece_ceinture_cordel', name: 'Ceinture Rubans Cordel', emplacement: 'accessoire', obligatoire: true }
      ]
    },
    {
      id: 'demo_costume_danse',
      groupId: DEMO_GROUP_ID,
      title: 'Tenue Cortejo & Baianas — Ria',
      category: 'danse',
      description: 'Tenue de scène lumineuse pour la Dama do Paço, les Baianas et la section Danse.',
      pieces: [
        { id: 'piece_turban_baiana', name: 'Turban & Couronne Florale', emplacement: 'tete', obligatoire: true },
        { id: 'piece_blouse_dentelle', name: 'Blouse Broderie Anglaise', emplacement: 'torse', obligatoire: true },
        { id: 'piece_jupe_baiana', name: 'Jupe Circulaire Baiana Ocre & Mer', emplacement: 'jambes', obligatoire: true },
        { id: 'piece_chale_cortejo', name: 'Châle de Cortejo Doré', emplacement: 'accessoire', obligatoire: false }
      ]
    }
  ];

  const wardrobeInventory = [
    { id: 'demo_wp_1', groupId: DEMO_GROUP_ID, type: 'Chemise Coton Na Chuva', taille: 'L', etat: 'Neuf', statut: 'emprunte', emprunteurId: 'demo_membre_yann', emprunteurNom: 'Yann-Bento Guégan' },
    { id: 'demo_wp_2', groupId: DEMO_GROUP_ID, type: 'Pantalon Lin Écru Renforcé', taille: 'L', etat: 'Bon', statut: 'emprunte', emprunteurId: 'demo_membre_yann', emprunteurNom: 'Yann-Bento Guégan' },
    { id: 'demo_wp_3', groupId: DEMO_GROUP_ID, type: 'Ceinture Rubans Cordel', taille: 'M', etat: 'Neuf', statut: 'emprunte', emprunteurId: 'demo_membre_yann', emprunteurNom: 'Yann-Bento Guégan' },
    { id: 'demo_wp_4', groupId: DEMO_GROUP_ID, type: 'Jupe Circulaire Baiana', taille: 'M', etat: 'Neuf', statut: 'emprunte', emprunteurId: 'demo_tresoriere_gaelle', emprunteurNom: 'Gaëlle-Dandara Le Gall' },
    { id: 'demo_wp_5', groupId: DEMO_GROUP_ID, type: 'Jupe Circulaire Baiana', taille: 'S', etat: 'Bon', statut: 'emprunte', emprunteurId: 'demo_user_solene', emprunteurNom: 'Solène Tanguy' },
    { id: 'demo_wp_6', groupId: DEMO_GROUP_ID, type: 'Chemise Coton Na Chuva', taille: 'M', etat: 'Bon', statut: 'local', emprunteurId: '' },
    { id: 'demo_wp_7', groupId: DEMO_GROUP_ID, type: 'Coiffe / Bandana Ocre Brodé', taille: 'M', etat: 'Neuf', statut: 'emprunte', emprunteurId: 'demo_membre_yann', emprunteurNom: 'Yann-Bento Guégan' },
    { id: 'demo_wp_8', groupId: DEMO_GROUP_ID, type: 'Cape Pluie Toile Cirée Jaune', taille: 'XL', etat: 'Moyen', statut: 'reparation', emprunteurId: '' }
  ];

  const coutureProjects = [
    {
      id: 'demo_cp_baianas_2026',
      groupId: DEMO_GROUP_ID,
      name: 'Confection 6 Jupes Baianas & Capes Pluie',
      needs: '18m coton imprimé ocre, 30m ruban vert forêt, élastiques 4cm, biais doré',
      cost: 245,
      status: 'en_cours',
      responsableId: 'demo_tresoriere_gaelle',
      createdAt: '2026-10-15T14:00:00.000Z'
    }
  ];

  const workshops = [
    {
      id: 'demo_ws_ceintures',
      groupId: DEMO_GROUP_ID,
      titre: 'Tuto Couture — Ceinture à Rubans Cordel',
      description: 'Guide rapide en 4 étapes pour assembler sa ceinture de cortège.',
      createdAt: '2026-10-01T10:00:00.000Z'
    }
  ];

  return { costumes, wardrobeInventory, coutureProjects, workshops };
}
