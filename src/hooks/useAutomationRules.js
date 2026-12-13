import { useState, useEffect } from 'react';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import {
  createAutomationRule,
  updateAutomationRule,
  deleteAutomationRule,
  toggleAutomationRule
} from '../services/associationConfigService';

/**
 * Hook `useAutomationRules` :
 * - Synchronise en temps réel les règles sous `associations/{groupId}/automation_rules`
 *   (strictement gardé par `uid || isDemoMode()`).
 * - Exécute toutes les mutations CRUD via la Cloud Function callable RBAC `manageAssociationConfig`.
 */
export function useAutomationRules(groupId, user = null) {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const hasAuthSession = Boolean(user?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuthSession) {
      setRules([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const rulesRef = collection(db, 'associations', groupId, 'automation_rules');
    const q = query(rulesRef);

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetchedRules = [];
        snapshot.forEach((docSnap) => {
          fetchedRules.push({
            id: docSnap.id,
            ...docSnap.data()
          });
        });

        fetchedRules.sort((a, b) => {
          const dateA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const dateB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return dateB - dateA;
        });

        setRules(fetchedRules);
        setLoading(false);
      },
      (error) => {
        console.error('useAutomationRules - Erreur onSnapshot :', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [groupId, user?.uid]);

  const addRule = async (ruleData) => {
    if (!groupId) return;
    return createAutomationRule({ groupId, ruleData });
  };

  const updateRule = async (ruleId, ruleData) => {
    if (!groupId || !ruleId) return;
    return updateAutomationRule({ groupId, ruleId, ruleData });
  };

  const deleteRule = async (ruleId) => {
    if (!groupId || !ruleId) return;
    return deleteAutomationRule({ groupId, ruleId });
  };

  const toggleRuleActive = async (ruleId, currentIsActive) => {
    if (!groupId || !ruleId) return;
    return toggleAutomationRule({ groupId, ruleId, isActive: !currentIsActive });
  };

  return {
    rules,
    loading,
    addRule,
    updateRule,
    deleteRule,
    toggleRuleActive
  };
}
