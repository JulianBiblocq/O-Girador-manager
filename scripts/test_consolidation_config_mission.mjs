import fs from 'fs';
import assert from 'assert';
import { POLES_CONFIG } from '../src/config/appPolesConfig.js';

console.log('🧪 Test de consolidation architecturale...');

// 1. Vérification de POLES_CONFIG (appPolesConfig.js importé par App.jsx)
const appContent = fs.readFileSync('src/App.jsx', 'utf8');
assert(appContent.includes('POLES_CONFIG') && appContent.includes('appPolesConfig'), "App.jsx doit importer POLES_CONFIG depuis appPolesConfig");

// Config tabs
const configPole = POLES_CONFIG.find((p) => p.id === 'config');
const configTabIds = (configPole?.tabs || []).map((t) => t.id);
assert(configTabIds.includes('config-agenda'), "config-agenda doit être dans POLES_CONFIG");
assert(configTabIds.includes('config-profile'), "config-profile doit être dans POLES_CONFIG");
assert(appContent.includes("currentTab === 'config-agenda'"), "Aiguillage config-agenda doit être présent dans App.jsx");
assert(appContent.includes("checkTabAccess('config-agenda', 'config')"), "checkTabAccess doit inclure config-agenda");

// Secrétariat strict (4 tabs, ca-reports ayant rejoint gouvernance)
const secPole = POLES_CONFIG.find((p) => p.id === 'secretariat');
assert(secPole, "Section secretariat trouvée");
const secTabs = (secPole.tabs || []).map((t) => t.id);
assert.deepStrictEqual(secTabs, ['export-annu', 'studio-events', 'varal-secretariat', 'secretariat-documents'], "Secrétariat doit avoir exactement ses 4 onglets opérationnels");

// Logistique strict (4 tabs)
const logPole = POLES_CONFIG.find((p) => p.id === 'logistique');
assert(logPole, "Section logistique trouvée");
const logTabs = (logPole.tabs || []).map((t) => t.id);
console.log('Onglets Logistique :', logTabs);
assert.deepStrictEqual(logTabs, ['inventory', 'orders', 'logistics-carpool', 'logistics-kits'], "Logistique doit avoir exactement ses 4 onglets opérationnels (aucun logistics-pupitres)");

// 2. Vérification de TabAgenda.jsx et TabConfigComms.jsx
const tabAgendaContent = fs.readFileSync('src/components/association-settings/TabAgenda.jsx', 'utf8');
assert(tabAgendaContent.includes("import TabLieux from './TabLieux';"), "TabAgenda doit importer TabLieux");
assert(tabAgendaContent.includes("<TabLieux"), "TabAgenda doit intégrer TabLieux");
assert(tabAgendaContent.includes("EventTypeConfigCard"), "TabAgenda doit conserver EventTypeConfigCard");

const tabConfigCommsContent = fs.readFileSync('src/components/association-settings/TabConfigComms.jsx', 'utf8');
assert(tabConfigCommsContent.includes("import TabAutomations from './TabAutomations';"), "TabConfigComms doit importer TabAutomations");
assert(tabConfigCommsContent.includes("<TabAutomations"), "TabConfigComms doit intégrer TabAutomations");

// 3. Vérification de TabLieux.jsx (adresse du local)
const tabLieuxContent = fs.readFileSync('src/components/association-settings/TabLieux.jsx', 'utf8');
assert(
  tabLieuxContent.includes("Local Associatif & Référence Kilométrique") || tabLieuxContent.includes("settings.agenda.tabLieux"),
  "TabLieux doit intégrer l'encart Local & frais km (ou ses clés i18n)"
);
assert(tabLieuxContent.includes("adresseLocal"), "TabLieux doit gérer le champ adresseLocal");

// 4. Vérification de TabOrganization.jsx et PupitresNomenclatureAccordion.jsx
const tabOrgContent = fs.readFileSync('src/components/association-settings/TabOrganization.jsx', 'utf8');
assert(!tabOrgContent.includes("LieuxAccordion"), "TabOrganization ne doit plus contenir LieuxAccordion");
assert(!tabOrgContent.includes("AgendaCategoriesAccordion"), "TabOrganization ne doit plus contenir AgendaCategoriesAccordion");
assert(tabOrgContent.includes("PupitresNomenclatureAccordion"), "TabOrganization doit intégrer PupitresNomenclatureAccordion");

const pupitresAccordionContent = fs.readFileSync('src/components/association-settings/organization/PupitresNomenclatureAccordion.jsx', 'utf8');
const percussionSectionContent = fs.readFileSync('src/components/association-settings/organization/PercussionNomenclatureSection.jsx', 'utf8');
const nomenclaturePresetsContent = fs.readFileSync('src/constants/universeNomenclaturePresets.js', 'utf8');
assert(pupitresAccordionContent.includes("<InstrumentsCatalogBlock"), "PupitresNomenclatureAccordion doit intégrer InstrumentsCatalogBlock");
assert(
  pupitresAccordionContent.includes("<PercussionNomenclatureSection") &&
  percussionSectionContent.includes("getUniverseRolesList") &&
  nomenclaturePresetsContent.includes("MARACATU_ROLES_LIST"),
  "PupitresNomenclatureAccordion -> PercussionNomenclatureSection doit résoudre MARACATU_ROLES_LIST via getUniverseRolesList"
);

console.log('✅ Tous les tests de validation architecturale ont réussi avec succès !');
