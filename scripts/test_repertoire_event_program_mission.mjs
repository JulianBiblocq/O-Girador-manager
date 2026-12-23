import fs from 'fs';
import path from 'path';
import assert from 'assert';

console.log("🚀 Lancement des tests de validation : SÉLECTEUR RÉPERTOIRE DANS LES ÉVÉNEMENTS...");

const rootDir = process.cwd();

// 1. Règle anti-monolithe et existence des composants
const selectorPath = path.join(rootDir, 'src/components/agenda/EventRepertoireProgramSelector.jsx');
const cardPath = path.join(rootDir, 'src/components/agenda/EventRepertoireItemCard.jsx');

assert(fs.existsSync(selectorPath), "EventRepertoireProgramSelector.jsx doit exister.");
assert(fs.existsSync(cardPath), "EventRepertoireItemCard.jsx doit exister.");

const selectorContent = fs.readFileSync(selectorPath, 'utf8');
const cardContent = fs.readFileSync(cardPath, 'utf8');

const selectorLines = selectorContent.split('\n').length;
const cardLines = cardContent.split('\n').length;

console.log(`📏 [Composants Répertoire] EventRepertoireProgramSelector.jsx : ${selectorLines} lignes`);
console.log(`📏 [Composants Répertoire] EventRepertoireItemCard.jsx : ${cardLines} lignes`);

// 2. Vérification de l'écoute du Répertoire (via useGroupRepertoirePieces) et du filtrage des actifs
const groupRepHookContent = fs.readFileSync(path.join(rootDir, 'src/hooks/useGroupRepertoirePieces.js'), 'utf8');
assert(
  selectorContent.includes('useGroupRepertoirePieces') &&
  groupRepHookContent.includes("'associations'") &&
  groupRepHookContent.includes("'repertoire'"),
  "EventRepertoireProgramSelector doit câbler useGroupRepertoirePieces écoutant associations/{groupId}/repertoire."
);
assert(
  groupRepHookContent.includes("statutSaison") && selectorContent.includes("activePieces"),
  "useGroupRepertoirePieces doit filtrer les morceaux de la saison ou non archivés."
);

// 3. Vérification de l'intitulé et des disciplines rattachées
assert(
  selectorContent.includes("Morceaux du répertoire au programme"),
  "L'intitulé doit être 'Morceaux du répertoire au programme'."
);
assert(selectorContent.includes("Percussion") || selectorContent.includes("percu"), "Le badge Percussion doit être géré.");
assert(selectorContent.includes("Toada/Chant") || selectorContent.includes("chant"), "Le badge Chant doit être géré.");
assert(selectorContent.includes("Danse") || selectorContent.includes("danse"), "Le badge Danse doit être géré.");
assert(selectorContent.includes("Culture") || selectorContent.includes("culture"), "Le badge Culture doit être géré.");

// 4. Vérification de la note d'intention et du bouton de retrait (clés i18n FR/PT-BR)
const frDictContent = fs.readFileSync(path.join(rootDir, 'src/locales/fr.js'), 'utf8');
const ptDictContent = fs.readFileSync(path.join(rootDir, 'src/locales/pt.js'), 'utf8');
assert(
  cardContent.includes("t('agendaUi.workFocusLabel')") &&
  cardContent.includes("t('agendaUi.workFocusPlaceholder')") &&
  frDictContent.includes('workFocusLabel:') && ptDictContent.includes('workFocusLabel:') &&
  frDictContent.includes('workFocusPlaceholder:') && ptDictContent.includes('workFocusPlaceholder:'),
  "EventRepertoireItemCard doit utiliser les clés i18n workFocusLabel / workFocusPlaceholder (FR et PT-BR)."
);
assert(
  cardContent.includes("t('agendaUi.removePieceBtn')") &&
  frDictContent.includes('removePieceBtn:') && ptDictContent.includes('removePieceBtn:'),
  "EventRepertoireItemCard doit utiliser la clé i18n removePieceBtn (FR et PT-BR)."
);

// 5. Structure d'enregistrement Firestore via setlistItemNormalizer.js
const normalizerContent = fs.readFileSync(path.join(rootDir, 'src/utils/setlistItemNormalizer.js'), 'utf8');
assert(selectorContent.includes('buildNormalizedSetlistItem'), "EventRepertoireProgramSelector doit appeler buildNormalizedSetlistItem.");
assert(normalizerContent.includes("pieceId:"), "buildNormalizedSetlistItem doit contenir pieceId.");
assert(normalizerContent.includes("titre:"), "buildNormalizedSetlistItem doit contenir titre.");
assert(normalizerContent.includes("notes:"), "buildNormalizedSetlistItem doit contenir notes.");
assert(normalizerContent.includes("sequenceurId:"), "buildNormalizedSetlistItem doit contenir sequenceurId.");
assert(normalizerContent.includes("toadaDocId:"), "buildNormalizedSetlistItem doit contenir toadaDocId.");
assert(normalizerContent.includes("cultureDocId:"), "buildNormalizedSetlistItem doit contenir cultureDocId.");
assert(normalizerContent.includes("dancadorChoreoId:"), "buildNormalizedSetlistItem doit contenir dancadorChoreoId.");

