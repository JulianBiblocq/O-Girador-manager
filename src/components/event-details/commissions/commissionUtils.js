/**
 * Utilitaires pour la gestion des commissions d'événements (Bloc 1)
 * Calculs mémoïsés, statuts invariants Firestore, libellés bilingues FR | PT-BR et valeurs par défaut.
 */

import { formatCurrencyAmount } from '../../../utils/treasuryMathUtils.js';
import { translateStandalone } from '../../../utils/standaloneI18n.js';

/** Identifiants techniques invariants des modules de commission et leurs clés i18n associées. */
export const MODULES_COMMISSION_DISPONIBLES = [
  { id: 'jalons', labelKey: 'eventCommissionsUi.moduleJalons', icone: '🎯' },
  { id: 'budget', labelKey: 'eventCommissionsUi.moduleBudget', icone: '💰' },
  { id: 'benevoles', labelKey: 'eventCommissionsUi.moduleBenevoles', icone: '🤝' },
  { id: 'materiel', labelKey: 'eventCommissionsUi.moduleMateriel', icone: '📦' },
  { id: 'fiches', labelKey: 'eventCommissionsUi.moduleFiches', icone: '📄' }
];

export const NEXT_JALON_STATUS = {
  a_faire: 'en_cours',
  en_cours: 'fait',
  fait: 'a_faire'
};

/** Clés i18n associées aux statuts techniques d'arbitrage stockés en base. */
export const STATUS_ARBITRAGE_KEYS = {
  en_etude: 'eventCommissionsUi.arbitrageEnEtude',
  en_attente: 'eventCommissionsUi.arbitrageEnAttente',
  valide: 'eventCommissionsUi.arbitrageValide',
  rejete: 'eventCommissionsUi.arbitrageRejete'
};

/** Retourne le libellé traduit d'un module de commission. */
export function getCommissionModuleLabel(mod, t) {
  if (!mod) return '';
  if (typeof t === 'function' && mod.labelKey) {
    return t(mod.labelKey);
  }
  return mod.id || '';
}

/** Retourne le libellé traduit d'un statut d'arbitrage budgétaire. */
export function getArbitrageStatusLabel(status, t) {
  const key = STATUS_ARBITRAGE_KEYS[status];
  if (key && typeof t === 'function') {
    return t(key);
  }
  return status || '';
}

/**
 * Calcule le taux d'avancement d'une commission (jalons validés).
 */
export function calculateCommissionProgress(commission) {
  const jalons = commission?.jalons || [];
  if (!jalons.length) return 0;
  const completed = jalons.filter((j) => j.status === 'fait').length;
  return Math.round((completed / jalons.length) * 100);
}

/**
 * Calcule les indicateurs globaux sur un ensemble de commissions.
 */
export function calculateGlobalCommissionStats(commissions = []) {
  const today = new Date().toISOString().slice(0, 10);
  let totalJalons = 0;
  let completedJalons = 0;
  let pendingArbitrationsCount = 0;
  let overdueAlertsCount = 0;
  const overdueJalons = [];
  const pendingBudgetCommissions = [];

  commissions.forEach((comm) => {
    const jalons = comm.jalons || [];
    jalons.forEach((j) => {
      totalJalons += 1;
      if (j.status === 'fait') {
        completedJalons += 1;
      } else if (j.deadline && j.deadline < today) {
        overdueAlertsCount += 1;
        overdueJalons.push({
          commissionId: comm.id,
          commissionTitre: comm.titre,
          jalon: j
        });
      }
    });

    if (comm.budget?.statusArbitrage === 'en_attente') {
      pendingArbitrationsCount += 1;
      pendingBudgetCommissions.push(comm);
    }
  });

  const globalProgress = totalJalons > 0
    ? Math.round((completedJalons / totalJalons) * 100)
    : 0;

  return {
    globalProgress,
    totalJalons,
    completedJalons,
    pendingArbitrationsCount,
    overdueAlertsCount,
    overdueJalons,
    pendingBudgetCommissions
  };
}

/**
 * Prépare les données d'une commission avec les valeurs par défaut et le cloisonnement multi-tenant strict (`groupId`).
 * Rejette immédiatement si `groupId` est absent afin d'empêcher toute écriture orpheline.
 */
export function prepareCommissionData(commissionData = {}, fallbackGroupId = '', t = null) {
  const effectiveGroupId = String(commissionData?.groupId || fallbackGroupId || '').trim();
  if (!effectiveGroupId) {
    throw new Error('COMMISSION_GROUP_ID_REQUIRED');
  }
  const now = new Date().toISOString();
  const defaultTitle = typeof t === 'function' ? t('eventCommissionsUi.defaultCommissionTitle') : '';
  return {
    groupId: effectiveGroupId,
    titre: commissionData.titre || defaultTitle,
    icone: commissionData.icone || '📋',
    description: commissionData.description || '',
    referentsIds: commissionData.referentsIds || [],
    membresIds: commissionData.membresIds || [],
    isVolunteerCoordinator: Boolean(commissionData.isVolunteerCoordinator),
    modulesActifs: commissionData.modulesActifs || ['jalons'],
    jalons: commissionData.jalons || [],
    budget: commissionData.budget || {
      demande: 0,
      alloue: 0,
      statusArbitrage: 'en_etude',
      motifRefus: '',
      depensesReelles: 0,
      devis: []
    },
    creneauxBenevoles: commissionData.creneauxBenevoles || [],
    besoinsMateriel: commissionData.besoinsMateriel || [],
    dateCreation: commissionData.dateCreation || now,
    derniereModif: now
  };
}

