/**
 * Utilitaire léger d'internationalisation et d'interpolation pour les moteurs QCM (< 35 lignes).
 * Garantit un repli propre en français lorsque la fonction `t` n'est pas fournie (tests unitaires).
 */

export function translateQuiz(rawT, key, fallback, params = null) {
  let out = typeof rawT === 'function' ? (params ? rawT(key, params) : rawT(key)) : undefined;
  if (!out || out === key) {
    out = fallback;
  }
  if (typeof out === 'string' && params && typeof params === 'object') {
    for (const [paramKey, paramVal] of Object.entries(params)) {
      if (paramVal != null) {
        out = out.replace(new RegExp(`\\{\\{?${paramKey}\\}\\}?`, 'g'), String(paramVal));
      }
    }
  }
  return out;
}
