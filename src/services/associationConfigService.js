/**
 * Service client centralisé du Lot 9.1 pour toutes les mutations RBAC du Pôle Configuration
 * et des règles d'automatisation via la Cloud Function callable `manageAssociationConfig`.
 */

import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase.js';

/** Exécute une action sur la callable `manageAssociationConfig` (invoker injectable en test). */
export async function callManageAssociationConfig(payload, customInvoker = null) {
  if (typeof customInvoker === 'function') {
    const res = await customInvoker(payload);
    return res?.data !== undefined ? res.data : res;
  }
  const callable = httpsCallable(functions, 'manageAssociationConfig');
  const res = await callable(payload);
  return res?.data || {};
}

/** Sauvegarde une section scopée de Configuration (`config-identity`, `config-profile`, `config-agenda`, `config-comms`, `config-modules`, `config-security`). */
export const saveAssociationConfigSection = (
  {
    groupId,
    section,
    assocPatch = null,
    credentialsPatch = null,
    migrateCategories = false,
    renameMap = null
  },
  invoker
) =>
  callManageAssociationConfig(
    {
      action: 'save_config_section',
      groupId,
      section,
      assocPatch,
      credentialsPatch,
      migrateCategories: Boolean(migrateCategories),
      renameMap
    },
    invoker
  );

/** Crée une règle d'automatisation sous `associations/{groupId}/automation_rules`. */
export const createAutomationRule = ({ groupId, ruleData }, invoker) =>
  callManageAssociationConfig(
    { action: 'create_automation_rule', groupId, ruleData },
    invoker
  );

/** Met à jour une règle d'automatisation existante. */
export const updateAutomationRule = ({ groupId, ruleId, ruleData }, invoker) =>
  callManageAssociationConfig(
    { action: 'update_automation_rule', groupId, ruleId, ruleData },
    invoker
  );

/** Supprime une règle d'automatisation existante. */
export const deleteAutomationRule = ({ groupId, ruleId }, invoker) =>
  callManageAssociationConfig(
    { action: 'delete_automation_rule', groupId, ruleId },
    invoker
  );

/** Bascule l'état actif/inactif (`isActive`) d'une règle d'automatisation. */
export const toggleAutomationRule = ({ groupId, ruleId, isActive }, invoker) =>
  callManageAssociationConfig(
    { action: 'toggle_automation_rule', groupId, ruleId, isActive },
    invoker
  );
