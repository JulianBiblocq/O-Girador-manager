/**
 * Tiroir accordéon bilingue (FR / PT-BR) du Guide de mise en route (onglet 4) :
 * rapatriement local de l'historique d'une ancienne boîte mail (`.mbox`) vers le Carnet CRM.
 */

export const setupGuideTab4ArchiveAccordionItem = {
  id: 'diffusion-archive-mbox',
  badge: { fr: 'Diffusion CRM', pt: 'Difusão CRM' },
  icon: '📬',
  title: {
    fr: "Rapatrier l'historique d'une ancienne boîte mail (.mbox)",
    pt: 'Recuperar o histórico de uma caixa de e-mail antiga (.mbox)'
  },
  steps: [
    {
      fr: "1. Exportez vos échanges au format .mbox : depuis Gmail (Google Takeout ciblé sur un libellé dédié), depuis OVH / Infomaniak / Gandi / Orange / Free / SFR via Thunderbird connecté en IMAP + ImportExportTools NG, ou depuis Apple Mail (Exporter la boîte aux lettres). Sur Outlook, passez par Thunderbird en IMAP.",
      pt: '1. Exporte suas conversas em formato .mbox: no Gmail (Google Takeout filtrando um marcador dedicado), em OVH / Infomaniak / Gandi ou provedores IMAP via Thunderbird + ImportExportTools NG, ou no Apple Mail (Exportar Caixa de Correio). No Outlook, use o Thunderbird em IMAP.'
    },
    {
      fr: "2. Dans Diffusion > Carnet de contacts, ouvrez « Archives mail (.mbox) » et déposez un ou plusieurs fichiers .mbox (analyse 100 % locale dans votre navigateur). Option : exportez le condensé .json et copiez la consigne pour une analyse externe avant de réimporter le JSON enrichi.",
      pt: '2. Em Difusão > Caderno de contatos, abra « Arquivos de e-mail (.mbox) » e solte um ou mais arquivos .mbox (análise 100% local no navegador). Opcional: exporte o resumo .json e copie a instrução para uma análise externa antes de reimportar o JSON enriquecido.'
    },
    {
      fr: '3. Validez la fusion non destructive : les statuts Déjà joué / Déjà échangé, années historiques, anciens interlocuteurs et tarifs repérés complètent le carnet sans écraser les fiches existantes.',
      pt: '3. Confirme a mesclagem não destrutiva: os status Já tocou / Já trocado, anos históricos, contatos anteriores e cachês identificados completam a agenda sem apagar fichas existentes.'
    },
    {
      fr: "4. Passez par le filtre « À vérifier ⚠️ » pour valider les changements de responsables en mairie (✓) et compléter les tarifs restés dans un PDF, puis segmentez vos campagnes grâce aux attributs HISTORIQUE_RELATION et ANNEES_HISTORIQUE.",
      pt: '4. Use o filtro « A verificar ⚠️ » para confirmar trocas de responsáveis em prefeituras (✓) e preencher cachês que ficaram em PDF; depois segmente suas campanhas com os atributos HISTORIQUE_RELATION e ANNEES_HISTORIQUE.'
    }
  ],
  action: {
    id: 'go-diffusion-contacts-item',
    icon: '📥',
    type: 'navigate-tab',
    poleId: 'diffusion',
    tabId: 'diffusion-contacts',
    requiredPole: 'diffusion',
    label: {
      fr: 'Ouvrir le Carnet CRM Diffusion',
      pt: 'Abrir o Caderno CRM Difusão'
    }
  }
};
