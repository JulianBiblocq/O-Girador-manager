/**
 * Utilitaires multi-univers pour le calcul d'état et les gabarits
 * des mallettes et trousses collectives régie.
 */

/**
 * Calcule l'état de santé opérationnel d'un kit régie (bilingue FR | PT-BR si `t` fourni).
 *
 * @param {Object} kit Données du kit
 * @param {Function|null} [t=null] Fonction de traduction optionnelle
 * @returns {{ status: string, toBuyCount: number, toCompleteCount: number, label: string, color: string }}
 */
export function calculateKitStatus(kit, t = null) {
  const items = kit?.items || [];
  const completeLabel = t ? t('kitsUi.statusComplete') : 'Complet';
  if (items.length === 0) {
    return { status: 'ok', toBuyCount: 0, toCompleteCount: 0, label: completeLabel, color: 'green' };
  }

  const toBuyItems = items.filter(
    (item) => item.statut === 'a_racheter' || (Number(item.quantiteActuelle) === 0 && Number(item.quantiteCible) > 0)
  );
  const toCompleteItems = items.filter(
    (item) =>
      item.statut === 'a_completer' ||
      (Number(item.quantiteActuelle) < Number(item.quantiteCible) && !toBuyItems.includes(item))
  );

  if (toBuyItems.length > 0) {
    const label = t
      ? t('kitsUi.statusToBuyCount', { count: toBuyItems.length })
      : `${toBuyItems.length} article(s) à racheter`;
    return {
      status: 'a_racheter',
      toBuyCount: toBuyItems.length,
      toCompleteCount: toCompleteItems.length,
      label,
      color: 'red'
    };
  }

  if (toCompleteItems.length > 0) {
    return {
      status: 'a_completer',
      toBuyCount: 0,
      toCompleteCount: toCompleteItems.length,
      label: t ? t('kitsUi.statusToComplete') : 'À compléter',
      color: 'orange'
    };
  }

  return { status: 'ok', toBuyCount: 0, toCompleteCount: 0, label: completeLabel, color: 'green' };
}

/**
 * Construit les 3 gabarits de mallettes régie multi-univers dans la langue active (`FR | PT-BR`).
 *
 * @param {Function|null} [t=null] Fonction de traduction
 * @returns {Array<Object>} Liste des 3 kits régie par défaut
 */
