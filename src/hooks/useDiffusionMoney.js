/**
 * Formatage monétaire du Pôle Diffusion piloté par la devise de l'association (`EUR` par défaut, `BRL`, ...)
 * et par la langue active (FR / PT-BR).
 */

import { formatCurrencyAmount, getCurrencySymbol, resolveCurrencyCode } from '../utils/treasuryMathUtils';
import { useTranslation } from './useTranslation';

/**
 * @param {Object} [associationSettings] Paramètres de l'association (`currency` ou `devise`)
 * @returns {{ currency: string, symbol: string, format: (amount: number|string) => string }}
 */
export function useDiffusionMoney(associationSettings) {
  const { locale } = useTranslation();
  const currency = resolveCurrencyCode(associationSettings || 'EUR');
  return {
    currency,
    symbol: getCurrencySymbol(currency),
    format: (amount) => formatCurrencyAmount(amount, { currency, locale })
  };
}

export default useDiffusionMoney;
