/**
 * Modèles standards d'ordre du jour multi-associatifs et bilingues (FR / PT-BR).
 * Extrait de `ImportAgendaModal.jsx` (protocole anti-monolithe & ouverture multi-univers).
 */

export function buildDefaultAgendaTemplates(t) {
  return [
    {
      id: 'tpl_ag_rentree',
      titre: `🎓 ${t('lot2.importAgenda.tplAgTitle')}`,
      categorie: t('lot2.importAgenda.tplAgCat'),
      description: t('lot2.importAgenda.tplAgDesc'),
      points: [
        t('lot2.importAgenda.tplAgP1'),
        t('lot2.importAgenda.tplAgP2'),
        t('lot2.importAgenda.tplAgP3'),
        t('lot2.importAgenda.tplAgP4'),
        t('lot2.importAgenda.tplAgP5'),
        t('lot2.importAgenda.tplAgP6')
      ]
    },
    {
      id: 'tpl_reunion_bureau',
      titre: `💼 ${t('lot2.importAgenda.tplBoardTitle')}`,
      categorie: t('lot2.importAgenda.tplBoardCat'),
      description: t('lot2.importAgenda.tplBoardDesc'),
      points: [
        t('lot2.importAgenda.tplBoardP1'),
        t('lot2.importAgenda.tplBoardP2'),
        t('lot2.importAgenda.tplBoardP3'),
        t('lot2.importAgenda.tplBoardP4'),
        t('lot2.importAgenda.tplBoardP5')
      ]
    },
    {
      id: 'tpl_commission_logistique',
      titre: `🚚 ${t('lot2.importAgenda.tplLogTitle')}`,
      categorie: t('lot2.importAgenda.tplLogCat'),
      description: t('lot2.importAgenda.tplLogDesc'),
      points: [
        t('lot2.importAgenda.tplLogP1'),
        t('lot2.importAgenda.tplLogP2'),
        t('lot2.importAgenda.tplLogP3'),
        t('lot2.importAgenda.tplLogP4')
      ]
    },
    {
      id: 'tpl_direction_activites',
      titre: `🧭 ${t('lot2.importAgenda.tplActivityTitle')}`,
      categorie: t('lot2.importAgenda.tplActivityCat'),
      description: t('lot2.importAgenda.tplActivityDesc'),
      points: [
        t('lot2.importAgenda.tplActivityP1'),
        t('lot2.importAgenda.tplActivityP2'),
        t('lot2.importAgenda.tplActivityP3'),
        t('lot2.importAgenda.tplActivityP4')
      ]
    }
  ];
}
