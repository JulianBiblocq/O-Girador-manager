/**
 * Tests unitaires ciblés — LOT 2 : Pilotage « Pédagogie > Défis ».
 * Vérifie :
 * 1. pieceDoc.customQuestions + pieceDoc.quizOverrides + qcmGlobalConfig dans buildPieceRevisionQuestions.
 * 2. isPreviewMode === true bloque toute écriture Firestore dans persistAutoEvalQuizResults.
 * 3. Câblage effectif de monParcoursPieceChallenges dans AtelierEntrainement.jsx.
 * 4. Purge complète des reliquats « Mon Parcours » / « Carnet d'aisance » dans le pôle Pédagogie et ses guides.
 * 5. Traducteur d'aperçu FR / PT-BR (createScopedTranslator).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPieceRevisionQuestions } from '../src/utils/pieceRevisionQuizBuilder.js';
import { buildDeterministicQuizQuestionId } from '../src/utils/quizOverrideKeyHelper.js';
import { persistAutoEvalQuizResults } from '../src/utils/autoEvalResultsSync.js';
import { createScopedTranslator } from '../src/utils/quizPreviewTranslator.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

// 1. buildPieceRevisionQuestions : customQuestions + quizOverrides + qcmGlobalConfig
{
  const rythmeDetId = buildDeterministicQuizQuestionId({
    sourceId: 'piece_1',
    category: 'repertoire',
    targetField: 'rythme'
  });

  const pieceDoc = {
    id: 'piece_1',
    titre: 'Estrela Brilhante',
    rythme: 'Baque Virado',
    nacao: 'Estrela Brilhante do Recife',
    customQuestions: [
      {
        id: 'custom_q_1',
        targetField: 'custom',
        texte: 'Quel signal lance le break final du morceau ?',
        bonneReponse: 'Apito double',
        mauvaisesReponses: ['Main levée', 'Appel Alfaia', 'Silence total']
      }
    ],
    quizOverrides: {
      [rythmeDetId]: {
        questionText: 'Quel rythme officiel la troupe joue-t-elle sur Estrela Brilhante ?',
        bonneReponse: 'Virado Traditionnel',
        mauvaisesReponses: ['Luanda Traditionnel', 'Arrasto Traditionnel', 'Martelo Traditionnel']
      }
    }
  };

  // Avec qcmGlobalConfig tout actif
  const qsAll = buildPieceRevisionQuestions(pieceDoc, {}, { qcmGlobalConfig: { askRythme: true, askNacao: true, askLexique: true } });
  const overriddenQ = qsAll.find((q) => q.deterministicId === rythmeDetId || q.id === rythmeDetId);
  assert.ok(overriddenQ, 'La question rythme surchargée doit être présente');
  assert.equal(overriddenQ.questionText, 'Quel rythme officiel la troupe joue-t-elle sur Estrela Brilhante ?');
  assert.equal(overriddenQ.correctAnswer, 'Virado Traditionnel');

  const customQ = qsAll.find((q) => q.id === 'custom_q_1');
  assert.ok(customQ, 'La question personnalisée de pieceDoc.customQuestions doit être injectée');
  assert.equal(customQ.correctAnswer, 'Apito double');

  // Avec askRythme: false et askNacao: false
  const qsFiltered = buildPieceRevisionQuestions(pieceDoc, {}, { qcmGlobalConfig: { askRythme: false, askNacao: false } });
  assert.equal(qsFiltered.some((q) => q.type === 'rythme_carac'), false, 'askRythme=false doit masquer la question rythme');
  assert.equal(qsFiltered.some((q) => q.type === 'nacao_carac'), false, 'askNacao=false doit masquer la question nação');
  assert.equal(qsFiltered.some((q) => q.id === 'custom_q_1'), true, 'Les customQuestions restent actives');
}

// 2. persistAutoEvalQuizResults avec isPreviewMode === true : zéro appel Firestore
{
  const forbiddenDb = new Proxy({}, {
    get() {
      throw new Error('Firestore ne doit JAMAIS être appelé en mode aperçu (isPreviewMode=true)');
    }
  });
  await persistAutoEvalQuizResults({
    db: forbiddenDb,
    profileData: { uid: 'mestre_1', groupId: 'demo' },
    selectedTheme: 'culture',
    selectedDifficulty: 'medium',
    finalScore: 8,
    totalQuestions: 10,
    allResults: [],
    isPreviewMode: true
  });
}

// 3. Vérification du branchement effectif de monParcoursPieceChallenges dans AtelierEntrainement.jsx
{
  const atelierSrc = fs.readFileSync('src/components/pedagogy/AtelierEntrainement.jsx', 'utf8');
  assert.match(atelierSrc, /enabledModules\?\.monParcoursPieceChallenges\s*!==\s*false/, 'AtelierEntrainement doit filtrer leadingPieceCard via monParcoursPieceChallenges');
}

// 4. Purge des anciens termes « Mon Parcours » / « Carnet d'aisance » dans le pôle Pédagogie et ses guides
{
  assert.equal(fr.poles.tabMestrePedagogyQcm, 'Défis');
  assert.equal(pt.poles.tabMestrePedagogyQcm, 'Desafios');
  assert.equal(fr.poles.tabMestrePedagogyManager, undefined, 'La clé orpheline tabMestrePedagogyManager doit être supprimée en FR');
  assert.equal(pt.poles.tabMestrePedagogyManager, undefined, 'La clé orpheline tabMestrePedagogyManager doit être supprimée en PT');

  const checkedKeys = [
    fr.mestre.pedagogy.autoEvalHeading,
    fr.mestre.pedagogy.autoEvalSubtitle,
    fr.mestre.pedagogy.tabsVisibilityHeading,
    fr.mestre.pedagogy.tabsVisibilityDesc,
    fr.mestre.pedagogy.rhythmChallengesTabHint,
    fr.mestre.pedagogy.rhythmsVisibilityHeading,
    fr.mestre.pedagogy.studentVisibilityLabel,
    fr.pedagogy.progress.definissezIciQuelsThemesSeront,
    fr.poles.pedagogyDefisRythmiquesToggleDesc
  ];
  checkedKeys.forEach((val) => {
    assert.equal(/Mon Parcours|Carnet d['’]aisance/i.test(String(val)), false, `Reliquat interdit détecté : ${val}`);
  });

  const doubleGuideSrc = fs.readFileSync('src/config/pole-guides/pedagogyDoubleGuide.js', 'utf8');
  const tabsGuideSrc = fs.readFileSync('src/config/pole-guides/pedagogyTabsGuides.js', 'utf8');
  assert.equal(/Carnet d['’]aisance|Caderno de conforto|Mon Parcours|Meu Percurso/i.test(doubleGuideSrc), false, 'pedagogyDoubleGuide.js ne doit plus mentionner Carnet d\'aisance / Mon Parcours');
  assert.equal(/Carnet d['’]aisance|Mon Parcours|Meu Percurso|QCM & Quiz/i.test(tabsGuideSrc), false, 'pedagogyTabsGuides.js ne doit plus mentionner Carnet d\'aisance / Mon Parcours / QCM & Quiz');
}

// 5. Traducteur d'aperçu FR / PT-BR
{
  const tFr = createScopedTranslator('fr');
  const tPt = createScopedTranslator('pt');
  assert.equal(tFr('poles.tabMestrePedagogyQcm'), 'Défis');
  assert.equal(tPt('poles.tabMestrePedagogyQcm'), 'Desafios');
}

console.log('✅ Tous les tests unitaires LOT 2 (Pilotage Défis & Inspecteur) ont réussi.');
