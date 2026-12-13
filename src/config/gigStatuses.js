/**
 * Étapes canoniques du pipeline Diffusion (source unique pour le Kanban, le tableau, le formulaire et les filtres).
 * Les libellés sont résolus via `t(statut.labelKey)` afin de rester bilingues FR / PT-BR.
 */
export const GIG_STATUSES = [
  { id: '1_demande', labelKey: 'diffusion.status.demande', color: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  { id: '3_devis', labelKey: 'diffusion.status.devis', color: 'bg-orange-100 text-orange-900 border-orange-300' },
  { id: '2_option', labelKey: 'diffusion.status.option', color: 'bg-amber-100 text-amber-900 border-amber-300' },
  { id: '4_contrat', labelKey: 'diffusion.status.contrat', color: 'bg-purple-100 text-purple-900 border-purple-300' },
  { id: '5_facture', labelKey: 'diffusion.status.facture', color: 'bg-blue-100 text-blue-900 border-blue-300' },
  { id: '6_paye', labelKey: 'diffusion.status.paye', color: 'bg-green-600 text-white border-green-700' },
  { id: '7_annule', labelKey: 'diffusion.status.annule', color: 'bg-stone-200 text-stone-700 border-stone-300' }
];
