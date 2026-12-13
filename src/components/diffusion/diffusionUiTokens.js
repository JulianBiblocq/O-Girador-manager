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
