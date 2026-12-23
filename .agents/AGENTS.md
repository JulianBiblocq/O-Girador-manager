# Directives d'Agent — Organizador & Mostrador (`o-girador-organizador`)

## 0. RÈGLE STRICTE DE NOMMAGE DES APPLICATIONS O GIRADOR
Utiliser exclusivement l'orthographe brésilienne pure (zéro apostrophe, zéro accent parasite, zéro majuscule interne avant `-or`, zéro francisation `ch`, cédille obligatoire sur **Dançador**) :
- **O Girador** | **Orquestrador** | **Organizador** | **Sequenciador** | **Cantador** | **Dançador** | **Mostrador** | **Afinador** *(actif en production — `SHOW_AFINADOR = true`, port `5178`, `hosting:afinador`, `https://afinador.o-girador.com`)*

## 1. Loi des Lignes Utiles (`220` / `280`), Mode Cliquet & Pacte d'Excellence
- **Loi des lignes utiles dans `src/`** (décompte lexical excluant commentaires `//`, `/* ... */`, JSDoc et lignes vides ; hors purs dictionnaires `src/locales/**` et `src/i18n/**` ; vigilance à **160** lignes utiles) :
  * Standard `src/**` : **`<= 220` lignes utiles** ; moteurs algorithmiques (`src/audio/**`, `src/music/**`, `src/dsp/**`) : **`<= 280` lignes utiles**.
- **Mode Cliquet Strict (Ratchet)** sur les fichiers legacy dépassant leur plafond : toute modification doit respecter `newUsefulLines <= oldUsefulLines`.
  1. **Étape A (Extraction chirurgicale)** : extraire d'abord la sous-brique concernée à périmètre 100 % identique dans un sous-composant, custom hook ou utilitaire dédié `< 220` lignes utiles (commenté en français).
  2. **Étape B (Modification ciblée)** : appliquer l'évolution dans ce module isolé.
- **Pacte d'Excellence (`04-excellence-and-deep-design.md`)** : analyse approfondie & options avant tout code sur choix structurants, zéro compression syntaxique, et **zéro `firebase deploy` / `git commit` / `git push` spontané** sans ordre explicite.

## 2. Architecture Multi-Thèmes & Lexique Métier
- **Zéro style inline thématique** : reposer exclusivement sur les variables CSS sémantiques.
- **Commentaires 100 % en français**.
- **Lexique culturel** : Interdiction formelle du mot `Bateria` en contexte Maracatu ou générique (utiliser `Batuque` / `Baque` ou `terminology.instrumentGroup`). Interdiction du mot `IA` dans l'interface utilisateur (hors clauses légales TDM obligatoires).

## 3. Code Couleur Sémantique Cordel
- **Vert Validation (`#2d6a4f` / `--color-cordel-vert`)** : validations, confirmations, statut « Présent ».
- **Rouge Terre Cuite (`#8b2a1a` / `--color-cordel-rouge` / `--cordel-wood`)** : suppressions, refus, statut « Absent », actions destructives.
- **Ocre Ambré (`#c05621` / `--color-cordel-ocre`)** : attente, statut « À confirmer », avertissements neutres.

## 4. Gouvernance Pédagogique & Passerelle Sequenciador (Speed Trainer & Aisance)
- **Collection racine partagée `/trainings` (Lecture seule dans Organizador)** :
  * Les entraînements sont créés et configurés exclusivement depuis **Sequenciador**.
  * Dans **Organizador**, ils sont résolus via `resolvePieceTrainings(piece.sequenceurId, trainingsList)` où `t.presetId === piece.sequenceurId`, filtrés avec `where('groupId', '==', groupId.trim().toLowerCase())`.
- **Sous-collection d'Aisance `/users/${userId}/aisance`** :
  * Paliers Speed Trainer sous `${trainingId}` (`stagesCompleted: number[]`), Défi Réflexe sous `reflexes`, Conducteur à trous sous `conducteurs` (exclure systématiquement `reflexes` et `conducteurs` dans `subscribeUserAisance`).
