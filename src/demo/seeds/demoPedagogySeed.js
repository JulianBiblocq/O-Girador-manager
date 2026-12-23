/**
 * Seed Démo : Pôle Pédagogie & Mestria.
 * Inclut 4 morceaux de répertoire structurés, 4 entraînements progressifs,
 * 2 signalements élèves « À réviser », les parcours et l'aisance multi-utilisateurs.
 */

import { DEMO_GROUP_ID } from './demoSeedHelpers.js';

export function buildDemoPedagogySeed() {
  const repertoire = [
    {
      id: 'demo_rep_luanda',
      groupId: DEMO_GROUP_ID,
      titre: 'Baque de Luanda',
      rythme: 'Baque Virado',
      bpm: 108,
      tempo: 108,
      statutSaison: 'saison',
      isPublished: true,
      etatValidation: 'valide',
      sequenceurId: 'demo_preset_luanda',
      toadaDocId: 'demo_doc_toada_ria',
      nacao: 'Estrela Brilhante',
      cultureDocId: 'demo_doc_culture_nations_mestres',
      cultureDocIds: ['demo_doc_culture_nations_mestres'],
      tracks: [
        { name: 'Alfaia Marcante', instrument: 'Alfaia Marcante', steps: 'X . . . X . X . X . . . X . . .' }
      ],
      customQuestions: [
        {
          id: 'demo_q_luanda_1',
          texte: 'Quel instrument lance l’appel initial dans Baque de Luanda ?',
          bonneReponse: 'Le Gonguê suivi de la Caixa',
          mauvaisesReponses: ['L’Agbê seul', 'Le Mineiro en solo', 'La flûte'],
          feedback: 'L’appel est donné par le Gonguê et complété par la réponse de Caixa.'
        },
        {
          id: 'demo_q_luanda_2',
          texte: 'Sur quels temps l’Alfaia Marcante appuie-t-elle principalement le baque ?',
          bonneReponse: 'Les temps 1 et 3',
          mauvaisesReponses: ['Uniquement le temps 4', 'Les contretemps impairs uniquement', 'Un silence continu'],
          feedback: 'L’assise de l’Alfaia Marcante porte l’ancrage sur les temps 1 et 3.'
        },
        {
          id: 'demo_q_luanda_3',
          texte: 'Quelle dynamique caractérise la section Virada & Chœur ?',
          bonneReponse: 'Une montée dynamique sur Maré Cheia',
          mauvaisesReponses: ['Un arrêt complet du chant', 'Une baisse progressive jusqu’au silence', 'Un tempo divisé par deux'],
          feedback: 'La Virada prépare et soutient la montée du chœur sur Maré Cheia.'
        }
      ],
      structure: [
        { section: 'Appel Mestre', mesures: 2, notes: 'Appel gonguê + réponse caixa' },
        { section: 'Baque Principal', mesures: 8, notes: 'Marcante appuyé sur temps 1 et 3' },
        { section: 'Virada & Chœur', mesures: 4, notes: 'Montée dynamique sur Maré Cheia' }
      ]
    },
    {
      id: 'demo_rep_nagou',
      groupId: DEMO_GROUP_ID,
      titre: 'Nagô da Ria',
      rythme: 'Baque de Parada',
      bpm: 114,
      tempo: 114,
      statutSaison: 'saison',
      isPublished: true,
      etatValidation: 'valide',
      sequenceurId: 'demo_preset_nagou',
      toadaDocId: 'demo_doc_toada_estrela',
      structure: [
        { section: 'Intro Alfaias', mesures: 4, notes: 'Roulement progressif' },
        { section: 'Parada Sèche', mesures: 2, notes: 'Break collectif sur 4e temps' }
      ]
    },
    {
      id: 'demo_rep_arrasto',
      groupId: DEMO_GROUP_ID,
      titre: 'Arrasto do Crachin',
      rythme: 'Arrasto',
      bpm: 102,
      tempo: 102,
      statutSaison: 'saison',
      isPublished: true,
      etatValidation: 'en_cours',
      sequenceurId: 'demo_preset_arrasto',
      toadaDocId: 'demo_doc_toada_chuva',
      structure: [
        { section: 'Marche Lente', mesures: 8, notes: 'Déambulation lourde et chaloupée' },
        { section: 'Relance Repique', mesures: 4, notes: 'Dialogue Repique / Agbê' }
      ]
    },
    {
      id: 'demo_rep_malungos',
      groupId: DEMO_GROUP_ID,
      titre: 'Baque dos Malungos',
      rythme: 'Baque Virado',
      bpm: 118,
      tempo: 118,
      statutSaison: 'saison',
      isPublished: true,
      etatValidation: 'valide',
      sequenceurId: 'demo_preset_malungos',
      toadaDocId: 'demo_doc_toada_ria',
      structure: [
        { section: 'Appel Double', mesures: 2, notes: 'Coupure nette + départ tutti' },
        { section: 'Final Cortejo', mesures: 8, notes: 'Accélération progressive maîtrisée' }
      ]
    }
  ];

  const trainings = [
    { id: 'demo_tr_luanda', groupId: DEMO_GROUP_ID, presetId: 'demo_preset_luanda', title: 'Entraînement progressif — Baque de Luanda', startBpm: 85, targetBpm: 108, stepBpm: 8, stages: [85, 93, 101, 108] },
    { id: 'demo_tr_nagou', groupId: DEMO_GROUP_ID, presetId: 'demo_preset_nagou', title: 'Entraînement progressif — Nagô da Ria', startBpm: 90, targetBpm: 114, stepBpm: 8, stages: [90, 98, 106, 114] },
    { id: 'demo_tr_arrasto', groupId: DEMO_GROUP_ID, presetId: 'demo_preset_arrasto', title: 'Entraînement progressif — Arrasto do Crachin', startBpm: 80, targetBpm: 102, stepBpm: 7, stages: [80, 87, 94, 102] },
    { id: 'demo_tr_malungos', groupId: DEMO_GROUP_ID, presetId: 'demo_preset_malungos', title: 'Entraînement progressif — Baque dos Malungos', startBpm: 94, targetBpm: 118, stepBpm: 8, stages: [94, 102, 110, 118] }
  ];

  const mestreSignals = [
    {
      id: 'demo_sig_1',
      groupId: DEMO_GROUP_ID,
      pieceId: 'demo_rep_arrasto',
      pieceTitle: 'Arrasto do Crachin',
      userId: 'demo_membre_yann',
      userName: 'Yann-Bento Guégan',
      type: 'a_reviser',
      note: 'Transition vers la relance Repique à retravailler au tempo lent.',
      createdAt: '2026-11-10T18:30:00.000Z'
    },
    {
      id: 'demo_sig_2',
      groupId: DEMO_GROUP_ID,
      pieceId: 'demo_rep_nagou',
      pieceTitle: 'Nagô da Ria',
      userId: 'demo_user_anais',
      userName: 'Anaïs Rio',
      type: 'a_reviser',
      note: 'Placement exact du break Caixa sur la parada sèche.',
      createdAt: '2026-11-12T19:15:00.000Z'
    }
  ];

  const parcours = [
    {
      id: DEMO_GROUP_ID,
      _scopeKey: 'users/demo_mestre_nachuva/parcours',
      userId: 'demo_mestre_nachuva',
      groupId: DEMO_GROUP_ID,
      evaluations: { demo_rep_luanda: 'referent', demo_rep_nagou: 'referent', demo_rep_arrasto: 'referent', demo_rep_malungos: 'referent' },
      piecesProgress: { demo_rep_luanda: { confort: 'referent', vocalStage: 'autonome' } },
      revisionsDemandees: {}
    },
    {
      id: DEMO_GROUP_ID,
      _scopeKey: 'users/demo_membre_yann/parcours',
      userId: 'demo_membre_yann',
      groupId: DEMO_GROUP_ID,
      evaluations: { demo_rep_luanda: 'alaise', demo_rep_nagou: 'pratique', demo_rep_arrasto: 'decouverte', demo_rep_malungos: 'pratique' },
      piecesProgress: {
        demo_rep_luanda: { confort: 'alaise', vocalStage: 'choeur' },
        demo_rep_nagou: { confort: 'pratique', vocalStage: 'decouverte' }
      },
      revisionsDemandees: { demo_rep_arrasto: true }
    },
    {
      id: DEMO_GROUP_ID,
      _scopeKey: 'users/demo_tresoriere_gaelle/parcours',
      userId: 'demo_tresoriere_gaelle',
      groupId: DEMO_GROUP_ID,
      evaluations: { demo_rep_luanda: 'alaise', demo_rep_nagou: 'alaise', demo_rep_malungos: 'pratique' },
      piecesProgress: { demo_rep_luanda: { confort: 'alaise', vocalStage: 'choeur' } },
      revisionsDemandees: {}
    },
    {
      id: DEMO_GROUP_ID,
      _scopeKey: 'users/demo_user_soig/parcours',
      userId: 'demo_user_soig',
      groupId: DEMO_GROUP_ID,
      evaluations: { demo_rep_luanda: 'referent', demo_rep_nagou: 'referent', demo_rep_arrasto: 'alaise' },
      revisionsDemandees: {}
    }
  ];

  const aisance = [
    { id: 'demo_tr_luanda', _scopeKey: 'users/demo_membre_yann/aisance', userId: 'demo_membre_yann', groupId: DEMO_GROUP_ID, trainingId: 'demo_tr_luanda', stagesCompleted: [0, 1, 2] },
    { id: 'demo_tr_nagou', _scopeKey: 'users/demo_membre_yann/aisance', userId: 'demo_membre_yann', groupId: DEMO_GROUP_ID, trainingId: 'demo_tr_nagou', stagesCompleted: [0, 1] },
    { id: 'reflexes', _scopeKey: 'users/demo_membre_yann/aisance', userId: 'demo_membre_yann', groupId: DEMO_GROUP_ID, demo_rep_luanda_alfaia: { pieceId: 'demo_rep_luanda', score: 5, totalSignals: 5, perfectScore: true } },
    { id: 'conducteurs', _scopeKey: 'users/demo_membre_yann/aisance', userId: 'demo_membre_yann', groupId: DEMO_GROUP_ID, demo_rep_luanda_conductor: { pieceId: 'demo_rep_luanda', perfectScore: true } },
    { id: 'demo_tr_luanda', _scopeKey: 'users/demo_mestre_nachuva/aisance', userId: 'demo_mestre_nachuva', groupId: DEMO_GROUP_ID, trainingId: 'demo_tr_luanda', stagesCompleted: [0, 1, 2, 3] },
    { id: 'demo_tr_nagou', _scopeKey: 'users/demo_user_soig/aisance', userId: 'demo_user_soig', groupId: DEMO_GROUP_ID, trainingId: 'demo_tr_nagou', stagesCompleted: [0, 1, 2, 3] }
  ];

  return { repertoire, trainings, mestre_signals: mestreSignals, parcours, aisance };
}
