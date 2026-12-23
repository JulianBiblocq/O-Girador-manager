/**
 * Constantes de conformité dérivées des règles Firestore (`firestore.rules`)
 * pour la création et la mise à jour d'un profil adhérent lors de l'onboarding.
 */

export const ALLOWED_SELF_CREATED_ROLES = ['membre', 'visiteur', 'eleve'];

/**
 * Liste exhaustive des clés protégées par `touchesLockedUserPrivilegeKeys()` (`firestore.rules`).
 */
export const LOCKED_USER_PRIVILEGE_KEYS = [
  'role',
  'roleOfficiel',
  'tags',
  'isSystemAdmin',
  'groupId',
  'paymentStatus',
  'isNew',
  'pending',
  'statutActuel',
  'statut',
  'status',
  'isArchived',
  'archived',
  'canViewAll',
  'cotisationAjour',
  'isCotisationExoneree',
  'adhesionBase',
  'selectedOptions',
  'cotisation',
  'hasAccessLogistique',
  'canWriteSequenciador',
  'canWriteDansador',
  'canWriteCantador',
  'canWriteAfinador',
  'canWriteOrchestrador'
];

/**
 * Clés strictement proscrites lors d'une auto-écriture cliente `users/{uid}`.
 */
export const FORBIDDEN_SELF_WRITE_KEYS = [
  'paymentStatus',
  'isSystemAdmin',
  'roleOfficiel',
  'hasAccessLogistique',
  'canWriteSequenciador',
  'canWriteDansador',
  'canWriteCantador',
  'canWriteAfinador',
  'canWriteOrchestrador',
  'cotisationAjour',
  'isCotisationExoneree',
  'canViewAll',
  'isArchived',
  'archived',
  'cotisation',
  'helloAssoLastPayment',
  'pending',
  'statut'
];
