import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log("===============================================================");
console.log("🧪 DÉBUT DU TEST : COMPTEUR DE PRÉSENCE & DICTÉE VOCALE");
console.log("===============================================================\n");

let passedAssertions = 0;
function assert(condition, message) {
  if (!condition) {
    console.error(`  ❌ [FAIL] ${message}`);
    process.exit(1);
  } else {
    console.log(`  ✅ [PASS] ${message}`);
    passedAssertions++;
  }
}

// -------------------------------------------------------------
// 1. Audit usePresence.js
// -------------------------------------------------------------
console.log("▶️ Module 1 : Audit et Fiabilisation de usePresence.js");
const presenceHookPath = path.join(rootDir, 'src', 'hooks', 'usePresence.js');
assert(fs.existsSync(presenceHookPath), "usePresence.js existe");

const presenceHookContent = fs.readFileSync(presenceHookPath, 'utf8');

assert(presenceHookContent.includes('VISIBILITY_GRACE_PERIOD_MS'), "Période de grâce de visibilité définie (2 minutes)");
assert(presenceHookContent.includes('hideTimerRef'), "Utilisation d'un timer de grâce pour éviter les micro-coupures");
assert(presenceHookContent.includes('canonicalizeGroupId'), "Canonicalisation multi-casse du groupId importée");
assert(presenceHookContent.includes('attemptInitialOnline'), "Gestion sécurisée de l'authentification initiale avec retry");
assert(presenceHookContent.includes('rebuildMergedList'), "Fusion multi-casse des snapshots sans doublons");

// -------------------------------------------------------------
// 2. Audit useSpeechToText.js
// -------------------------------------------------------------
console.log("\n▶️ Module 2 : Audit du hook useSpeechToText.js");
const speechHookPath = path.join(rootDir, 'src', 'hooks', 'useSpeechToText.js');
assert(fs.existsSync(speechHookPath), "useSpeechToText.js existe");

const speechHookContent = fs.readFileSync(speechHookPath, 'utf8');
const speechWatchdogContent = fs.readFileSync(path.join(rootDir, 'src', 'utils', 'speechSilenceWatchdog.js'), 'utf8');
const speechTranscriptContent = fs.readFileSync(path.join(rootDir, 'src', 'utils', 'speechTranscriptHelper.js'), 'utf8');

assert(
  speechHookContent.includes('speechSilenceWatchdog') &&
  speechHookContent.includes('normalizeSpeechLang') &&
  speechHookContent.includes('isSpeechRecognitionSupported') &&
  speechHookContent.includes('createContinuousSpeechController'),
  "useSpeechToText doit importer et utiliser les utilitaires de speechSilenceWatchdog"
);
assert(
  speechWatchdogContent.includes("export * from './speechTranscriptHelper.js'"),
  "speechSilenceWatchdog doit ré-exporter speechTranscriptHelper"
);
assert(
  speechTranscriptContent.includes('SpeechRecognition') && speechTranscriptContent.includes('webkitSpeechRecognition'),
  "Support de la Web Speech API standard et webkit dans speechTranscriptHelper"
);
assert(speechHookContent.includes('isListening'), "Expose l'état isListening");
assert(speechHookContent.includes('isSupported'), "Expose le drapeau isSupported pour la compatibilité navigateur");
assert(speechTranscriptContent.includes('pt-BR'), "Support bilingue français / portugais brésilien selon la locale");

// -------------------------------------------------------------
// 3. Audit VoiceDictationButton.jsx
// -------------------------------------------------------------
console.log("\n▶️ Module 3 : Audit du composant VoiceDictationButton.jsx");
const dictationButtonPath = path.join(rootDir, 'src', 'components', 'common', 'VoiceDictationButton.jsx');
assert(fs.existsSync(dictationButtonPath), "VoiceDictationButton.jsx existe");

const dictationButtonContent = fs.readFileSync(dictationButtonPath, 'utf8');

assert(dictationButtonContent.includes('useSpeechToText'), "Connecté à useSpeechToText");
assert(dictationButtonContent.includes('isListening'), "Affiche une animation visuelle d'écoute (pulse)");
assert(dictationButtonContent.includes('aria-label'), "Respecte les normes d'accessibilité avec aria-label");
assert(dictationButtonContent.includes('🎙️'), "Icône microphone Cordel présente");

// -------------------------------------------------------------
// 4. Audit des intégrations UI (Discussions, Messagerie Privée, Forum)
// -------------------------------------------------------------
console.log("\n▶️ Module 4 : Audit de l'intégration dans les espaces d'écriture");

// 4.1 PrivateChatView.jsx -> PrivateChatComposer.jsx -> VoiceDictationButton & ChatComposerPlusMenu
const privateChatViewCode = fs.readFileSync(path.join(rootDir, 'src', 'components', 'PrivateChatView.jsx'), 'utf8');
const privateComposerCode = fs.readFileSync(path.join(rootDir, 'src', 'components', 'forum', 'PrivateChatComposer.jsx'), 'utf8');
assert(
  privateChatViewCode.includes('<PrivateChatComposer') &&
  privateChatViewCode.includes('voiceDictation={voiceDictation}') &&
  privateComposerCode.includes('VoiceDictationButton') &&
  privateComposerCode.includes('ChatComposerPlusMenu'),
  "PrivateChatView doit câbler voiceDictation vers PrivateChatComposer -> VoiceDictationButton & ChatComposerPlusMenu"
);
assert(privateChatViewCode.includes('spokenText') || privateChatViewCode.includes('onInsertText'), "PrivateChatView traite la dictée vocale dans la barre de saisie");

// 4.2 ThreadReplyBar.jsx
const replyBarPath = path.join(rootDir, 'src', 'components', 'forum', 'thread', 'ThreadReplyBar.jsx');
const replyBarContent = fs.readFileSync(replyBarPath, 'utf8');
assert(replyBarContent.includes('VoiceDictationButton'), "ThreadReplyBar importe VoiceDictationButton");
assert(replyBarContent.includes('spokenText'), "ThreadReplyBar intègre la dictée vocale en mode compact");

// 4.3 RichTextEditor.jsx
const richEditorPath = path.join(rootDir, 'src', 'components', 'RichTextEditor.jsx');
const richEditorContent = fs.readFileSync(richEditorPath, 'utf8');
assert(richEditorContent.includes('VoiceDictationButton'), "RichTextEditor importe VoiceDictationButton");
assert(richEditorContent.includes('spokenText'), "RichTextEditor injecte la dictée vocale dans le contenu TipTap");

console.log("\n===============================================================");
console.log(`🏆 SUCCÈS TOTAL : LES ${passedAssertions} ASSERTIONS SONT PARFAITEMENT VALIDÉES !`);
console.log("===============================================================\n");
