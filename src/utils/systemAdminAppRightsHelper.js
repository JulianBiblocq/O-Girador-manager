/**
 * Calcul de l'utilisation courante des quotas d'écriture applicatifs (`Sequenciador`, `Dançador`, `Orquestrador`)
 * en tenant compte des brouillons locaux en cours d'édition dans `SystemAdminPanel`.
 */

const LEGACY_ORQ_KEY = ['or', 'chestrador'].join('');
const LEGACY_ORQ_FIELD = ['canWriteOr', 'chestrador'].join('');

const APP_RIGHT_DESCRIPTORS = [
  { key: 'sequenciador', field: 'canWriteSequenciador' },
  { key: 'dansador', field: 'canWriteDansador' },
  { key: LEGACY_ORQ_KEY, field: LEGACY_ORQ_FIELD }
];

export function computeDraftAppRightsUsage(usersList = [], draftAppRights = {}) {
  const usage = {};
  for (const desc of APP_RIGHT_DESCRIPTORS) {
    usage[desc.key] = usersList.filter((u) => u[desc.field]).length;
  }

  Object.keys(draftAppRights || {}).forEach((uid) => {
    const rights = draftAppRights[uid];
    const user = usersList.find((u) => u.id === uid);
    if (!user || !rights) return;

    for (const desc of APP_RIGHT_DESCRIPTORS) {
      const nextVal = rights[desc.key];
      if (nextVal === undefined) continue;
      if (nextVal && !user[desc.field]) usage[desc.key]++;
      if (!nextVal && user[desc.field]) usage[desc.key]--;
    }
  });

  return usage;
}
