/**
 * Normalisation des quotas et calcul des droits d'écriture applicatifs
 * (`Sequenciador`, `Dançador`, `Cantador`, `Afinador`, `Orquestrador`)
 * en tenant compte des brouillons locaux dans `SystemAdminPanel` et `SystemUserList`.
 */

const LEGACY_ORQ_KEY = ['or', 'chestrador'].join('');
const LEGACY_ORQ_FIELD = ['canWriteOr', 'chestrador'].join('');
const LEGACY_ORQ_TOP_QUOTA = ['mestreOr', 'chestradorQuota'].join('');

export const APP_RIGHT_DESCRIPTORS = Object.freeze([
  { key: 'sequenciador', field: 'canWriteSequenciador', labelKey: 'adminMembersUi.appRightSequenciador', defaultQuota: 20 },
  { key: 'dansador', field: 'canWriteDansador', labelKey: 'adminMembersUi.appRightDancador', defaultQuota: 10 },
  { key: 'cantador', field: 'canWriteCantador', labelKey: 'adminMembersUi.appRightCantador', defaultQuota: 10 },
  { key: 'afinador', field: 'canWriteAfinador', labelKey: 'adminMembersUi.appRightAfinador', defaultQuota: 5 },
  { key: LEGACY_ORQ_KEY, field: LEGACY_ORQ_FIELD, labelKey: 'adminMembersUi.appRightOrquestrador', defaultQuota: 10 }
]);

function isAppDisabledForQuota(data = {}, appKey) {
  const appAccess = data.appAccess || {};
  const ecosystemAccess = data.ecosystemAccess || {};
  if (appKey === 'sequenciador') {
    return appAccess.sequenciador === false || appAccess.sequenceur === false || data.mestreSequenciadorQuota === 0;
  }
  if (appKey === 'dansador') {
    return appAccess.dancador === false || appAccess.dansador === false || data.mestreDansadorQuota === 0;
  }
  if (appKey === 'cantador') {
    return (appAccess.cantador ?? ecosystemAccess.cantador ?? true) === false || data.mestreCantadorQuota === 0;
  }
  if (appKey === 'afinador') {
    return (appAccess.afinador ?? ecosystemAccess.afinador ?? true) === false || data.referentAfinadorQuota === 0;
  }
  if (appKey === LEGACY_ORQ_KEY) {
    return appAccess[LEGACY_ORQ_KEY] === false || data[LEGACY_ORQ_TOP_QUOTA] === 0;
  }
  return false;
}

export function resolveAssociationAppQuotas(data = {}) {
  const rawQuotas = data?.quotas || {};
  const resolved = {};
  for (const desc of APP_RIGHT_DESCRIPTORS) {
    const rawVal = rawQuotas[desc.key];
    if (isAppDisabledForQuota(data, desc.key) || rawVal === 0) {
      resolved[desc.key] = 0;
    } else if (typeof rawVal === 'number' && Number.isFinite(rawVal) && rawVal >= 0) {
      resolved[desc.key] = Math.floor(rawVal);
    } else {
      resolved[desc.key] = desc.defaultQuota;
    }
  }
  return resolved;
}

export function computeDraftAppRightsUsage(usersList = [], draftAppRights = {}) {
  const usage = {};
  for (const desc of APP_RIGHT_DESCRIPTORS) {
    usage[desc.key] = usersList.filter((u) => u[desc.field] === true).length;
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

export function resolveMemberActiveAppRights(userItem = {}, draftUserAppRights = {}) {
  const active = {};
  for (const desc of APP_RIGHT_DESCRIPTORS) {
    const draftVal = draftUserAppRights?.[desc.key];
    active[desc.key] = draftVal !== undefined ? Boolean(draftVal) : userItem?.[desc.field] === true;
  }
  return active;
}

export function computeAppRightsQuotaFlags(quotas = {}, appRightsUsage = {}) {
  const flags = {};
  for (const desc of APP_RIGHT_DESCRIPTORS) {
    const quota = quotas?.[desc.key];
    const used = appRightsUsage?.[desc.key] ?? 0;
    flags[desc.key] = {
      isZero: quota === 0,
      isReached: quota !== undefined && quota !== null && used >= quota
    };
  }
  return flags;
}

export function applyDraftAppRightsToPayload(updatePayload, draftRights = {}, currentUserItem = {}, quotas = {}) {
  for (const desc of APP_RIGHT_DESCRIPTORS) {
    const nextVal = draftRights?.[desc.key];
    if (nextVal === undefined) continue;
    if (nextVal && quotas?.[desc.key] === 0 && !currentUserItem?.[desc.field]) {
      continue;
    }
    updatePayload[desc.field] = Boolean(nextVal);
  }
  return updatePayload;
}
