/**
 * Suite de tests automatisés — Lot 7.1-A :
 * Interrupteur Global « Section Danse » (Masquage Transversal)
 * & Résolveur Artistique Unique (Éradication définitive des « Danseuses En attente »).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import { UNIVERSE_DEFAULT_INSTRUMENTS, getUniverseDefaultInstruments } from '../src/constants/universeDefaults.js';
import {
  hasAssociationDanceSection,
  associationHasSecondaryMovementDiscipline,
  resolveDynamicPupitresList,
  mapDanceSectionSettingsFromDoc,
  buildDanceSectionSettingsPayload
} from '../src/utils/associationSectionsHelper.js';
import { isDanceSectionDisabled, resolveCostumeTargetOptions } from '../src/utils/wardrobeDisplayUtils.js';
import {
  isValidPercussionInstrument,
  resolveMemberArtisticProfile,
  resolveDefaultRsvpInstrument as resolveCoreDefaultRsvpInstrument,
  resolveEffectiveParticipantInstrument,
  resolveProfileSaveInstrumentFields
} from '../src/utils/memberArtisticProfileUtils.js';
import {
  computeMemberRsvpInstrumentOptions,
  resolveDefaultRsvpInstrument,
  pickConcreteRsvpInstrument
} from '../src/utils/memberRsvpOptionsUtils.js';
import { resolveParticipantInstrument } from '../src/utils/tagUtils.js';
import { resolveMemberPrimaryPupitre, extractMemberBadges } from '../src/components/trombinoscope/trombinoscopeUtils.js';
import { resolveMemberReportPupitre, isMemberPracticingDance } from '../src/utils/pupitreReportUtils.js';
import { buildDirectoryColumnsConfig } from '../src/utils/adminDirectoryExportUtils.js';
import { resolveMemberPollPupitres, buildPollPupitreMatrix } from '../src/utils/pollAllocationUtils.js';
import { collectOnboardingMissingFields } from '../src/utils/onboardingValidationUtils.js';
import { buildOnboardingUserPayload } from '../src/utils/onboardingPayloadUtils.js';
import { getDefaultPublicFormules, buildDefaultAdminFormules } from '../src/utils/recruitmentFormulesDefaults.js';

const ROOT = process.cwd();
let passed = 0;

function test(label, fn) {
  fn();
  passed += 1;
  console.log(`  ✅ ${label}`);
}

function getByPath(dict, keyPath) {
  return keyPath.split('.').reduce((acc, k) => (acc && acc[k] !== undefined ? acc[k] : undefined), dict);
}

function collectLeaves(obj, prefix = '', out = new Map()) {
  for (const [k, v] of Object.entries(obj || {})) {
    const keyPath = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      collectLeaves(v, keyPath, out);
    } else {
      out.set(keyPath, v);
    }
  }
  return out;
}

console.log('🧪 Lot 7.1-A — Interrupteur Global Section Danse & Résolveur Artistique Unique\n');

// ---------------------------------------------------------------------------
// 1. Rétrocompatibilité & Interrupteur Section Danse
// ---------------------------------------------------------------------------
test('1.1 Défauts multi-univers (batucada/capoeira sans Danse ; maracatu/samba/sambareggae avec Danse/Passistas)', () => {
  assert.equal(getUniverseDefaultInstruments('batucada').includes('Danse'), false);
  assert.equal(getUniverseDefaultInstruments('capoeira').includes('Danse'), false);
  assert.equal(UNIVERSE_DEFAULT_INSTRUMENTS.maracatu.includes('Danse'), true);
  assert.equal(UNIVERSE_DEFAULT_INSTRUMENTS.sambareggae.includes('Danse'), true);
  assert.equal(UNIVERSE_DEFAULT_INSTRUMENTS.samba.includes('Passistas'), true);
});

test('1.2 Rétrocompatibilité stricte samambaia (maracatu) vs sambabulles (batucada + vestiaire: true) & surcharges explicites', () => {
  const maracatuAssoc = { universeId: 'maracatu' };
  const batucadaWithVestiaire = { universeId: 'batucada', enabledModules: { vestiaire: true } };
  const capoeiraAssoc = { universe: 'capoeira', enabledModules: { vestiaire: true } };

  assert.equal(hasAssociationDanceSection(maracatuAssoc), true);
  assert.equal(isDanceSectionDisabled(maracatuAssoc), false);
  assert.equal(hasAssociationDanceSection({ universeId: 'samba' }), true);
  assert.equal(hasAssociationDanceSection({ universeId: 'sambareggae' }), true);
  assert.equal(hasAssociationDanceSection({}), true);

  // Découplage vestiaire != danse sur batucada & capoeira
  assert.equal(hasAssociationDanceSection(batucadaWithVestiaire), false);
  assert.equal(associationHasSecondaryMovementDiscipline(batucadaWithVestiaire), false);
  assert.equal(isDanceSectionDisabled(batucadaWithVestiaire), true);
  assert.equal(hasAssociationDanceSection(capoeiraAssoc), false);

  // Surcharge explicite hasDanceSection / sections.danse / poles.danse
  assert.equal(hasAssociationDanceSection({ universeId: 'batucada', hasDanceSection: true }), true);
  assert.equal(hasAssociationDanceSection({ universeId: 'maracatu', hasDanceSection: false }), false);
  assert.equal(hasAssociationDanceSection({ universeId: 'batucada', sections: { danse: true } }), true);
  assert.equal(hasAssociationDanceSection({ universeId: 'maracatu', sections: { danse: false } }), false);
  assert.equal(hasAssociationDanceSection({ universeId: 'batucada', poles: { danse: true } }), true);
  assert.equal(hasAssociationDanceSection({ hasDanceSection: false, sections: { danse: true } }), false);

  // Mapping & persistance synchronisée hasDanceSection <-> sections.danse
  const mappedBatucada = mapDanceSectionSettingsFromDoc(batucadaWithVestiaire);
  assert.equal(mappedBatucada.hasDanceSection, false);
  assert.equal(mappedBatucada.sections.danse, false);
  const payloadForced = buildDanceSectionSettingsPayload({ universeId: 'batucada', hasDanceSection: true });
  assert.equal(payloadForced.hasDanceSection, true);
  assert.equal(payloadForced.sections.danse, true);

  // Alignement Costumerie & Pupitres dynamiques
  const costumeOptsBatucada = resolveCostumeTargetOptions(batucadaWithVestiaire, '');
  assert.equal(costumeOptsBatucada.some((o) => o.value === 'Danse'), false);
  const pupitresBatucada = resolveDynamicPupitresList({ associationData: batucadaWithVestiaire, includeDance: true });
  assert.equal(pupitresBatucada.some((p) => p.toLowerCase() === 'danse'), false);
  const pupitresBatucadaForced = resolveDynamicPupitresList({
    associationData: { ...batucadaWithVestiaire, hasDanceSection: true },
    includeDance: true
  });
  assert.equal(pupitresBatucadaForced.includes('Danse'), true);
});

// ---------------------------------------------------------------------------
// 2. Éradication définitive du bug « Danseuses En attente »
// ---------------------------------------------------------------------------
test('2.1 Danseuse pure legacy reconnue isPureDancer, RSVP rapide/familial/émargement & requalification des répétitions existantes', () => {
  const pureDancerLegacy = {
    id: 'u_danseuse_1',
    prenom: 'Camille',
    nom: 'Danse',
    pratiqueDanse: true,
    instrument: 'En attente',
    instrumentPrincipal: 'En attente',
    voeuxInstruments: []
  };

  assert.equal(isValidPercussionInstrument('En attente'), false);
  assert.equal(isValidPercussionInstrument('Danse'), false);
  assert.equal(isValidPercussionInstrument('Sans instrument'), false);
  assert.equal(isValidPercussionInstrument('Alfaia'), true);

  const artistic = resolveMemberArtisticProfile(pureDancerLegacy, { universeId: 'maracatu' });
  assert.equal(artistic.isPureDancer, true);
  assert.equal(artistic.isAwaitingPercussionOrientation, false);
  assert.equal(artistic.hasValidatedPercussion, false);
  assert.equal(artistic.displayInstrument, 'Danse');

  // RSVP rapide, familial, émargement
  assert.equal(resolveCoreDefaultRsvpInstrument(pureDancerLegacy), 'Danse');
  assert.equal(resolveDefaultRsvpInstrument(pureDancerLegacy), 'Danse');
  assert.equal(pickConcreteRsvpInstrument('En attente', pureDancerLegacy), 'Danse');
  assert.equal(pickConcreteRsvpInstrument('Autre', pureDancerLegacy), 'Danse');
  assert.equal(pickConcreteRsvpInstrument('', pureDancerLegacy), 'Danse');

  // Requalification immédiate des répétitions déjà enregistrées en base
  assert.equal(resolveParticipantInstrument({ instrumentChoisi: 'En attente' }, pureDancerLegacy), 'Danse');
  assert.equal(resolveParticipantInstrument({ instrumentChoisi: 'Autre' }, pureDancerLegacy), 'Danse');
  assert.equal(resolveParticipantInstrument({ instrumentChoisi: '' }, pureDancerLegacy), 'Danse');
  assert.equal(resolveEffectiveParticipantInstrument({}, pureDancerLegacy), 'Danse');

  // Sauvegarde profil (useUserProfile) : jamais 'En attente' sur danseuse pure
  const savedFields = resolveProfileSaveInstrumentFields({
    profileData: pureDancerLegacy,
    formData: { pratiqueDanse: true, pratiquePercussion: false },
    cleanVoeux: [],
    isPrivileged: false
  });
  assert.equal(savedFields.instrument, '');
  assert.equal(savedFields.instrumentPrincipal, '');
  assert.equal(savedFields.pratiquePercussion, false);

  // Trombinoscope, Bilans & câblage Hot Points Mestria
  assert.equal(resolveMemberPrimaryPupitre(pureDancerLegacy, true), 'danse');
  assert.equal(resolveMemberReportPupitre(pureDancerLegacy), 'Danse');
  const hotPointsSrc = fs.readFileSync(path.join(ROOT, 'src/utils/mestreHotPointsUtils.js'), 'utf8');
  assert.ok(hotPointsSrc.includes('resolveMemberArtisticProfile'), 'mestreHotPointsUtils doit déléguer au résolveur artistique');
  assert.ok(hotPointsSrc.includes('isValidPercussionInstrument'), 'mestreHotPointsUtils doit filtrer via isValidPercussionInstrument');
});

test('2.2 Débutant percussion reste En attente ; Polyvalent (Alfaia + Danse) garde Alfaia par défaut et peut choisir Danse', () => {
  const percuBeginner = {
    id: 'u_debutant',
    pratiquePercussion: true,
    pratiqueDanse: false,
    instrumentPrincipal: 'En attente',
    voeuxInstruments: ['Caixa']
  };
  const beginnerProfile = resolveMemberArtisticProfile(percuBeginner);
  assert.equal(beginnerProfile.isPureDancer, false);
  assert.equal(beginnerProfile.isAwaitingPercussionOrientation, true);
  assert.equal(resolveParticipantInstrument({}, percuBeginner), 'En attente');
  assert.equal(resolveDefaultRsvpInstrument(percuBeginner), 'En attente');

  const polyvalent = {
    id: 'u_poly',
    instrumentPrincipal: 'Alfaia',
    pratiquePercussion: true,
    pratiqueDanse: true
  };
  const polyProfile = resolveMemberArtisticProfile(polyvalent);
  assert.equal(polyProfile.isPureDancer, false);
  assert.equal(polyProfile.hasValidatedPercussion, true);
  assert.equal(polyProfile.practicesDance, true);
  assert.equal(resolveDefaultRsvpInstrument(polyvalent), 'Alfaia');
  assert.deepEqual(computeMemberRsvpInstrumentOptions(polyvalent), ['Alfaia', 'Danse']);
  assert.equal(resolveParticipantInstrument({ instrumentChoisi: 'Danse' }, polyvalent), 'Danse');
  assert.equal(resolveParticipantInstrument({}, polyvalent), 'Alfaia');
});

// ---------------------------------------------------------------------------
// 3. Masquage transversal lorsque hasAssociationDanceSection === false
// ---------------------------------------------------------------------------
test('3.1 Masquage transversal (Onboarding, Annuaire CSV, Sondages, Trombi, Bilans, Formules publiques)', () => {
  const noDanceCfg = { universeId: 'batucada', hasDanceSection: false };

  // Onboarding : aucune erreur discipline, rattachement auto percussion=true / danse=false
  const missing = collectOnboardingMissingFields({
    formData: { firstName: 'Léa', lastName: 'Martin', pratiquePercussion: false, pratiqueDanse: false, estAncienMembre: false },
    hasDanceSection: false
  });
  assert.equal(missing.some((m) => m.key === 'discipline'), false);
  const payload = buildOnboardingUserPayload({
    formData: { firstName: 'Léa', lastName: 'Martin', pratiquePercussion: false, pratiqueDanse: true, estAncienMembre: false },
    user: { email: 'lea@example.com' },
    verifiedGroupId: 'sambabulles',
    hasDanceSection: false
  });
  assert.equal(payload.pratiquePercussion, true);
  assert.equal(payload.pratiqueDanse, false);

  // Export annuaire CSV : masque niveauDanse
  const colsNoDance = buildDirectoryColumnsConfig((k, fb) => fb || k, noDanceCfg);
  assert.equal(colsNoDance.artistic.fields.some((f) => f.key === 'niveauDanse'), false);
  const colsWithDance = buildDirectoryColumnsConfig((k, fb) => fb || k, { universeId: 'maracatu' });
  assert.equal(colsWithDance.artistic.fields.some((f) => f.key === 'niveauDanse'), true);

  // Sondages : exclut Danse
  const pollRes = resolveMemberPollPupitres({ pratiqueDanse: true }, ['Surdo 1', 'Danse'], [], noDanceCfg);
  assert.equal(pollRes.primary, '');
  const matrix = buildPollPupitreMatrix({
    pollEvents: [{ id: 'ev1', votes: {} }],
    allUsers: [{ id: 'u1', instrumentPrincipal: 'Surdo 1', pratiqueDanse: true }],
    targetPupitres: ['Surdo 1', 'Danse'],
    assocConfig: noDanceCfg
  });
  assert.equal('Danse' in matrix.pupitreStats, false);

  // Trombinoscope & Bilans : n'affiche jamais Danse
  const memberWithLegacyDance = { instrumentPrincipal: 'Surdo 1', pratiqueDanse: true };
  assert.equal(extractMemberBadges(memberWithLegacyDance, 'alfaias', false).includes('Danse'), false);
  assert.equal(isMemberPracticingDance(memberWithLegacyDance, noDanceCfg), false);

  // Vitrine publique & FormulesManager
  assert.equal(getDefaultPublicFormules(false).some((f) => f.id === 'danse'), false);
  assert.equal(buildDefaultAdminFormules((k) => k, false).some((f) => f.id === 'danse'), false);
  assert.equal(getDefaultPublicFormules(true).some((f) => f.id === 'danse'), true);
});

// ---------------------------------------------------------------------------
// 4. Parité linguistique 1:1 FR <-> PT-BR & Loi Anti-Monolithe / Mode Cliquet
// ---------------------------------------------------------------------------
test('4.1 Parité linguistique stricte 1:1 FR <-> PT-BR sur les clés ajoutées et le dictionnaire global', () => {
  const newKeys = [
    'settings.organization.danceSection.title',
    'settings.organization.danceSection.description',
    'settings.organization.danceSection.activeBadge',
    'settings.organization.danceSection.inactiveBadge'
  ];
  for (const key of newKeys) {
    assert.ok(String(getByPath(fr, key) || '').trim().length > 0, `Clé FR manquante : ${key}`);
    assert.ok(String(getByPath(pt, key) || '').trim().length > 0, `Clé PT-BR manquante : ${key}`);
  }
  const frLeaves = collectLeaves(fr);
  const ptLeaves = collectLeaves(pt);
  assert.equal(frLeaves.size, ptLeaves.size, `Divergence globale FR (${frLeaves.size}) vs PT-BR (${ptLeaves.size})`);
  for (const [k, v] of frLeaves.entries()) {
    assert.ok(ptLeaves.has(k), `Clé absente de pt.js : ${k}`);
    assert.ok(String(v).trim().length > 0, `Valeur FR vide : ${k}`);
    assert.ok(String(ptLeaves.get(k)).trim().length > 0, `Valeur PT-BR vide : ${k}`);
  }
});

test('4.2 Plafonds Anti-Monolithe & Mode Cliquet strict respectés sur 100 % des fichiers créés et modifiés', () => {
  const newHelpersCaps = {
    'src/utils/memberArtisticProfileUtils.js': 140,
    'src/utils/associationSettingsMapper.js': 145,
    'src/utils/recruitmentFormulesDefaults.js': 145,
    'src/components/association-settings/organization/DanceSectionToggleCard.jsx': 145,
    'src/components/onboarding/OnboardingDisciplinePicker.jsx': 145,
    'src/components/admin/SystemUserHeaderBadges.jsx': 145
  };
  for (const [rel, cap] of Object.entries(newHelpersCaps)) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= cap, `Nouveau module ${rel} dépasse ${cap} L utiles (${u})`);
  }

  const ratchets = {
    'src/components/EventDetails.jsx': 1757,
    'src/components/mestre/RepertoirePieceModal.jsx': 1573,
    'src/components/event-details/EventRSVPSection.jsx': 1454,
    'src/components/mestre/MestreOrientationCasting.jsx': 1421,
    'src/components/WidgetAgenda.jsx': 1022,
    'src/services/helloAssoService.js': 968,
    'src/hooks/useEventRSVP.js': 911,
    'src/hooks/useAssociationSettings.js': 860,
    'src/components/admin/SystemUserList.jsx': 713,
    'src/components/admin/MemberProfileEditModal.jsx': 634,
    'src/components/SystemAdminPanel.jsx': 557,
    'src/hooks/useUserProfile.js': 513,
    'src/components/Trombinoscope.jsx': 504,
    'src/components/association-settings/FormulesManager.jsx': 483,
    'src/components/Onboarding.jsx': 443,
    'src/components/trombinoscope/trombinoscopeUtils.js': 385,
    'src/components/mestre/CastingAssignmentModal.jsx': 374,
    'src/components/onboarding/OnboardingPublicBlock.jsx': 365,
    'src/components/public/PublicRecruitmentSection.jsx': 358,
    'src/components/event-details/EventEmargementSection.jsx': 300,
    'src/components/profile/MusicalOrientationForm.jsx': 294,
    'src/components/profile/DependentFormModal.jsx': 257,
    'src/components/agenda/AgendaFilterBar.jsx': 230
  };
  for (const [rel, cap] of Object.entries(ratchets)) {
    const u = countUsefulLines(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert.ok(u <= cap, `Cliquet dépassé sur ${rel} (${u} > ${cap})`);
  }
});

console.log(`\n🏆 Lot 7.1-A : ${passed} / ${passed} groupes d'assertions VALIDÉS (100 % PASS) !`);
