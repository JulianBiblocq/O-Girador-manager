/**
 * Primitives pures de calcul monétaire en centimes entiers, dates ISO sûres
 * et qualification des statuts d'exonération / facturation.
 */

/**
 * Analyse une valeur numérique (supporte virgule française) et retourne un flottant sûr.
 *
 * @param {number|string|null|undefined} value Valeur brute
 * @returns {number} Nombre fini ou 0
 */
export function parseAmountFloat(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === 'string') {
    const parsed = parseFloat(value.replace(/\s+/g, '').replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/**
 * Convertit un montant en euros vers un entier en centimes (élimine les erreurs flottantes IEEE-754).
 *
 * @param {number|string|null|undefined} amountEur Montant en euros
 * @returns {number} Montant exact en centimes entiers
 */
export function toCents(amountEur) {
  return Math.round(parseAmountFloat(amountEur) * 100);
}

/**
 * Convertit un total en centimes entiers vers un montant en euros arrondi à 2 décimales.
 *
 * @param {number} cents Total en centimes
 * @returns {number} Montant exact en euros
 */
export function fromCents(cents) {
  return Math.round(Number(cents) || 0) / 100;
}

/**
 * Résout le code devise ISO-4217 configuré sur l'association (`EUR` par défaut, supporte `BRL`, etc.).
 *
 * @param {Object|string|null|undefined} settingsOrCode Paramètres d'association ou code devise direct
 * @returns {string} Code devise normalisé en majuscules (`EUR`, `BRL`, ...)
 */
export function resolveCurrencyCode(settingsOrCode) {
  const raw = typeof settingsOrCode === 'string'
    ? settingsOrCode
    : (settingsOrCode?.currency || settingsOrCode?.devise || settingsOrCode?.publicTheme?.currency || 'EUR');
  const clean = String(raw || 'EUR').trim().toUpperCase();
  return clean || 'EUR';
}

/**
 * Retourne le symbole monétaire lisible associé à une devise (`€`, `R$`, etc.).
 *
 * @param {Object|string|null|undefined} settingsOrCode Paramètres d'association ou code devise
 * @returns {string} Symbole monétaire
 */
export function getCurrencySymbol(settingsOrCode) {
  const code = resolveCurrencyCode(settingsOrCode);
  if (code === 'BRL') return 'R$';
  if (code === 'EUR') return '€';
  if (code === 'USD') return '$';
  if (code === 'GBP') return '£';
  return code;
}

/**
 * Formate un montant numérique selon la devise active (`EUR` / `BRL`) et la locale adaptée.
 *
 * @param {number|string} amount Montant numérique
 * @param {Object} [options={}] Options de formatage
 * @param {Object|string} [options.currency='EUR'] Code devise ou objet `associationSettings`
 * @param {string} [options.locale] Locale (`fr`, `pt`, `fr-FR`, `pt-BR`)
 * @param {boolean} [options.signed=false] Préfixe `+` pour les montants positifs ou nuls
 * @returns {string} Montant formaté (ex. `1 250,00 €` ou `R$ 1.250,00`)
 */
export function formatCurrencyAmount(amount, { currency = 'EUR', locale = '', signed = false } = {}) {
  const code = resolveCurrencyCode(currency);
  const safeVal = fromCents(toCents(amount));
  const intlLocale = locale
    ? (String(locale).toLowerCase().startsWith('pt') ? 'pt-BR' : 'fr-FR')
    : (code === 'BRL' ? 'pt-BR' : 'fr-FR');
  const signPrefix = signed && safeVal >= 0 ? '+' : (safeVal < 0 ? '-' : '');
  const formattedAbs = Math.abs(safeVal).toLocaleString(intlLocale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const symbol = getCurrencySymbol(code);
  return code === 'BRL' ? `${signPrefix}${symbol} ${formattedAbs}` : `${signPrefix}${formattedAbs} ${symbol}`;
}

/**
 * Normalise une chaîne textuelle (minuscules, sans accents, trimée) pour rapprochements comptables.
 *
 * @param {string} text Texte brut
 * @returns {string} Clé comparable
 */
export function normalizeTextKey(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Convertit de façon résiliente un Timestamp Firestore, objet { seconds }, Date ou chaîne ISO
 * en chaîne calendaire `YYYY-MM-DD` sans jamais lever de TypeError.
 *
 * @param {*} value Valeur date brute
 * @returns {string} Date ISO `YYYY-MM-DD` ou chaîne vide
 */
export function toIsoDateString(value) {
  if (!value) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10);
  }
  if (typeof value.toDate === 'function') {
    const d = value.toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : '';
  }
  if (typeof value.seconds === 'number' && Number.isFinite(value.seconds)) {
    const d = new Date(value.seconds * 1000);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
  }
  return '';
}

/**
 * Détermine la date comptable effective `YYYY-MM-DD` d'une transaction (avec secours sur libellé).
 *
 * @param {Object} tx Document transaction Firestore
 * @returns {string} Date `YYYY-MM-DD` ou chaîne vide
 */
export function getEffectiveTxDateStr(tx) {
  if (!tx) return '';
  const direct = toIsoDateString(tx.date) || toIsoDateString(tx.createdAt);
  if (direct) return direct;
  const label = String(tx.libelle || tx.description || '');
  const match = label.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : '';
}

/**
 * Indique si un adhérent est exonéré de cotisation (jamais comptabilisé en recette).
 *
 * @param {Object} member Profil adhérent
 * @returns {boolean} true si exonéré
 */
export function isMemberExempted(member) {
  if (!member) return false;
  const status = String(member.paymentStatus || '').toLowerCase();
  const cotStatut = String(member.cotisation?.statut || '').toLowerCase();
  return Boolean(
    status === 'exempted' ||
    status === 'exonere' ||
    member.isCotisationExoneree === true ||
    cotStatut === 'exonere' ||
    cotStatut === 'exempted'
  );
}

/**
 * Vérifie si un document de facturation (devis/facture) est comptabilisable
 * (exclut les brouillons, refus et annulations).
 *
 * @param {Object} invoice Document de la collection `invoices`
 * @returns {boolean} true si le document doit être inclus
 */
export function isInvoiceBillable(invoice) {
  if (!invoice) return false;
  const status = normalizeTextKey(invoice.statut || invoice.status || '');
  return !['brouillon', 'draft', 'annule', 'annulee', 'cancelled', 'refuse', 'refusee'].includes(status);
}

/**
 * Normalise la structure de retour de `calculateGlobalBalance` pour `TreasuryDashboard`.
 *
 * @param {Object|null} balanceResult Résultat brut du moteur comptable
 * @returns {Object} Totaux et ventilation garantis numériques
 */
export function normalizeDashboardBalance(balanceResult) {
  const safe = balanceResult && typeof balanceResult === 'object' ? balanceResult : {};
  const rec = safe.categoriesBreakdown?.recette || {};
  const dep = safe.categoriesBreakdown?.depense || {};
  return {
    totalRecettes: Number(safe.totalRecettes) || 0,
    totalDepenses: Number(safe.totalDepenses) || 0,
    solde: Number(safe.solde) || 0,
    engagementsAVenir: Number(safe.engagementsAVenir) || 0,
    categoriesBreakdown: {
      recette: {
        'Cotisations': Number(rec['Cotisations']) || 0,
        'Événements': Number(rec['Événements']) || 0,
        'Opérations Diverses': Number(rec['Opérations Diverses']) || 0,
        ...rec
      },
      depense: {
        'Événements': Number(dep['Événements']) || 0,
        'Frais Kilométriques': Number(dep['Frais Kilométriques']) || 0,
        'Opérations Diverses': Number(dep['Opérations Diverses']) || 0,
        ...dep
      }
    }
  };
}
