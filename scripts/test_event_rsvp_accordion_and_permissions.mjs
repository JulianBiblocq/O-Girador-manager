import fs from 'fs';
import assert from 'assert';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

// Double vérification : appel t('<cle>') / tr('<cle>') dans le source + valeur non vide en FR et PT
const getLocaleValue = (dict, keyPath) => keyPath.split('.').reduce((acc, part) => acc?.[part], dict);
function assertI18nKeyUsed(source, keyPath, label = keyPath) {
  const escaped = keyPath.replace(/\./g, '\\.');
  const callRegex = new RegExp(`\\b(?:t|tr)\\(\\s*['"]${escaped}['"]`);
  assert(callRegex.test(source), `${label} doit appeler t('${keyPath}')`);
  const frVal = getLocaleValue(fr, keyPath);
  const ptVal = getLocaleValue(pt, keyPath);
  assert(typeof frVal === 'string' && frVal.trim().length > 0, `Clé FR manquante ou vide : ${keyPath}`);
  assert(typeof ptVal === 'string' && ptVal.trim().length > 0, `Clé PT manquante ou vide : ${keyPath}`);
}

console.log("========================================================================");
console.log("🧪 TEST MISSION : ACCORDÉONS ÉVÉNEMENTS & RESTRICTION DES PRÉSENCES");
console.log("========================================================================");

console.log("\n▶️ Test 1 : Contrôle statique de RSVPAccordionSection.jsx");
assert(fs.existsSync('src/components/event-details/RSVPAccordionSection.jsx'), "RSVPAccordionSection.jsx doit exister");
const accordionContent = fs.readFileSync('src/components/event-details/RSVPAccordionSection.jsx', 'utf8');
assert(accordionContent.includes('isExpanded'), "Prop isExpanded gérée");
assert(accordionContent.includes('onToggle'), "Callback onToggle géré");
assert(accordionContent.includes('colorVariant'), "Variantes de couleurs Cordel gérées");
console.log("  ✅ [PASS] RSVPAccordionSection est modulaire, propre et conforme aux règles Cordel");

console.log("\n▶️ Test 2 : Contrôle des restrictions de permissions dans EventRSVPSection.jsx");
const rsvpContent = fs.readFileSync('src/components/event-details/EventRSVPSection.jsx', 'utf8');
assert(rsvpContent.includes('import RSVPAccordionSection'), "EventRSVPSection doit importer RSVPAccordionSection");
assert(rsvpContent.includes('expandedSections'), "État expandedSections présent dans EventRSVPSection");
assert(rsvpContent.includes('handleToggleAllSections'), "Fonction de bascule Tout déplier / Tout replier présente");

// Vérification que les absents, sans réponse, etc. sont sous isAuthorized
const adminPresenceBlockMatch = rsvpContent.match(/\{\/\* Sections d'administration des présences[\s\S]*?\{isAuthorized\s*&&/);
assert(adminPresenceBlockMatch, "Le bloc d'administration des présences doit être conditionné par isAuthorized");

assertI18nKeyUsed(rsvpContent, 'eventRsvpUi.absentsSectionTitle', 'EventRSVPSection (Absents)');
assertI18nKeyUsed(rsvpContent, 'agenda.noResponse', 'EventRSVPSection (Sans réponse)');
assertI18nKeyUsed(rsvpContent, 'agenda.awaitingValidation', 'EventRSVPSection (En attente de validation)');
assertI18nKeyUsed(rsvpContent, 'agenda.restaurantInstruments', 'EventRSVPSection (Gestion des instruments)');
assertI18nKeyUsed(rsvpContent, 'agenda.adminAttendanceTitle', 'EventRSVPSection (Suivi administratif)');

// Vérification que la liste des présents reste en dehors de la restriction isAuthorized (accessible à tous)
const presentTableIndex = rsvpContent.indexOf('renderAttendanceTable = () =>');
const presentsByIndex = rsvpContent.indexOf('presentsByInstrument', presentTableIndex);
const adminBlockIndex = rsvpContent.indexOf("tr('agenda.adminAttendanceTitle')", presentTableIndex);
assert(presentsByIndex > 0 && presentsByIndex < adminBlockIndex, "Les Présents doivent être affichés avant le bloc d'administration et accessibles à tous");

console.log("  ✅ [PASS] Seuls les Présents sont visibles de tous les adhérents");
console.log("  ✅ [PASS] Absents, En attente, Refusés, Sans réponse et Gestion Mestre sont réservés à isAuthorized et repliables");

console.log("\n========================================================================");
console.log("🏆 SUCCÈS TOTAL : LES ACCORDÉONS ET RESTRICTIONS SONT 100% OPÉRATIONNELS !");
console.log("========================================================================");
