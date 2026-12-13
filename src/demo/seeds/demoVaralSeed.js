/**
 * Seed Démo : Les 5 cordes du Varal (12 documents).
 * Regroupe les 3 Toadas du domaine public, les 4 fiches Culture,
 * 2 Tutos Fabrication, 1 album Photos Prestations SVG et 2 docs Admin/AG.
 */

import { DEMO_GROUP_ID, DEMO_SVG_STAGE, DEMO_SVG_COSTUME, DEMO_SVG_BANNER } from './demoSeedHelpers.js';
import { buildDemoVaralCultureSeed } from './demoVaralCultureSeed.js';

export function buildDemoVaralSeed() {
  const toadasDocs = [
    {
      id: 'demo_doc_toada_ria',
      groupId: DEMO_GROUP_ID,
      categoryId: 'Toadas',
      categorie: 'Toadas',
      type: 'song',
      titre: 'Maré Cheia de Luanda',
      order: 1,
      dateAjout: '2026-09-02T10:00:00.000Z',
      parolesOriginales: '<p><strong><u>Ê</u> <u>ma</u><u>ré</u> <u>chei</u><u>a</u> <u>vem</u> <u>de</u> <u>Lu</u><u>an</u><u>da</u></strong><br><u>O</u> <u>ba</u><u>que</u> <u>vi</u><u>ra</u><u>do</u> <u>cha</u><u>ma</u> <u>a</u> <u>na</u><u>ção</u></p>',
      traductionFrancaise: '<p>Eh marée haute qui vient de Luanda<br>Le baque virado appelle la nation</p>',
      lexique: [
        { mot: 'Maré cheia', traduction: 'Marée haute' },
        { mot: 'Baque virado', traduction: 'Rythme syncopé du Maracatu Nação' },
        { mot: 'Nação', traduction: 'Nation traditionnelle de Maracatu' }
      ]
    },
    {
      id: 'demo_doc_toada_estrela',
      groupId: DEMO_GROUP_ID,
      categoryId: 'Toadas',
      categorie: 'Toadas',
      type: 'song',
      titre: 'Estrela do Mar Brilhante',
      order: 2,
      dateAjout: '2026-09-05T10:00:00.000Z',
      parolesOriginales: '<p><strong><u>Bri</u><u>lha</u> <u>es</u><u>tre</u><u>la</u> <u>no</u> <u>céu</u> <u>do</u> <u>Reci</u><u>fe</u></strong><br><u>Sal</u><u>ve</u> <u>a</u> <u>cor</u><u>te</u> <u>e</u> <u>o</u> <u>tam</u><u>bor</u> <u>que</u> <u>re</u><u>soa</u></p>',
      traductionFrancaise: '<p>Brille étoile dans le ciel de Recife<br>Salut à la cour royale et au tambour qui résonne</p>',
      lexique: [
        { mot: 'Estrela', traduction: 'Étoile' },
        { mot: 'Corte', traduction: 'Cour royale du cortège' }
      ]
    },
    {
      id: 'demo_doc_toada_chuva',
      groupId: DEMO_GROUP_ID,
      categoryId: 'Toadas',
      categorie: 'Toadas',
      type: 'song',
      titre: 'Chuva de Ouro no Baque',
      order: 3,
      dateAjout: '2026-09-10T10:00:00.000Z',
      parolesOriginales: '<p><strong><u>Cai</u> <u>chu</u><u>va</u> <u>de</u> <u>ou</u><u>ro</u> <u>so</u><u>bre</u> <u>as</u> <u>al</u><u>fai</u><u>as</u></strong><br><u>Ca</u><u>da</u> <u>to</u><u>que</u> <u>a</u><u>cen</u><u>de</u> <u>o</u> <u>co</u><u>ra</u><u>ção</u></p>',
      traductionFrancaise: '<p>Tombe la pluie dorée sur les alfaias<br>Chaque frappe allume le cœur</p>',
      lexique: [
        { mot: 'Chuva', traduction: 'Pluie' },
        { mot: 'Ouro', traduction: 'Or' },
        { mot: 'Coração', traduction: 'Cœur' }
      ]
    }
  ];

  const otherDocs = [
    {
      id: 'demo_doc_tuto_alfaia',
      groupId: DEMO_GROUP_ID,
      categoryId: 'TutosFabrication',
      categorie: 'TutosFabrication',
      type: 'fabrication',
      pole: 'lutherie',
      titre: 'Tension des Cordages & Matage des Alfaias en Milieu Marin',
      order: 8,
      dateAjout: '2026-09-20T10:00:00.000Z',
      chapitres: [{ id: 'f1', titre: 'Étape 1 : Contrôle des peaux', texte: 'Vérifier la symétrie des tirants et détendre légèrement après une sortie sous le crachin breton.' }]
    },
    {
      id: 'demo_doc_tuto_jupe',
      groupId: DEMO_GROUP_ID,
      categoryId: 'TutosFabrication',
      categorie: 'TutosFabrication',
      type: 'fabrication',
      pole: 'costumerie',
      titre: 'Patron & Montage de la Jupe Baiana Circulaire',
      order: 9,
      dateAjout: '2026-09-22T10:00:00.000Z',
      chapitres: [{ id: 'f2', titre: 'Coupe et passepoil ocre', texte: 'Prévoir 4 mètres de coton imprimé + jupon rigide pour la tenue en mouvement.' }]
    },
    {
      id: 'demo_doc_photos_ria',
      groupId: DEMO_GROUP_ID,
      categoryId: 'PhotosPrestations',
      categorie: 'PhotosPrestations',
      type: 'image',
      pole: 'studio',
      titre: 'Album Photos — Résidence & Cortejo de la Ria',
      fileUrl: DEMO_SVG_STAGE,
      thumbnailUrl: DEMO_SVG_STAGE,
      gallery: [DEMO_SVG_STAGE, DEMO_SVG_BANNER, DEMO_SVG_COSTUME],
      order: 10,
      dateAjout: '2026-09-25T10:00:00.000Z'
    },
    {
      id: 'demo_doc_statuts_nachuva',
      groupId: DEMO_GROUP_ID,
      categoryId: 'Administratif',
      categorie: 'Administratif',
      type: 'statuts',
      pole: 'secretariat',
      titre: 'Statuts Constitutifs — Association Maracatu Na Chuva',
      texte: 'Association culturelle loi 1901 dédiée à la pratique et transmission du Maracatu de Baque Virado en Morbihan.',
      order: 11,
      dateAjout: '2026-09-01T10:00:00.000Z'
    },
    {
      id: 'demo_doc_pv_ag_2026',
      groupId: DEMO_GROUP_ID,
      categoryId: 'ComptesRendus',
      categorie: 'ComptesRendus',
      type: 'compte_rendu',
      pole: 'secretariat',
      titre: "Procès-Verbal d'Assemblée Générale — Saison 2026",
      quorum: '16 présents / 20 adhérents (quorum atteint)',
      presents: ['Mestre da Ria', 'Gaëlle-Dandara Le Gall', 'Rozenn Le Guen', 'Yann-Bento Guégan'],
      resolutions: [
        { titre: 'Approbation du bilan financier (+1 420 €)', vote: 'Adopté à l’unanimité' },
        { titre: 'Renouvellement des peaux & housses étanches', vote: 'Adopté' }
      ],
      order: 12,
      dateAjout: '2026-09-28T10:00:00.000Z'
    }
  ];

  return [...toadasDocs, ...buildDemoVaralCultureSeed(), ...otherDocs];
}