- **Passerelle SSO (`launchTrainingStage`) & Composant `TrainingCompactCard.jsx`** :
  * Toujours transiter par `launchTrainingStage(presetId, trainingId, stageIndex, { baseUrl })` et retourner `null` si aucun entraînement n'est associé (Règle « Zéro Bloc Vide »).
- **Arbitrages Mestre** : respecter la priorité de `piece.signalOverrides` dans `reflexGameUtils.js` et `conductorGameUtils.js`.

---
### 🛡️ Gouvernance Centralisée des Règles Firebase & Sécurité (Strict)
- **Autorité unique :** Les règles `firestore.rules` et `storage.rules` sont exclusivement pilotées et déployées par **Orquestrador** (`o-girador-orquestrador`).
- **Interdiction formelle dans ce dépôt :** ne jamais créer, copier, modifier ou déployer de règles Firebase, et ne jamais lancer `firebase deploy --only functions` non qualifié.

---
## RÈGLE STRICTE DES PORTS LOCAUX (ÉCOSYSTÈME O GIRADOR)
- **Orquestrador** : `5170` | **Sequenciador** : `5174` | **Organizador** / **Mostrador** : `5175` | **Dançador** : `5176` | **Cantador** : `5177` | **Afinador** *(actif en production)* : `5178`
- Interdiction de modifier le port local sans instruction explicite (`strictPort: true` obligatoire).

---
## 🔗 Intégrité des Liaisons de Bout en Bout (Zéro Rustine) & Audit de Clôture Multi-Lots
- **1. Zéro câblage de façade ni rustine silencieuse** : Interdiction de livrer un contrôle UI inerte (`cursor-not-allowed` non piloté par un `featureFlag` documenté), une constante codée en dur masquant un contrat dynamique (`440` au lieu de `referencePitchHz`, `groupId` figé), un `catch` silencieux masquant une erreur de contrat, ou un champ écrit dans Firestore/Storage mais ignoré par l'UI ou le moteur audio récepteur.
- **2. Preuve des 4 maillons à chaque lot (Émetteur → Stockage → Récepteur → Rendu UI/DSP)** : Toute liaison inter-modules ou inter-applications doit être vérifiée dans le code réel sur ses 4 maillons (schéma/casse à l'écriture, conformité aux règles SSOT d'`o-girador-orquestrador`, décodage/indexation exacte à la lecture, et rendu effectif dans le composant visuel ou le DSP audio) et couverte par un test automatisé de contrat.
- **3. Audit de clôture en lecture seule après tout chantier multi-lots** : À l'issue d'un chantier découpé en plusieurs lots (3 lots ou plus), un audit indépendant en lecture seule doit obligatoirement ré-inspecter tous les ponts modifiés et les fonctionnalités adjacentes non touchées directement (pour traquer régressions collatérales, champs orphelins ou asymétries résiduelles) avant le scellement final.

---
## 🎯 Routage Antigravity recommandé (Modèles Gemini 4)
Grille de choix du modèle et du niveau d'effort (intégrant **Gemini 4 Helium** niveaux `1` à `4`) :
- **Gemini 4 Hydrogen (`Medium` / `High`) & Gemini 4 Helium (`1` ou `2`) — Économique & rapide :** inspections rapides en lecture seule, vérifications ponctuelles, documentation, traductions `FR | PT-BR` et retouches UI/CSS très balisées.
- **Gemini 4 Helium (`3` ou `4`) — Intermédiaire gradué :** audits multi-fichiers approfondis en lecture seule (`Helium 4`), plans d'implémentation chiffrés (`countUsefulLines`) et modifications modulaires bien circonscrites.
- **Orchestrator (Neon) — Standard quotidien multi-fichiers :** implémentations validées touchant plusieurs composants/helpers avec exécution des tests et du build.
- **Gemini 4 Neon (`High` / `Extra`) — Ingénierie approfondie :** refactorisations délicates, découpage de monolithes en Mode Cliquet et logique métier dense.
- **Gemini 4 Carbon (`Medium` / `High`) — Dernier recours :** équations DSP/acoustiques, bugs temps-réel `AudioWorklet` tenaces ou arbitrages critiques sur `firestore.rules` / `storage.rules`.
- **Multi-agent `/swarm` :** désactivé par défaut pour préserver le quota.
