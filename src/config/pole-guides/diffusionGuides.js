import { makeGuide } from './guideHelpers.js';

/** Guides bilingues (FR / PT-BR) du Pôle Diffusion, des prestations et du carnet de prospection (<= 135 L utiles). */
export const diffusionGuides = {
  diffusion: makeGuide({
    fr: {
      title: '🎷 Pôle Diffusion & Relations Organisateurs',
      description: 'Pilotage complet de la prospection culturelle : suivi multi-saisons des spectacles, saisie rétroactive des dates passées (date réelle ou hors Trésorerie + rattachement Agenda silencieux), signatures contrôlées avec envoi direct des PDF signés, mémoire tarifaire, carnet enrichi (CSV, Annuaires publics & Archives mail .mbox) et vagues Brevo.',
      steps: [
        'Suivez chaque demande de prestation sur la saison en cours ou passée, choisissez la date réelle de règlement (ou le mode Hors trésorerie / solde initial) et rattachez les dates passées silencieusement aux archives de l’Agenda pour vos bilans d’AG.',
        'Alimentez le carnet de prospection par saisie manuelle, import/export CSV non destructif, Annuaires publics Open Data ou via « Archives mail (.mbox) » (import local multi-fichiers sans envoi sur serveur, guide d’export messagerie intégré et passerelle condensé .json pour analyse externe).',
        'Qualifiez vos structures grâce aux voyants à 4 états, aux filtres d’antériorité (Nouveaux prospects, Déjà échangé, Déjà joué), au Mois cible récurrent (01–12), au filtre « À vérifier ⚠️ » (changements de responsables en mairie, bouton ✓) et au blocage Ne pas relancer.',
        'Cochez vos contacts, cliquez sur « Préparer l’envoi » pour découper vos tranches (Mar–Jeu ou Lun–Ven) avec alerte de Mois cible et cumul quotidien ; les attributs Brevo HISTORIQUE_RELATION et ANNEES_HISTORIQUE adaptent vos présentations selon la relation existante.',
        'Préparez vos devis, contrats et factures grâce au bandeau Mémoire tarifaire, demandez la signature de la Présidence ou de la Trésorerie, puis téléchargez ou envoyez directement les PDF signés depuis la fiche du dossier (suivi isolé par pièce).'
      ]
    },
    pt: {
      title: '🎷 Polo Difusão & Contratação de Shows',
      description: 'Gestão completa da prospecção cultural: acompanhamento multitemporada de apresentações, registro retroativo de datas passadas (data real ou fora da Tesouraria + vínculo silencioso na Programação), assinaturas controladas com envio direto dos PDFs assinados, memória de cachês, caderno enriquecido (CSV, Diretórios públicos e Arquivos de e-mail .mbox) e ondas Brevo.',
      steps: [
        'Acompanhe cada proposta na temporada atual ou em temporadas passadas, escolha a data real de pagamento (ou o modo Fora da tesouraria / saldo inicial) e vincule datas passadas silenciosamente aos arquivos da Programação para os relatórios da assembleia.',
        'Alimente o caderno de prospecção manualmente, por importação/exportação CSV não destrutiva, pelos Diretórios públicos de Dados Abertos ou por « Arquivos de e-mail (.mbox) » (análise local de vários arquivos sem envio para servidor, guia integrado de exportação de e-mail e resumo .json para análise externa).',
        'Qualifique cada instituição com indicadores de 4 estados, filtros de anterioridade (Novos prospects, Já trocado, Já tocou), Mês-alvo recorrente (01–12), filtro « A verificar ⚠️ » (trocas de responsáveis em prefeituras, botão ✓) e bloqueio Não retornar.',
        'Marque seus contatos, clique em « Preparar envio » para dividir os lotes (Ter–Qui ou Seg–Sex) com alerta de Mês-alvo e volume diário; os atributos Brevo HISTORIQUE_RELATION e ANNEES_HISTORIQUE adaptam as mensagens conforme o relacionamento prévio.',
        'Prepare orçamentos, contratos e faturas com o aviso Memória de cachês, solicite a assinatura da Presidência ou Tesouraria e baixe ou envie diretamente os PDFs assinados pela ficha da proposta (acompanhamento isolado por documento).'
      ]
    }
  }),
  'gigs-pipeline': makeGuide({
    fr: {
      title: '📊 Suivi des prestations (Kanban, Devis) & Carnet de prospection',
      description: 'Espace unifié regroupant le tableau Kanban filtré par saison, le rattrapage de dates passées, le suivi des signatures contrôlées (devis/contrats/factures) et le carnet de prospection des diffuseurs.',
      steps: [
        'Basculez librement entre le Suivi des prestations et le Carnet de contacts.',
        'Filtrez par saison (« Saison en cours & à venir » par défaut, saison courante seule, saisons précédentes ou historique complet) pour garder les chiffres clés lisibles.',
        'Créez un dossier récent ou passé : la Mémoire tarifaire affiche le dernier tarif connu. Pour une prestation déjà jouée, renseignez les numéros externes, la date réelle de règlement (ou « Hors trésorerie / solde initial »), l’ajout au Carnet et le rattachement silencieux à l’Agenda.',
        'Faites progresser vos dossiers sur le Kanban et gérez devis, contrats et factures : demandez la signature de la Présidence ou de la Trésorerie, puis téléchargez ou envoyez directement les PDF signés depuis la fiche du dossier (suivi isolé par pièce). Le passage au contrat confirmé affiche la coche ✓ sur la prestation dans l’Agenda et propose d’alerter la troupe en un clic.'
      ]
    },
    pt: {
      title: '📊 Acompanhamento de apresentações (Kanban, Orçamentos) & Caderno de prospecção',
      description: 'Espaço unificado reunindo o quadro Kanban filtrado por temporada, o registro retroativo de datas passadas, o acompanhamento de assinaturas controladas (orçamentos/contratos/faturas) e o caderno de prospecção de contratantes.',
      steps: [
        'Alterne livremente entre o Acompanhamento de apresentações e o Caderno de contatos.',
        'Filtre por temporada (« Temporada atual e próximas » por padrão, temporada atual, temporadas anteriores ou histórico completo) para manter os indicadores claros.',
        'Crie uma proposta atual ou passada: a Memória de cachês exibe o último valor conhecido. Para apresentações já realizadas, informe referências externas, data real de pagamento (ou « Fora da tesouraria / saldo inicial »), adição ao Caderno e vínculo silencioso na Programação.',
        'Avance cada proposta no quadro Kanban e gerencie orçamentos, contratos e faturas: solicite a assinatura da Presidência ou Tesouraria e baixe ou envie diretamente os PDFs assinados pela ficha da proposta (acompanhamento isolado por documento). Ao confirmar o contrato, a apresentação exibe o visto ✓ na Programação e oferece avisar a trupe em um clique.'
      ]
    },
    targets: ['gigs-crm-tabs', 'gigs-season-filter', 'gigs-add-button', 'gigs-kanban-board']
  }),
  'diffusion-contacts': makeGuide({
    fr: {
      title: '📇 Carnet de prospection, Archives mail (.mbox), Vagues Brevo & Relances',
      description: 'Répertoire qualifié des programmateurs, festivals, mairies et partenaires culturels avec historique relationnel, import local d’archives mail (.mbox), filtres de vérification, planification par tranches et suivi Brevo.',
      steps: [
        'Import / Export : alimentez le carnet via CSV non destructif, Annuaires publics Open Data ou « Archives mail (.mbox) » (import local multi-fichiers depuis Gmail Takeout, Thunderbird IMAP OVH ou Apple Mail, guide intégré et passerelle condensé .json).',
        'Ajout manuel : créez une fiche qualifiée avec relation antérieure, années de jeu, dernier tarif et mois cible.',
        'Filtres & « À vérifier ⚠️ » : distinguez Nouveaux prospects, Déjà échangé et Déjà joué, puis arbitrez les changements de responsables en mairie (permutation vers le contact principal, bouton ✓) et les tarifs à compléter.',
        'Voyants & Vagues Brevo : cliquez sur le voyant (Non contacté → 1er contact → 2e relance → Intéressé N+1), cochez vos contacts puis cliquez sur « Préparer l’envoi » pour découper les tranches quotidiennes (attributs HISTORIQUE_RELATION et ANNEES_HISTORIQUE inclus).',
        'Suivi & Relances : consultez le bandeau récapitulatif, « Actualiser les envois & stats » (synchro quotidienne à 07h30), « Réglages relances » et « Relances prêtes » en 1 clic.'
      ]
    },
    pt: {
      title: '📇 Caderno de prospecção, Arquivos (.mbox), Ondas Brevo & Retornos',
      description: 'Cadastro qualificado de curadores, festivais, prefeituras e parceiros culturais com histórico de relacionamento, importação local de arquivos de e-mail (.mbox), filtros de revisão, agendamento em lotes e acompanhamento Brevo.',
      steps: [
        'Importar / Exportar: alimente o caderno por CSV não destrutivo, Diretórios públicos ou « Arquivos de e-mail (.mbox) » (importação local de vários arquivos via Gmail Takeout, Thunderbird IMAP OVH ou Apple Mail, guia integrado e resumo .json).',
        'Cadastro manual: crie uma ficha qualificada com histórico da relação, anos de atuação, último cachê e mês-alvo.',
        'Filtros e « A verificar ⚠️ »: separe Novos prospects, Já trocado e Já tocou, depois revise trocas de responsáveis em prefeituras (promoção para contato principal, botão ✓) e cachês pendentes.',
        'Indicadores e Ondas Brevo: clique no indicador (Não contatado → 1º contato → 2º retorno → Interessado N+1), marque seus contatos e clique em « Preparar envio » para dividir os lotes diários (atributos HISTORIQUE_RELATION e ANNEES_HISTORIQUE incluídos).',
        'Acompanhamento e Retornos: confira o painel resumido, « Atualizar envios e estatísticas » (sincronização diária às 07h30), « Ajustes de retorno » e « Retornos prontos » em 1 clique.'
      ]
    },
    targets: ['contacts-io-actions', 'contacts-add-button', 'contacts-filter-bar', 'contacts-table', 'contacts-analytics-strip']
  })
};