/**
 * Génère le contenu Markdown structuré d'un livret Cordel de commission (Bloc 2) dans la langue active.
 */
export function generateCommissionMarkdown(
  commission = {},
  { usersMap = {}, event = {}, t = null, locale = 'fr', currency = 'EUR' } = {}
) {
  const tr = (key, params) => (
    typeof t === 'function' ? t(key, params) : translateStandalone(key, params, locale)
  );
  const intlLocale = String(locale || '').toLowerCase().startsWith('pt') ? 'pt-BR' : 'fr-FR';

  const titre = commission.titre || tr('eventCommissionsUi.commissionFallback');
  const icone = commission.icone || '📋';
  const description = commission.description || tr('eventCommissionsUi.noDescriptionProvided');
  const referents = (commission.referentsIds || []).map((id) => {
    const u = usersMap[id] || {};
    return u.displayName || u.nom || u.prenom || tr('eventCommissionsUi.referentFallback');
  });
  const referentsText = referents.length > 0 ? referents.join(' & ') : tr('eventCommissionsUi.unassigned');

  const jalons = commission.jalons || [];
  const creneaux = commission.creneauxBenevoles || [];
  const besoins = commission.besoinsMateriel || [];
  const budget = commission.budget || {};

  const lines = [
    `# ${icone} ${tr('eventCommissionsUi.mdTitlePrefix')} : ${titre}`,
    '',
    `**🎪 ${tr('eventCommissionsUi.mdEventLabel')} :** ${event.titre || event.title || tr('eventCommissionsUi.assocEventFallback')}`,
    `**👤 ${tr('eventCommissionsUi.mdReferentsLabel')} :** ${referentsText}`,
    budget.alloue
      ? `**💰 ${tr('eventCommissionsUi.mdBudgetAllocatedLabel')} :** ${formatCurrencyAmount(budget.alloue, { currency, locale: intlLocale })}`
      : '',
    '',
    `## 🎯 ${tr('eventCommissionsUi.mdDescHeading')}`,
    description,
    ''
  ].filter(Boolean);

  if (jalons.length > 0) {
    lines.push(`## 🗓️ ${tr('eventCommissionsUi.mdMilestonesHeading')}`);
    jalons.forEach((j) => {
      const deadline = j.deadline ? ` (${tr('eventCommissionsUi.mdDeadlineLabel', { date: j.deadline })})` : '';
      lines.push(`- [${j.status === 'fait' ? 'x' : ' '}] **${j.titre}**${deadline}`);
      if (j.notes && j.notes.trim()) {
        const indented = j.notes.trim().split('\n').map((l) => `  > ${l}`).join('\n');
        lines.push(indented);
      }
    });
    lines.push('');
  }

  if (creneaux.length > 0) {
    lines.push(`## 🤝 ${tr('eventCommissionsUi.mdVolunteersHeading')}`);
    creneaux.forEach((c) => {
      const horaires = c.horaireDebut && c.horaireFin ? ` (${c.horaireDebut} - ${c.horaireFin})` : '';
      const inscritsNoms = (c.inscritsIds || []).map((uid) => {
        const u = usersMap[uid] || {};
        return u.prenom || u.displayName || u.nom || tr('eventCommissionsUi.volunteerFallback');
      });
      const placesRestantes = Math.max(0, (c.places || 1) - (c.inscritsIds || []).length);
      const inscritsTxt = inscritsNoms.length > 0
        ? ` (${tr('eventCommissionsUi.mdRegisteredLabel', { names: inscritsNoms.join(', ') })})`
        : '';
      const summary = tr('eventCommissionsUi.mdSlotLineSummary', {
        places: c.places || 1,
        remaining: placesRestantes
      });
      lines.push(`- **${c.titre || c.poste || tr('eventCommissionsUi.slotFallback')}**${horaires} : ${summary}${inscritsTxt}`);
    });
    lines.push('');
  }

  if (besoins.length > 0) {
    lines.push(`## 🧰 ${tr('eventCommissionsUi.mdEquipmentHeading')}`);
    besoins.forEach((b) => {
      const resp = b.responsableId
        ? (usersMap[b.responsableId]?.prenom || tr('eventCommissionsUi.inCharge'))
        : tr('eventCommissionsUi.toAssign');
      const statutTxt = b.statut === 'ok'
        ? tr('eventCommissionsUi.matStatusReady')
        : b.statut === 'reserve'
          ? tr('eventCommissionsUi.matStatusReserved')
          : tr('eventCommissionsUi.matStatusToFind');
      lines.push(`- **${b.quantite ? `${b.quantite}x ` : ''}${b.article}** [${statutTxt}] — ${tr('eventCommissionsUi.mdRespShort')} : ${resp}`);
    });
    lines.push('');
  }

  lines.push(
    '---',
    `*${tr('eventCommissionsUi.mdFooter', { date: new Date().toLocaleDateString(intlLocale) })}*`
  );
  return lines.join('\n');
}
