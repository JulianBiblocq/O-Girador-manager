import { useState, useEffect, useCallback } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { useTenantContext } from '../context/TenantContext';
import { useTranslation } from '../components/LanguageContext';
import {
  formatCurrencyAmount,
  getCurrencySymbol,
  resolveCurrencyCode
} from '../utils/treasuryMathUtils';

// Cache léger par groupId pour éviter tout clignotement de devise entre onglets
const currencyCacheByGroup = new Map();

/**
 * Résout en temps réel la devise active de l'association (`EUR`, `BRL`, ...)
 * et fournit un formateur monétaire adapté à la langue courante (`fr-FR` | `pt-BR`).
 *
 * @param {string|null} [groupId] Identifiant optionnel du groupe (repli sur TenantContext)
 * @param {string|null} [explicitCurrency] Code devise prioritaire si déjà connu
 * @returns {{ currency: string, symbol: string, formatAmount: (amount: number|string, opts?: Object) => string }}
 */
export function useAssociationCurrency(groupId = null, explicitCurrency = null) {
  const { groupId: tenantGroupId } = useTenantContext();
  const { locale } = useTranslation();
  const effectiveGroupId = String(groupId || tenantGroupId || '').trim();

  const [resolvedCurrency, setResolvedCurrency] = useState(() => {
    if (explicitCurrency) return resolveCurrencyCode(explicitCurrency);
    if (effectiveGroupId && currencyCacheByGroup.has(effectiveGroupId)) {
      return currencyCacheByGroup.get(effectiveGroupId);
    }
    return 'EUR';
  });

  useEffect(() => {
    if (explicitCurrency) {
      setResolvedCurrency(resolveCurrencyCode(explicitCurrency));
      return undefined;
    }
    if (!effectiveGroupId || (!auth?.currentUser?.uid && !isDemoMode())) {
      return undefined;
    }
    const assocRef = doc(db, 'associations', effectiveGroupId);
    const unsubscribe = onSnapshot(
      assocRef,
      (docSnap) => {
        if (!docSnap.exists()) return;
        const code = resolveCurrencyCode(docSnap.data());
        currencyCacheByGroup.set(effectiveGroupId, code);
        setResolvedCurrency(code);
      },
      () => {
        // Repli silencieux sur la devise en cache ou EUR en cas d'indisponibilité réseau
      }
    );
    return () => unsubscribe();
  }, [effectiveGroupId, explicitCurrency]);

  const currency = explicitCurrency ? resolveCurrencyCode(explicitCurrency) : resolvedCurrency;
  const symbol = getCurrencySymbol(currency);

  const formatAmount = useCallback(
    (amount, options = {}) => formatCurrencyAmount(amount, { currency, locale, ...options }),
    [currency, locale]
  );

  return { currency, symbol, formatAmount };
}

export default useAssociationCurrency;
