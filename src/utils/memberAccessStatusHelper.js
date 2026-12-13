/**
 * Résolution des descripteurs visuels d'état Firebase Auth pour la modale de secours d'accès.
 */

/**
 * Retourne le libellé, l'icône, la description et la classe CSS sémantique
 * correspondant à l'état Firebase Auth inspecté d'un membre.
 *
 * @param {Object|null} info Données retournées par `adminMemberAccessRescue` (`action: 'inspect'`)
 * @param {Function} t Fonction de traduction
 * @returns {Object|null}
 */
export function resolveAuthStatusDescriptor(info, t) {
  if (!info) return null;

  if (info.disabled) {
    return {
      icon: '🔴',
      label: t('accessRescue.statusDisabled') || 'Compte désactivé',
      detail: t('accessRescue.statusDisabledDesc') || 'Ce compte est suspendu dans Firebase Auth.',
      badgeClass: 'border-[var(--color-cordel-rouge,#8b2a1a)] bg-[var(--cordel-paper,#fef2f2)] text-[var(--color-cordel-rouge,#8b2a1a)]'
    };
  }

  if (!info.hasAuthAccount) {
    return {
      icon: '🟠',
      label: t('accessRescue.statusNoAuth') || 'Fiche membre sans compte activé',
      detail:
        t('accessRescue.statusNoAuthDesc') ||
        'Ce membre dispose d’une fiche annuaire mais n’a pas encore créé d’accès de connexion.',
      badgeClass: 'border-[var(--color-cordel-ocre,#c05621)] bg-[var(--cordel-paper,#fef3c7)] text-[var(--color-cordel-ocre,#c05621)]'
    };
  }

  const providers = Array.isArray(info.providers) ? info.providers : [];
  const hasGoogle = providers.includes('google.com');
  const hasPassword = providers.includes('password');

  if (hasGoogle && hasPassword) {
    return {
      icon: '🟣',
      label: t('accessRescue.statusBoth') || 'Google + Mot de passe actifs',
      detail:
        t('accessRescue.statusBothDesc') ||
        'Ce membre peut se connecter avec Google ou par e-mail / mot de passe.',
      badgeClass: 'border-[var(--color-cordel-vert,#2d6a4f)] bg-emerald-50 text-[var(--color-cordel-vert,#2d6a4f)]'
    };
  }

  if (hasGoogle) {
    return {
      icon: '🔵',
      label: t('accessRescue.statusGoogleOnly') || 'Connexion Google uniquement',
      detail:
        t('accessRescue.statusGoogleOnlyDesc') ||
        'Ce membre s’est inscrit via « Continuer avec Google » : il n’a pas de mot de passe classique. Vous pouvez lui rappeler d’utiliser Google ou lui envoyer un lien pour ajouter un mot de passe.',
      badgeClass: 'border-sky-700 bg-sky-50 text-sky-900'
    };
  }

  return {
    icon: '🟢',
    label: t('accessRescue.statusPasswordActive') || 'Mot de passe actif',
    detail:
      t('accessRescue.statusPasswordActiveDesc') ||
      'Compte e-mail / mot de passe actif dans Firebase Auth.',
    badgeClass: 'border-[var(--color-cordel-vert,#2d6a4f)] bg-emerald-50 text-[var(--color-cordel-vert,#2d6a4f)]'
  };
}
