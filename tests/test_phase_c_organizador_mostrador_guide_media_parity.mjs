/**
 * Test de contrat Phase C — Parité 1:1 des 28 médias HD Mode Clair (`-light`)
 * pour Organizador (`or-01`..`or-16`) & Mostrador (`mo-01`..`mo-12`).
 * Vérifie :
 * 1. Exactement 28 fichiers dans `public/guide/` (7 `.webm` + 21 `.webp`).
 * 2. Chaque fiche `urlLight` existe sur disque (`> 1024` octets) et n'expose pas `urlDark`.
 * 3. Aucun fichier `-dark` présent dans `public/guide/`.
 * 4. Absence totale du dossier temporaire `.tmp-guide-scout/`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORGANIZADOR_ALL_GUIDE_CARDS } from '../src/data/guide/organizador/index.js';
import { MOSTRADOR_ALL_GUIDE_CARDS } from '../src/data/guide/mostrador/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const guideDir = path.join(rootDir, 'public', 'guide');
const scoutDir = path.join(rootDir, '.tmp-guide-scout');
const MIN_BYTES = 1024;

const EXPECTED_VIDEOS = new Set(['or-01', 'or-04', 'or-10', 'or-13', 'mo-01', 'mo-04', 'mo-09']);
const allCards = [...ORGANIZADOR_ALL_GUIDE_CARDS, ...MOSTRADOR_ALL_GUIDE_CARDS];

assert.equal(ORGANIZADOR_ALL_GUIDE_CARDS.length, 16, 'Attendu 16 fiches Organizador');
assert.equal(MOSTRADOR_ALL_GUIDE_CARDS.length, 12, 'Attendu 12 fiches Mostrador');
assert.equal(allCards.length, 28, 'Attendu 28 fiches totales');
assert.equal(fs.existsSync(scoutDir), false, 'Le dossier .tmp-guide-scout/ doit être supprimé');
assert.equal(fs.existsSync(guideDir), true, 'Le dossier public/guide/ doit exister');

const diskFiles = fs.readdirSync(guideDir).filter((f) => fs.statSync(path.join(guideDir, f)).isFile());
const darkFiles = diskFiles.filter((f) => /-dark\./i.test(f));
assert.equal(darkFiles.length, 0, `Fichiers -dark interdits : ${darkFiles.join(', ')}`);
assert.equal(diskFiles.length, 28, `Attendu exactement 28 médias dans public/guide/, trouvé ${diskFiles.length}`);

const expectedFileNames = new Set();
let webmCount = 0;
let webpCount = 0;
let totalBytes = 0;

for (const card of allCards) {
  assert.ok(card.media, `Objet media absent sur ${card.id}`);
  assert.equal(card.media.urlDark, undefined, `urlDark interdit sur ${card.id}`);

  const isVideo = EXPECTED_VIDEOS.has(card.id);
  const expectedKind = isVideo ? 'video' : 'image';
  const expectedExt = isVideo ? 'webm' : 'webp';
  assert.equal(card.media.kind, expectedKind, `kind invalide sur ${card.id}`);

  const expectedUrl = `/guide/${card.id}-light.${expectedExt}`;
  assert.equal(card.media.urlLight, expectedUrl, `urlLight invalide sur ${card.id}`);

  const fileName = `${card.id}-light.${expectedExt}`;
  expectedFileNames.add(fileName);
  const fullPath = path.join(guideDir, fileName);
  assert.equal(fs.existsSync(fullPath), true, `Fichier manquant : ${fileName}`);

  const size = fs.statSync(fullPath).size;
  assert.ok(size > MIN_BYTES, `Taille insuffisante (${size} o <= ${MIN_BYTES} o) : ${fileName}`);
  totalBytes += size;
  if (isVideo) webmCount++;
  else webpCount++;
}

assert.equal(webmCount, 7, `Attendu 7 vidéos .webm, trouvé ${webmCount}`);
assert.equal(webpCount, 21, `Attendu 21 images .webp, trouvé ${webpCount}`);

const extraFiles = diskFiles.filter((f) => !expectedFileNames.has(f));
assert.equal(extraFiles.length, 0, `Fichiers inattendus dans public/guide/ : ${extraFiles.join(', ')}`);

console.log(
  `✅ Phase C : Parité 1:1 validée — 28/28 médias HD Mode Clair (${webmCount} .webm + ${webpCount} .webp · ${(totalBytes / 1024 / 1024).toFixed(2)} Mo · 0 -dark · 0 .tmp-guide-scout)`
);