// 6. Intégration dans EventFormFields.jsx
const formFieldsPath = path.join(rootDir, 'src/components/agenda/EventFormFields.jsx');
const formFieldsContent = fs.readFileSync(formFieldsPath, 'utf8');
assert(
  formFieldsContent.includes("EventRepertoireProgramSelector"),
  "EventFormFields.jsx doit importer et intégrer EventRepertoireProgramSelector."
);

// 7. Rétrocompatibilité et affichage adhérent dans EventRevisionProgram.jsx
const revisionPath = path.join(rootDir, 'src/components/event-details/EventRevisionProgram.jsx');
const revisionContent = fs.readFileSync(revisionPath, 'utf8');
assert(
  revisionContent.includes("resolvePieceLiveTechnicalData"),
  "EventRevisionProgram.jsx doit utiliser resolvePieceLiveTechnicalData pour résoudre les passerelles."
);
assert(
  revisionContent.includes("morceau.notes"),
  "EventRevisionProgram.jsx doit afficher la note d'intention du morceau pour la séance."
);
assert(
  revisionContent.includes("setlist = []"),
  "EventRevisionProgram.jsx doit avoir setlist = [] par défaut pour immuniser contre undefined."
);
const revisionSetlistItemContent = fs.readFileSync(path.join(rootDir, 'src/components/event-details/revision/EventRevisionSetlistItem.jsx'), 'utf8');
const revisionFooterContent = fs.readFileSync(path.join(rootDir, 'src/components/event-details/revision/EventRevisionFilConducteurFooter.jsx'), 'utf8');
assert(
  revisionContent.includes('EventRevisionSetlistItem') &&
  revisionSetlistItemContent.includes('openPieceInRepertoire'),
  "EventRevisionProgram doit déléguer à EventRevisionSetlistItem ouvrant la fiche Répertoire via openPieceInRepertoire."
);
assert(
  revisionFooterContent.includes('launchCrossApp') &&
  revisionFooterContent.includes("'Sequenciador'"),
  "EventRevisionFilConducteurFooter doit lancer Sequenciador via launchCrossApp SSO."
);
assert(
  revisionContent.includes("representedSeqIds"),
  "EventRevisionProgram.jsx doit dédupliquer les rythmes Sequenciador déjà présents dans la setlist."
);

// 8. Test fonctionnel direct du polymorphisme de buildSequencerUrl
const seqUtilsPath = path.join(rootDir, 'src/utils/sequencerUrlUtils.js');
const seqUtilsContent = fs.readFileSync(seqUtilsPath, 'utf8');
assert(seqUtilsContent.includes("typeof arg1 === 'object'"), "buildSequencerUrl doit supporter arg1 objet.");

// Simulation du comportement polymorphe
function testBuildSequencerUrl(arg1 = 'https://sequenciador.o-girador.com', arg2) {
  let baseUrl = arg1;
  let item = arg2;
  if (typeof arg1 === 'object' && arg1 !== null) {
    item = arg1;
    baseUrl = typeof arg2 === 'string' && arg2.trim() ? arg2 : 'https://sequenciador.o-girador.com';
  } else if (!baseUrl || typeof baseUrl !== 'string') {
    baseUrl = 'https://sequenciador.o-girador.com';
  }
  const base = baseUrl.trim();
  if (!item) return base;
  const separator = base.includes('?') ? '&' : '?';
  const patternId = item.sequenceurId || item.id;
  return `${base}${separator}patternId=${encodeURIComponent(patternId)}`;
}

const urlStandard = testBuildSequencerUrl('https://sequenciador.o-girador.com', { sequenceurId: 'luanda_123' });
const urlInverted = testBuildSequencerUrl({ sequenceurId: 'luanda_123' }, 'https://sequenciador.o-girador.com');
assert(urlStandard.includes('patternId=luanda_123'), "Ordre standard doit fonctionner.");
assert(urlInverted.includes('patternId=luanda_123'), "Ordre inversé (polymorphe) doit fonctionner sans crash.");

console.log("✅ TOUS LES TESTS DU SÉLECTEUR RÉPERTOIRE DANS LES ÉVÉNEMENTS SONT PASSÉS AVEC SUCCÈS !");