export function buildDefaultRegieKits(t = null) {
  const tr = (key, fallback) => (t ? t(key) : fallback);
  const nowIso = new Date().toISOString();

  return [
    {
      nom: tr('kitsUi.defaultKitMakeupName', 'Mallette Maquillage de Scène'),
      type: 'maquillage',
      emplacement: tr('kitsUi.defaultKitMakeupLoc', 'Armoire Régie - Étagère 1'),
      derniereVerification: nowIso,
      verifieParNom: tr('kitsUi.defaultVerifier', 'Régisseur'),
      notes: tr('kitsUi.defaultKitMakeupNotes', 'Utilisée lors de chaque sortie scénique et déambulation.'),
      items: [
        { id: 'mq-1', nom: tr('kitsUi.defaultKitMakeupItem1', "Fards à l'eau (Blanc, Noir, Couleurs)"), quantiteCible: 4, quantiteActuelle: 4, statut: 'ok', stockReserveLocal: 2 },
        { id: 'mq-2', nom: tr('kitsUi.defaultKitMakeupItem2', 'Pinceaux et éponges de pose'), quantiteCible: 10, quantiteActuelle: 10, statut: 'ok', stockReserveLocal: 5 },
        { id: 'mq-3', nom: tr('kitsUi.defaultKitMakeupItem3', 'Paillettes biodégradables'), quantiteCible: 3, quantiteActuelle: 3, statut: 'ok', stockReserveLocal: 2 },
        { id: 'mq-4', nom: tr('kitsUi.defaultKitMakeupItem4', 'Lingettes démaquillantes douces'), quantiteCible: 2, quantiteActuelle: 2, statut: 'ok', stockReserveLocal: 3 },
        { id: 'mq-5', nom: tr('kitsUi.defaultKitMakeupItem5', 'Miroir de poche régie'), quantiteCible: 2, quantiteActuelle: 2, statut: 'ok', stockReserveLocal: 1 }
      ]
    },
    {
      nom: tr('kitsUi.defaultKitFirstAidName', 'Trousse de Premiers Secours & Bouchons'),
      type: 'secours',
      emplacement: tr('kitsUi.defaultKitFirstAidLoc', 'Sacoche Régie Principale'),
      derniereVerification: nowIso,
      verifieParNom: tr('kitsUi.defaultVerifier', 'Régisseur'),
      notes: tr('kitsUi.defaultKitFirstAidNotes', 'Indispensable sur chaque prestation et répétition publique.'),
      items: [
        { id: 'sc-1', nom: tr('kitsUi.defaultKitFirstAidItem1', "Bouchons d'oreilles haute protection"), quantiteCible: 30, quantiteActuelle: 30, statut: 'ok', stockReserveLocal: 100 },
        { id: 'sc-2', nom: tr('kitsUi.defaultKitFirstAidItem2', 'Pansements prédécoupés étanches'), quantiteCible: 20, quantiteActuelle: 20, statut: 'ok', stockReserveLocal: 30 },
        { id: 'sc-3', nom: tr('kitsUi.defaultKitFirstAidItem3', 'Spray désinfectant sans alcool'), quantiteCible: 2, quantiteActuelle: 2, statut: 'ok', stockReserveLocal: 2 },
        { id: 'sc-4', nom: tr('kitsUi.defaultKitFirstAidItem4', 'Sérum physiologique unidoses'), quantiteCible: 10, quantiteActuelle: 10, statut: 'ok', stockReserveLocal: 20 },
        { id: 'sc-5', nom: tr('kitsUi.defaultKitFirstAidItem5', 'Couverture de survie'), quantiteCible: 2, quantiteActuelle: 2, statut: 'ok', stockReserveLocal: 2 }
      ]
    },
    {
      nom: tr('kitsUi.defaultKitToolsName', "Outillage d'Urgence Live"),
      type: 'outils_live',
      emplacement: tr('kitsUi.defaultKitToolsLoc', 'Caisse Noire Régie'),
      derniereVerification: nowIso,
      verifieParNom: tr('kitsUi.defaultVerifierMaster', 'Mestre / Régisseur'),
      notes: tr('kitsUi.defaultKitToolsNotes', "Outils de secours pour accordage, cordage et petites réparations d'urgence."),
      items: [
        { id: 'ot-1', nom: tr('kitsUi.defaultKitToolsItem1', 'Rouleaux de Gaffa noir professionnel'), quantiteCible: 2, quantiteActuelle: 2, statut: 'ok', stockReserveLocal: 4 },
        { id: 'ot-2', nom: tr('kitsUi.defaultKitToolsItem2', "Clés d'accordage et de serrage tirants"), quantiteCible: 3, quantiteActuelle: 3, statut: 'ok', stockReserveLocal: 2 },
        { id: 'ot-3', nom: tr('kitsUi.defaultKitToolsItem3', 'Cordes et tirants de rechange (5m)'), quantiteCible: 2, quantiteActuelle: 2, statut: 'ok', stockReserveLocal: 3 },
        { id: 'ot-4', nom: tr('kitsUi.defaultKitToolsItem4', 'Pince multiprise & tournevis universel'), quantiteCible: 2, quantiteActuelle: 2, statut: 'ok', stockReserveLocal: 1 }
      ]
    }
  ];
}

/**
 * Gabarits neutres multi-univers par défaut (export maintenu pour rétrocompatibilité).
 */
export const DEFAULT_REGIE_KITS = buildDefaultRegieKits(null);
