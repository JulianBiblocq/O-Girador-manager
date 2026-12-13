import { collection, doc, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../firebase';
import { isDemoMode, getDemoProfileData } from '../demo/demoManager';
import { getStoredGroupId } from '../hooks/useGroupContext';
import { canonicalizeGroupId, isValidTenantIdentifier, resolveCanonicalGroupFromFirestore } from '../utils/tenantUtils';

/**
 * Service de gestion et réconciliation des membres créés manuellement par le Bureau.
 * Interdit formellement toute écriture d'un profil sans identifiant d'association canonique valide.
 */
export async function createManualMember(memberData, groupId, authorProfile) {
  if (!memberData?.prenom?.trim() || !memberData?.nom?.trim()) {
    throw new Error("Le prénom et le nom sont obligatoires pour inscrire un membre.");
  }

  const rawTargetGroup = groupId || authorProfile?.groupId || '';
  const resolved = await resolveCanonicalGroupFromFirestore(db, rawTargetGroup, { persistLastTenant: false });
  const canonicalGroup = resolved.canonicalId || (isValidTenantIdentifier(rawTargetGroup) ? canonicalizeGroupId(rawTargetGroup) : '');
  if (!canonicalGroup) {
    throw new Error("Association introuvable : un identifiant de groupe valide est obligatoire pour inscrire un membre.");
  }

  const cleanEmail = (memberData.email || '').trim().toLowerCase();
  const cleanPhone = (memberData.telephone || '').trim();
  const mainInst = (memberData.instrument || '').trim();
  const isPaid = Boolean(memberData.cotisationAjour);

  const usersCollection = collection(db, 'users');
  const newMemberRef = doc(usersCollection);

  const payload = {
    prenom: memberData.prenom.trim(),
    nom: memberData.nom.trim(),
    email: cleanEmail,
    telephone: cleanPhone,
    pratiquePercussion: memberData.pratiquePercussion !== undefined ? Boolean(memberData.pratiquePercussion) : true,
    pratiqueDanse: Boolean(memberData.pratiqueDanse),
    instrument: mainInst,
    instrumentPrincipal: mainInst,
    instrumentsJoues: mainInst ? [mainInst] : [],
    cotisationAjour: isPaid,
    paymentStatus: isPaid ? 'paid' : 'unpaid',
    cotisationStatus: isPaid ? 'payee' : 'non_payee',
    isCotisationExoneree: false,
    statutActuel: 'active',
    status: 'active',
    isNew: false,
    onboardingCompleted: true,
    role: 'membre',
    tags: ['Inscrit manuellement'],
    groupId: canonicalGroup,
    isManualEntry: true,
    createdAt: new Date().toISOString(),
    createdBy: authorProfile?.uid || authorProfile?.id || 'bureau',
    dateCreationManuelle: new Date().toISOString()
  };

  Object.keys(payload).forEach((key) => {
    if (payload[key] === undefined) delete payload[key];
  });

  await setDoc(newMemberRef, payload);
  return { id: newMemberRef.id, success: true, member: { id: newMemberRef.id, ...payload } };
}

/**
 * Résout l'identifiant d'association actif à transmettre lors d'une réconciliation serveur.
 */
function resolveRequestedGroupId(explicitGroupId) {
  if (explicitGroupId && String(explicitGroupId).trim()) {
    return canonicalizeGroupId(explicitGroupId);
  }
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search || '');
    const fromUrl = params.get('groupe') || params.get('group') || params.get('assoc') || params.get('tenant');
    if (fromUrl && fromUrl.trim()) return canonicalizeGroupId(fromUrl);
  }
  const stored = getStoredGroupId();
  return stored ? canonicalizeGroupId(stored) : '';
}

/**
 * Réconcilie atomiquement un compte Auth utilisateur avec une fiche membre pré-créée
 * manuellement par le Bureau via la Cloud Function `reconcileManualMemberOnLogin`.
 */
export async function reconcilePreExistingMember(authUser, groupId = null) {
  if (!authUser?.uid || !authUser?.email) return null;

  if (isDemoMode()) {
    return getDemoProfileData();
  }

  const requestedGroupId = resolveRequestedGroupId(groupId);
  try {
    const reconcileFn = httpsCallable(functions, 'reconcileManualMemberOnLogin');
    const response = await reconcileFn({ requestedGroupId });
    const result = response?.data || {};
    if (result.reconciled === true && result.profile) {
      return result.profile;
    }
    return null;
  } catch (err) {
    console.warn("memberService - Échec de la réconciliation serveur du membre :", err?.code || err?.message || err);
    return null;
  }
}
