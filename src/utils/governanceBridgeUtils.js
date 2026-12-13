/**
 * Résolution centralisée des droits consultatifs (lecture seule) des ponts Gouvernance.
 * Un membre disposant uniquement du droit `gouvernance` (ex. badge CA pur)
 * accède en lecture seule à `ca-finances` et `ca-prestations`, tandis qu'un cumul
 * `CA + Trésorier` ou `CA + Diffusion` conserve ses droits d'écriture complets.
 */

/**
 * Calcule les droits effectifs du pont Gouvernance -> Synthèse Financière (`ca-finances`).
 */
export function resolveCaFinancesAccess({ hasAccessTresorerie = false, hasAccessGouvernance = false } = {}) {
  const canWrite = Boolean(hasAccessTresorerie);
  const readOnly = !canWrite;
  const canMount = canWrite || Boolean(hasAccessGouvernance);
  return {
    canMount,
    canWrite,
    hasAccessTresorerie: canWrite,
    readOnly
  };
}

/**
 * Calcule les droits effectifs du pont Gouvernance -> Dates & Engagements (`ca-prestations`).
 */
export function resolveCaPrestationsAccess({ hasAccessDiffusion = false, hasAccessGouvernance = false } = {}) {
  const canWrite = Boolean(hasAccessDiffusion);
  const readOnly = !canWrite;
  const canMount = canWrite || Boolean(hasAccessGouvernance);
  return {
    canMount,
    canWrite,
    hasAccessDiffusion: canWrite,
    readOnly
  };
}
