/**
 * Service de provisionnement initial d'une association depuis `/setup` (`HubSetupWizard.jsx`).
 * Raccordé à la Cloud Function `provisionNewMestre` :
 * - Garantit qu'un fondateur reçoit exclusivement le rôle `mestre` sur son propre `groupId`
 *   (jamais `role: 'super-admin'` ni `isSystemAdmin: true`).
 * - Évite les comptes Firebase Auth orphelins en réutilisant/reconnectant la session sur reprise.
 * - N'écrit jamais directement dans la collection inexistante `/hub_tokens`.
 */

import { doc, setDoc } from 'firebase/firestore';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import imageCompression from 'browser-image-compression';
import { auth, db, storage, functions } from '../firebase';
import { getUniverseDefaultInstruments, normalizeUniverseId } from '../constants/universeDefaults';
import { DEFAULT_BRANDING, DEFAULT_PUBLIC_THEME } from '../hooks/useAssociationSettings';

/**
 * Authentifie ou crée le compte fondateur en récupérant proprement une tentative interrompue.
 */
async function ensureFounderAuthSession(email, password) {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (auth.currentUser && (auth.currentUser.email || '').toLowerCase() === cleanEmail) {
    return auth.currentUser;
  }

  try {
    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    return credential.user;
  } catch (authErr) {
    if (authErr?.code === 'auth/email-already-in-use') {
      const recovered = await signInWithEmailAndPassword(auth, cleanEmail, password);
      return recovered.user;
    }
    throw authErr;
  }
}

/**
 * Construit les modules actifs et les pupitres par défaut selon l'univers et les pôles choisis.
 */
function buildInitialUniverseConfig(wizardData) {
  const effectiveUniverse = normalizeUniverseId(wizardData.universeId || 'maracatu');
  const allDefaultInstruments = getUniverseDefaultInstruments(effectiveUniverse);
  const nonPercussionRoles = ['Chant', 'Danse', 'Passistas'];
  const defaultPercussions = allDefaultInstruments.filter((inst) => !nonPercussionRoles.includes(inst));

  const instrumentsDisponibles = [];
  const enabledModules = {
    diffusion: true,
    tresorerie: true,
    logistique: true,
    commandes: true,
    vestiaire: Boolean(wizardData.poles?.danse),
    studioSocial: true,
    reunions: true,
    forum: true,
    mestre: true
  };

  if (wizardData.poles?.percussion) {
    instrumentsDisponibles.push(...defaultPercussions);
  }
  if (wizardData.poles?.danse) {
    instrumentsDisponibles.push(effectiveUniverse === 'samba' ? 'Passistas' : 'Danse');
  }
  if (wizardData.poles?.chant) {
    instrumentsDisponibles.push('Chant');
  }

  return { effectiveUniverse, instrumentsDisponibles, enabledModules };
}

/**
 * Provisionne l'espace associatif via `provisionNewMestre`, puis complète les métadonnées
 * conformes aux règles Firestore (`ownerUid`, identité fondateur sans escalade de privilèges).
 */
export async function provisionHubAssociationSetup({ wizardData, logoFile }) {
  const emailToUse = (wizardData.useBillingEmail ? wizardData.billingEmail : wizardData.personalEmail || '').trim();
  const user = await ensureFounderAuthSession(emailToUse, wizardData.password);

  const provisionFn = httpsCallable(functions, 'provisionNewMestre');
  const provisionRes = await provisionFn({
    assocName: (wizardData.assocName || '').trim(),
    ville: (wizardData.city || '').trim(),
    token: (wizardData.token || '').trim()
  });

  const newGroupId = provisionRes?.data?.groupId;
  if (!newGroupId) {
    throw new Error("Impossible d'obtenir l'identifiant du nouvel espace associatif.");
  }

  let finalLogoUrl = '';
  if (logoFile) {
    let fileToUpload = logoFile;
    try {
      fileToUpload = await imageCompression(logoFile, { maxSizeMB: 0.3, maxWidthOrHeight: 800, useWebWorker: true });
    } catch (compErr) {
      console.warn('HubSetup - Compression logo ignorée :', compErr);
    }
    const logoRef = storageRef(storage, `associations/${newGroupId}/logo_${Date.now()}`);
    const snapshot = await uploadBytes(logoRef, fileToUpload, { contentType: fileToUpload.type || 'image/png' });
    finalLogoUrl = await getDownloadURL(snapshot.ref);
  }

  const { effectiveUniverse, instrumentsDisponibles, enabledModules } = buildInitialUniverseConfig(wizardData);
  const nowIso = new Date().toISOString();

  await setDoc(doc(db, 'associations', newGroupId), {
    groupId: newGroupId,
    ownerUid: user.uid,
    nom: wizardData.assocName.trim(),
    ville: wizardData.city.trim(),
    universeId: effectiveUniverse,
    majoriteFeminine: wizardData.genre === 'feminin',
    branding: {
      logoUrl: finalLogoUrl,
      colors: { ...DEFAULT_BRANDING.colors }
    },
    publicTheme: { ...DEFAULT_PUBLIC_THEME },
    instrumentsDisponibles,
    enabledModules,
    hasDanceSection: Boolean(wizardData.poles?.danse),
    sections: {
      danse: Boolean(wizardData.poles?.danse)
    },
    onboardingCompleted: true,
    onboardingCompletedAt: nowIso,
    hubToken: wizardData.token || ''
  }, { merge: true });

  await setDoc(doc(db, 'users', user.uid), {
    nom: wizardData.lastName.trim(),
    prenom: wizardData.firstName.trim(),
    email: emailToUse,
    onboardingCompleted: true
  }, { merge: true });

  Object.keys(localStorage).forEach((key) => {
    if (key.startsWith('pole_guide_hidden_')) {
      localStorage.removeItem(key);
    }
  });

  return { groupId: newGroupId, uid: user.uid };
}
