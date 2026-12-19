/**
 * Classes CSS sémantiques partagées par les formulaires et modales du Pôle Diffusion
 * (variables de thème `--theme-*` / `--cordel-*` : aucune couleur hexadécimale ni `bg-white` figés).
 */

export const DIFFUSION_INPUT_CLASS =
  'w-full text-xs px-3 py-1.5 border border-stone-300 rounded bg-[var(--theme-input-bg)] text-[var(--encre-noire)] disabled:opacity-60';

export const DIFFUSION_LABEL_CLASS = 'text-[10px] font-bold uppercase text-stone-700';

export const DIFFUSION_PANEL_CLASS = 'p-3 bg-cordel-card-bg border border-stone-200 rounded-lg';

/** Types de structures du carnet CRM (valeurs historiques conservées, libellés résolus via `diffusion.crm.types.*`). */
export const DIFFUSION_CONTACT_TYPES = ['Festival', 'Carnaval', 'Mairie', 'Salle', 'Prive', 'Autre'];

/** Codes canoniques des mois cibles récurrents (`'01'`..`'12'`). */
export const DIFFUSION_MONTH_CODES = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

/** Clés des filtres rapides du carnet CRM Diffusion. */
export const PROSPECT_QUICK_FILTERS = [
  'all',
  'nouveaux',
  'deja_echange',
  'deja_joue',
  'a_verifier',
  'due_this_month',
  'scheduled',
  'relances_dues',
  'direct_only',
  'interested_n1',
  'blocked'
];

/** Classes CSS actives (charte Cordel) des pastilles de filtres rapides CRM. */
export const QUICK_FILTER_ACTIVE_CLASSES = {
  all: 'bg-[var(--encre-noire)] text-white border-[var(--encre-noire)]',
  nouveaux: 'bg-[var(--encre-noire)] text-white border-[var(--encre-noire)]',
  deja_echange: 'bg-[var(--color-cordel-ocre)] text-white border-[var(--color-cordel-ocre)]',
  deja_joue: 'bg-[var(--color-cordel-vert)] text-white border-[var(--color-cordel-vert)]',
  booked: 'bg-[var(--color-cordel-vert)] text-white border-[var(--color-cordel-vert)]',
  a_verifier: 'bg-[var(--color-cordel-ocre)] text-white border-[var(--color-cordel-ocre)]',
  due_this_month: 'bg-[var(--color-cordel-ocre)] text-white border-[var(--color-cordel-ocre)]',
  scheduled: 'bg-[var(--color-cordel-ocre)] text-white border-[var(--color-cordel-ocre)]',
  relances_dues: 'bg-[var(--color-cordel-ocre)] text-white border-[var(--color-cordel-ocre)]',
  direct_only: 'bg-[var(--color-cordel-vert)] text-white border-[var(--color-cordel-vert)]',
  interested_n1: 'bg-[var(--color-cordel-vert)] text-white border-[var(--color-cordel-vert)]',
  blocked: 'bg-[var(--color-cordel-rouge)] text-white border-[var(--color-cordel-rouge)]'
};

/** Styles Cordel (variables CSS uniquement, zéro hexadécimal en dur) des 4 états du voyant `statut_prospection`. */
export const PROSPECT_STATUS_UI = {
  non_contacte: {
    dot: 'bg-stone-400',
    badge: 'bg-stone-100 text-stone-700 border-stone-300'
  },
  contact_1: {
    dot: 'bg-[var(--color-cordel-ocre)]',
    badge: 'bg-amber-50 text-[var(--color-cordel-ocre)] border-[var(--color-cordel-ocre)]'
  },
  relance_2: {
    dot: 'bg-[var(--color-cordel-rouge)]',
    badge: 'bg-red-50 text-[var(--color-cordel-rouge)] border-[var(--color-cordel-rouge)]'
  },
  interesse_n1: {
    dot: 'bg-[var(--color-cordel-vert)]',
    badge: 'bg-emerald-50 text-[var(--color-cordel-vert)] border-[var(--color-cordel-vert)]'
  }
};
