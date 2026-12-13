/**
 * Suite de tests unitaires — Lot 5.3-B : Validation d'Inscription, Cases de Sous-rôles
 * Unifiées (Admin & Casting), Renfort RSVP & Masquage Adhérent (Option 3).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  resolvePupitreSpecialtiesMap,
  readMemberPupitreRoles,
  getInitialRolesOnMemberValidation
} from '../src/utils/pupitreSpecialtiesUtils.js';
import {
  buildMemberInstrumentValidationPatch,
  computeMemberRsvpInstrumentOptions,
  resolveDefaultRsvpInstrument
} from '../src/utils/memberInstrumentAssignmentUtils.js';
import {
  buildInitialMemberFormData,
  buildMemberProfileSavePayload
} from '../src/utils/memberProfileModalUtils.js';
import { extractMemberBadges } from '../src/components/trombinoscope/trombinoscopeUtils.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

let passed = 0;

function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('🧪 Lot 5.3-B — Tests validation, sous-rôles unifiés, renfort RSVP & confidentialité\n');

const assocSettings = {
  universeId: 'maracatu',
  instrumentsDisponibles: ['Alfaia', 'Caixa', 'Tarol', 'Gonguê', 'Agbê', 'Mineiro', 'Timbal', 'Chant', 'Danse'],
  linkedInstruments: [{ name: 'Sementes', instruments: ['Agbê', 'Mineiro'] }]
};
const specialtiesMap = resolvePupitreSpecialtiesMap(assocSettings);

// 1. Validation Alfaia : defaultOnValidate écrit réellement ['marcante'] + sortie du sas & purge des vœux
test("Validation d'un nouvel inscrit sur Alfaia écrit ['marcante'], sort du sas et purge les vœux", () => {
  const newMember = {
    id: 'u-new-alfaia',
    isNew: true,
    pending: true,
    statutActuel: 'pending',
    instrument: 'En attente',
    instrumentPrincipal: 'En attente',
    voeuPrincipal: 'Alfaia',
    voeuSecondaire: 'Gonguê',
    voeuTertiaire: 'Caixas',
    voeuxInstruments: ['Alfaia', 'Gonguê', 'Caixas'],
    instrumentsJoues: ['En attente']
  };

  const patch = buildMemberInstrumentValidationPatch({
    memberDoc: newMember,
    nextPrimary: 'Alfaia',
    specialtiesMap,
    clearWishes: true
  });

  assert.equal(patch.instrument, 'Alfaia');
  assert.equal(patch.instrumentPrincipal, 'Alfaia');
  assert.deepEqual(patch.specialitesPupitres.alfaias, ['marcante']);
  assert.deepEqual(patch.competencesAlfaia, ['marcante']);
  assert.equal(patch.isNew, false);
  assert.equal(patch.pending, false);
  assert.equal(patch.statutActuel, 'active');
  assert.equal(patch.status, 'active');
  assert.deepEqual(patch.voeuxInstruments, []);
  assert.equal(patch.voeuPrincipal, '');
  assert.equal(patch.voeuSecondaire, '');
  assert.equal(patch.voeuTertiaire, '');
  assert.equal(patch.souhaiteChangerInstrument, false);
  assert.deepEqual(patch.instrumentsJoues, ['Alfaia']);
});

// 2. Validation & Édition Caixas neutre et multi-cases (sans divergence Admin <-> Casting)
test("Validation & Édition Caixas neutre et multi-cases synchronisent sans jamais forcer 'caixa'", () => {
  const newCaixasMember = {
    id: 'u-new-caixas',
    prenom: 'Clara',
    nom: 'Silva',
    isNew: true,
    instrument: 'En attente',
    voeuPrincipal: 'Caixas',
    voeuxInstruments: ['Caixas']
  };

  // Validation 1-clic neutre (zéro 'caixa' forcé)
  const quickPatch = buildMemberInstrumentValidationPatch({
    memberDoc: newCaixasMember,
    nextPrimary: 'Caixas',
    specialtiesMap,
    clearWishes: true
  });
  assert.deepEqual(quickPatch.specialitesPupitres.caixas, []);
  assert.equal(quickPatch.sousInstrument, '');
  assert.equal(quickPatch.attributionCaixa, '');
  assert.equal(quickPatch.attributionCaixas, '');
  assert.deepEqual(getInitialRolesOnMemberValidation('Caixas', specialtiesMap), []);

  // Comparaison stricte entre MemberProfileEditModal et CastingAssignmentModal sur ['tarol']
  const validatedDoc = { ...newCaixasMember, ...quickPatch };
  const initialModalForm = buildInitialMemberFormData(validatedDoc, specialtiesMap);
  assert.deepEqual(initialModalForm.primaryRoles, []);

  const adminTarolPayload = buildMemberProfileSavePayload({
    userItem: validatedDoc,
    formData: { ...initialModalForm, instrument: 'Caixas', primaryRoles: ['tarol'] },
    activeSelectedPupitres: ['Caixas'],
    finalNiveaux: { Caixas: 'debutant' },
    specialtiesMap
  });
  const castingTarolPayload = buildMemberInstrumentValidationPatch({
    memberDoc: validatedDoc,
    nextPrimary: 'Caixas',
    nextSecondary: '',
    explicitPrimaryRoles: ['tarol'],
    explicitSecondaryRoles: [],
    specialtiesMap,
    clearWishes: true
  });

  assert.deepEqual(adminTarolPayload.specialitesPupitres.caixas, ['tarol']);
  assert.deepEqual(castingTarolPayload.specialitesPupitres.caixas, ['tarol']);
  assert.equal(adminTarolPayload.sousInstrument, 'Tarol');
  assert.equal(castingTarolPayload.sousInstrument, 'Tarol');
  assert.equal(adminTarolPayload.attributionCaixa, 'Tarol');
  assert.equal(castingTarolPayload.attributionCaixa, 'Tarol');
  assert.equal(adminTarolPayload.attributionCaixas, 'tarol');
  assert.equal(castingTarolPayload.attributionCaixas, 'tarol');

  // Sélection multiple ['caixa', 'tarol'] identique entre Admin et Casting
  const adminMultiPayload = buildMemberProfileSavePayload({
    userItem: validatedDoc,
    formData: { ...initialModalForm, instrument: 'Caixas', primaryRoles: ['caixa', 'tarol'] },
    activeSelectedPupitres: ['Caixas'],
    finalNiveaux: { Caixas: 'debutant' },
    specialtiesMap
  });
  const castingMultiPayload = buildMemberInstrumentValidationPatch({
    memberDoc: validatedDoc,
    nextPrimary: 'Caixas',
    nextSecondary: '',
    explicitPrimaryRoles: ['caixa', 'tarol'],
    explicitSecondaryRoles: [],
    specialtiesMap,
    clearWishes: true
  });

  assert.deepEqual(adminMultiPayload.specialitesPupitres.caixas, ['caixa', 'tarol']);
  assert.deepEqual(castingMultiPayload.specialitesPupitres.caixas, ['caixa', 'tarol']);
  assert.equal(adminMultiPayload.sousInstrument, '');
  assert.equal(castingMultiPayload.sousInstrument, '');
  assert.equal(adminMultiPayload.attributionCaixa, '');
  assert.equal(castingMultiPayload.attributionCaixa, '');
  assert.equal(adminMultiPayload.attributionCaixas, '');
  assert.equal(castingMultiPayload.attributionCaixas, '');
});

// 3. Piste A (Renfort ancien membre) + ordre RSVP
test("Piste A préserve les sous-rôles Alfaia en renfort lors d'une bascule vers Gonguê et ordonne le RSVP", () => {
  const veteranAlfaia = {
    id: 'u-vet-alfaia',
    isNew: false,
    estAncienMembre: true,
    instrument: 'Alfaia',
    instrumentPrincipal: 'Alfaia',
    instrumentSecondaire: '',
    instrumentsJoues: ['Alfaia'],
    competencesAlfaia: ['marcante', 'meião'],
    volontaireAncienInstrument: true,
    souhaiteChangerInstrument: true,
    voeuPrincipal: 'Gonguê',
    voeuxInstruments: ['Gonguê']
  };

  const patch = buildMemberInstrumentValidationPatch({
    memberDoc: veteranAlfaia,
    nextPrimary: 'Gonguê',
    specialtiesMap,
    clearWishes: true
  });

  assert.equal(patch.instrumentPrincipal, 'Gonguê');
  assert.equal(patch.instrument, 'Gonguê');
  assert.equal(patch.instrumentSecondaire, 'Alfaia');
  assert.equal(patch.ancienInstrumentRenfort, 'Alfaia');
  assert.deepEqual(patch.specialitesPupitres.alfaias, ['marcante', 'meião']);
  assert.deepEqual(patch.competencesAlfaia, ['marcante', 'meião']);
  assert.deepEqual(patch.instrumentsJoues, ['Gonguê', 'Alfaia']);

  const updatedMember = { ...veteranAlfaia, ...patch };
  assert.deepEqual(readMemberPupitreRoles(updatedMember, 'Alfaia', specialtiesMap), ['marcante', 'meião']);

  const rsvpOptions = computeMemberRsvpInstrumentOptions(updatedMember, assocSettings);
  assert.deepEqual(rsvpOptions, ['Gonguê', 'Alfaia']);
  assert.equal(rsvpOptions[0], 'Gonguê');
  assert.equal(resolveDefaultRsvpInstrument(updatedMember, assocSettings), 'Gonguê');
});

// 4. Option 3 (Confidentialité) : masquage strict des sous-rôles côté Adhérents
test('Option 3 : ProfilePublicCard et trombinoscopeUtils masquent strictement tous les sous-rôles', () => {
  const profileCardSrc = fs.readFileSync('src/components/profile/ProfilePublicCard.jsx', 'utf8');
  for (const forbidden of ['competencesAlfaia', 'sousInstrument', 'attributionCaixa', 'attributionCaixas', 'specialitesPupitres', 'sousVoix']) {
    assert.equal(
      profileCardSrc.includes(forbidden),
      false,
      `Champ confidentiel ${forbidden} encore présent dans ProfilePublicCard.jsx`
    );
  }

  const trombiSrc = fs.readFileSync('src/components/trombinoscope/trombinoscopeUtils.js', 'utf8');
  for (const forbidden of ['competencesAlfaia', 'sousInstrument', 'sousVoix', 'attributionCaixa', 'attributionCaixas', 'specialitesPupitres']) {
    assert.equal(
      trombiSrc.includes(forbidden),
      false,
      `Champ confidentiel ${forbidden} encore présent dans trombinoscopeUtils.js`
    );
  }

  const alfaiaMember = {
    instrumentPrincipal: 'Alfaia Marcante',
    instrument: 'Alfaia Marcante',
    sousVoix: 'Marcante',
    competencesAlfaia: ['marcante', 'meião'],
    specialitesPupitres: { alfaias: ['marcante', 'meião'], caixas: ['tarol'] },
    instrumentSecondaire: 'Tarol',
    instrumentsJoues: ['Alfaia Repique', 'Tarol', 'Gonguê']
  };
  const badges = extractMemberBadges(alfaiaMember, 'alfaias');
  assert.deepEqual(badges, ['Caixas', 'Gonguê']);
  for (const forbiddenBadge of ['Marcante', 'Meião', 'Repique', 'Tarol', 'Caixa']) {
    assert.equal(badges.includes(forbiddenBadge), false, `Badge sous-rôle interdit exposé : ${forbiddenBadge}`);
  }
});

// 5. Parité stricte 1:1 des clés i18n FR / PT-BR
function collectLeafKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const keyPath = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v, keyPath));
    } else {
      keys.push(keyPath);
    }
  }
  return keys;
}

test('Parité stricte 1:1 entre src/locales/fr.js et src/locales/pt.js (dont systemAdmin.pupitreRoles)', () => {
  const frKeys = new Set(collectLeafKeys(fr));
  const ptKeys = new Set(collectLeafKeys(pt));
  const missingInPt = [...frKeys].filter((k) => !ptKeys.has(k));
  const missingInFr = [...ptKeys].filter((k) => !frKeys.has(k));
  assert.deepEqual(missingInPt, [], `Clés manquantes dans pt.js : ${missingInPt.join(', ')}`);
  assert.deepEqual(missingInFr, [], `Clés manquantes dans fr.js : ${missingInFr.join(', ')}`);

  for (const k of ['subRolesForPupitre', 'secondarySubRolesForPupitre', 'neutralGlobalState', 'neutralGlobalShort', 'noRoleSelectedHint']) {
    assert.ok(fr.systemAdmin?.pupitreRoles?.[k], `Clé FR manquante: systemAdmin.pupitreRoles.${k}`);
    assert.ok(pt.systemAdmin?.pupitreRoles?.[k], `Clé PT manquante: systemAdmin.pupitreRoles.${k}`);
  }
});

console.log(`\n🎉 Tous les tests Lot 5.3-B sont passés (${passed}/${passed}) !`);
