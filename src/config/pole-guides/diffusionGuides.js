import { makeGuide } from './guideHelpers.js';

/** Guides bilingues (FR / PT-BR) du Pôle Diffusion, des prestations et du carnet CRM (<= 145 L utiles). */
export const diffusionGuides = {
  diffusion: makeGuide({
    fr: {
      title: '🎷 Pôle Diffusion & Relations Organisateurs',
      description: 'Pilotage complet de la prospection culturelle : suivi des opportunités de spectacles, signature contrôlée des devis/contrats/factures, carnet CRM enrichi (CSV & Annuaires publics), vagues d’envoi progressives et suivi Brevo.',
      steps: [
        'Suivez chaque demande de prestation de la prise de contact jusqu’au concert réglé et convertissez les options confirmées vers l’Agenda.',
        'Alimentez le carnet CRM par saisie manuelle, import/export CSV non destructif (avec gabarit) ou depuis les Annuaires publics Open Data (mairies et festivals par département avec dédoublonnage).',
        'Qualifiez vos structures grâce aux voyants à 4 états, au Contact direct, au Mois cible récurrent (01–12), au croisement automatique avec le suivi des prestations et au blocage Ne pas relancer.',
        'Planifiez des envois par tranches (ex. 20 contacts/j sur jours ouvrables Mar–Jeu ou Lun–Ven) avec garde-fou du mois cible, suivez les stats indicatives Brevo (actualisation auto quotidienne et manuelle, blocage auto des désinscrits/rebonds) et préparez les Relances prêtes en 1 clic.',
        'Préparez vos devis, contrats et factures : contrôlez l’aperçu PDF puis cliquez sur « Demander la signature » pour notifier la Présidence ou la Trésorerie (validation en 1 clic ou demande de correction, export PDF vierge disponible pour signature papier ; le signataire officiel peut signer et produire/envoyer le PDF directement depuis sa session).'
      ]
    },
    pt: {
      title: '🎷 Polo Difusão & Contratação de Shows',
      description: 'Gestão completa da prospecção cultural: acompanhamento de propostas de apresentações, assinatura controlada de orçamentos/contratos/faturas, carteira CRM (CSV e Diretórios públicos), ondas de envio progressivas e acompanhamento Brevo.',
      steps: [
        'Acompanhe cada proposta de show desde o primeiro contato até o cachê quitado e converta datas confirmadas diretamente para a Programação.',
        'Alimente a carteira CRM por cadastro manual, importação/exportação CSV não destrutiva (com modelo) ou pelos Diretórios públicos de Dados Abertos (prefeituras e festivais por departamento com remoção de duplicidades).',
        'Qualifique cada instituição com indicadores de 4 estados, Contato direto, Mês-alvo recorrente (01–12), cruzamento automático com as propostas ativas e bloqueio Não contatar novamente.',
        'Agende envios em lotes (ex.: 20 contatos/dia em dias úteis Ter–Qui ou Seg–Sex) com alerta de mês-alvo, acompanhe as estatísticas indicativas do Brevo (atualização diária automática e manual, bloqueio automático de descadastrados e rejeições) e prepare os Retornos prontos em 1 clique.',
        'Prepare orçamentos, contratos e faturas: confira a prévia em PDF e clique em « Solicitar assinatura » para notificar Presidência ou Tesouraria (validação em 1 clique ou pedido de correção, mantendo disponível o PDF em branco para assinatura em papel; quem assina oficialmente pode assinar e emitir/enviar o PDF diretamente na própria sessão).'
      ]
    }
  }),
  'gigs-pipeline': makeGuide({
    fr: {
      title: '📊 Prestations (Kanban, Devis) & Contacts CRM',
      description: 'Espace unifié regroupant le pipeline Kanban des engagements, le circuit de signature contrôlée des devis/contrats/factures et le carnet relationnel des diffuseurs.',
      steps: [
        'Basculez entre le suivi des Prestations et le Carnet de Contacts CRM des programmateurs.',
        'Créez un nouveau dossier d’engagement avec cachet visé, effectif requis et date de relance.',
        'Faites progresser vos dossiers sur le Kanban et gérez devis, contrats et factures : vérifiez l’aperçu PDF puis cliquez sur « Demander la signature » (notification sur l’Accueil et la cloche de la Présidence ou Trésorerie pour validation en 1 clic ou demande de correction, PDF vierge disponible pour signature papier ; le signataire officiel peut apposer sa signature et produire/envoyer le PDF directement depuis sa session).'
      ]
    },
    pt: {
      title: '📊 Apresentações (Kanban, Orçamentos) & Contatos CRM',
      description: 'Espaço unificado reunindo o quadro Kanban de propostas, o circuito de assinatura controlada de orçamentos/contratos/faturas e o cadastro CRM de contratantes.',
      steps: [
        'Alterne entre o acompanhamento de Apresentações e a Carteira de Contatos CRM.',
        'Crie um novo processo de contratação com cachê estimado, efetivo necessário e data de retorno.',
        'Avance cada proposta no quadro Kanban e gerencie orçamentos, contratos e faturas: confira a prévia em PDF e clique em « Solicitar assinatura » (notificação na Tela Inicial e no sino da Presidência ou Tesouraria para aprovação em 1 clique ou pedido de correção, PDF em branco disponível para assinatura em papel; quem assina oficialmente pode aplicar sua assinatura e gerar/enviar o PDF diretamente na própria sessão).'
      ]
    },
    targets: ['gigs-crm-tabs', 'gigs-add-button', 'gigs-kanban-board']
  }),
  'diffusion-contacts': makeGuide({
    fr: {
      title: '📇 Carnet CRM, Vagues Brevo & Relances',
      description: 'Répertoire qualifié des programmateurs, festivals, mairies et partenaires culturels avec imports Open Data, voyants à 4 états, planification par tranches quotidiennes et suivi automatique Brevo.',
      steps: [
        'Alimentation du carnet : ajoutez vos contacts en saisie manuelle, par import/export CSV non destructif (avec gabarit) ou depuis les Annuaires publics Open Data (mairies et festivals par département avec dédoublonnage).',
        'Envois par tranches & Garde-fou du mois cible : filtrez, cochez vos contacts et découpez les vagues en lots quotidiens configurables (ex. 20 contacts/jour sur jours ouvrables Mar–Jeu ou Lun–Ven). L’alerte propose de différer automatiquement les contacts d’un autre mois cible ; réglez aussi votre délai dans Réglages relances.',
        'Qualification & Voyants à 4 états : cliquez sur le voyant pour faire défiler Non contacté → 1er contact → 2e relance → Intéressé N+1. Activez Contact direct pour la personnalisation nominative conditionnelle, renseignez le Mois cible récurrent (01–12), consultez les badges automatiques Déjà programmé / Dossier en cours, le blocage Ne pas relancer et la distinction visuelle Programmé / Brouillon daté vs Envoyé.',
        'Suivi Brevo & File « Relances prêtes » : actualisation quotidienne automatique (et bouton manuel) des campagnes envoyées, bandeau de statistiques indicatives (ouvertures, clics), blocage automatique des désinscrits et adresses en erreur (rebonds), et préparation en 1 clic des Relances prêtes (excluant d’office les dossiers actifs, fiches déjà programmées, Intéressé N+1 et Ne pas relancer).'
      ]
    },
    pt: {
      title: '📇 Carteira CRM, Ondas Brevo & Retornos',
      description: 'Cadastro qualificado de curadores, festivais, prefeituras e parceiros culturais com importação de Dados Abertos, indicadores de 4 estados, agendamento em lotes diários e acompanhamento automático Brevo.',
      steps: [
        'Alimentação da carteira: adicione contatos manualmente, por importação/exportação CSV não destrutiva (com modelo) ou pelos Diretórios públicos de Dados Abertos (prefeituras e festivais por departamento sem duplicidades).',
        'Envios em lotes e guarda do mês-alvo: filtre, selecione contatos por caixas de seleção e divida as ondas em lotes diários configuráveis (ex.: 20 contatos/dia em dias úteis Ter–Qui ou Seg–Sex). O alerta propõe adiar automaticamente contatos com outro mês-alvo; ajuste também o prazo em Ajustes de retorno.',
        'Qualificação e indicadores de 4 estados: clique no indicador para alternar Não contatado → 1º contato → 2º retorno → Interessado N+1. Ative Contato direto para saudação nominal condicional, defina o Mês-alvo recorrente (01–12), veja os selos automáticos Já programado / Processo ativo, o bloqueio Não contatar novamente e a diferença visual entre Agendado / Rascunho datado e Enviado.',
        'Acompanhamento Brevo e fila « Retornos prontos »: atualização diária automática (e botão manual) das campanhas enviadas, painel de estatísticas indicativas (aberturas e cliques), bloqueio automático de descadastrados e endereços com erro (rejeições), e preparo em 1 clique dos Retornos prontos (excluindo automaticamente processos ativos, fichas agendadas, Interessado N+1 e Não contatar novamente).'
      ]
    },
    targets: ['contacts-add-button', 'contacts-filter-bar', 'contacts-table', 'contacts-analytics-strip']
  })
};
