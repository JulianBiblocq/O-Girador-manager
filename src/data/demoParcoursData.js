/**
 * Parcours pédagogiques initiaux pour le Mode Démo (extrait de `demoData.js`).
 */

export function buildDemoParcoursData(demoGroupId) {
  return [
    {
      id: `demo_mestre_nachuva_${demoGroupId}`,
      groupId: demoGroupId,
      userId: 'demo_mestre_nachuva',
      evaluations: {
        demo_doc_toada_ria_do_norte: 'referent',
        demo_doc_toada_estrela_brilhante: 'referent',
        demo_doc_tuto_tension_cordages: 'referent',
        demo_doc_culture_iemanja: 'referent'
      },
      revisionsDemandees: {}
    },
    {
      id: demoGroupId,
      groupId: demoGroupId,
      userId: 'demo_mestre_nachuva',
      evaluations: {
        demo_doc_toada_ria_do_norte: 'referent',
        demo_doc_toada_estrela_brilhante: 'referent',
        demo_doc_tuto_tension_cordages: 'referent',
        demo_doc_culture_iemanja: 'referent'
      },
      revisionsDemandees: {}
    },
    {
      id: `demo_user_malo_kergourlay_${demoGroupId}`,
      groupId: demoGroupId,
      userId: 'demo_user_malo_kergourlay',
      evaluations: { demo_doc_toada_ria_do_norte: 'alaise', demo_doc_tuto_tension_cordages: 'alaise' },
      revisionsDemandees: {}
    },
    {
      id: `demo_user_rozenn_leguen_${demoGroupId}`,
      groupId: demoGroupId,
      userId: 'demo_user_rozenn_leguen',
      evaluations: { demo_doc_toada_estrela_brilhante: 'alaise', demo_doc_culture_iemanja: 'referent' },
      revisionsDemandees: {}
    },
    {
      id: `demo_user_yann_bento_${demoGroupId}`,
      groupId: demoGroupId,
      userId: 'demo_user_yann_bento',
      evaluations: { demo_doc_toada_ria_do_norte: 'pratique' },
      revisionsDemandees: {}
    }
  ];
}
