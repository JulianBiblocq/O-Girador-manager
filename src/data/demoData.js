/**
 * Façade rétrocompatible des données initiales du Mode Démo (« Maracatu Na Chuva »).
 * Délègue intégralement la construction modulaire à `src/demo/seeds/index.js`
 * (sortie complète de dette legacy : 2045 L utiles → < 15 L utiles).
 */

export {
  DEMO_GROUP_ID,
  createDemoTimestamp,
  buildCompleteDemoSeed,
  INITIAL_DEMO_DATA
} from '../demo/seeds/index.js';
