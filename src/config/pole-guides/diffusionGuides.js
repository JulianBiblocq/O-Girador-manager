import { makeGuide } from './guideHelpers.js';

/** Guides bilingues (FR / PT-BR) du Pôle Diffusion, des prestations et du carnet de prospection (<= 145 L utiles). */
export const diffusionGuides = {
  diffusion: makeGuide({
    fr: {
      title: '🎷 Pôle Diffusion & Relations Organisateurs',
      description: 'Pilotage complet de la prospection culturelle : suivi des opportunités de spectacles, signature contrôlée des devis/contrats/factures, carnet de prospection enrichi (CSV & Annuaires publics), vagues d’envoi progressives et suivi Brevo.',
      steps: [
        'Suivez chaque demande de prestation de la prise de contact jusqu’au concert réglé et convertissez les options confirmées vers l’Agenda.',
        'Alimentez le carnet de prospection par saisie manuelle, import/export CSV non destructif (avec gabarit) ou depuis les Annuaires publics Open Data (mairies et festivals par département avec dédoublonnage).',
        'Qualifiez vos structures grâce aux voyants à 4 états, au Contact direct, au Mois cible récurrent (01–12), au croisement automatique avec le suivi des prestations (Déjà programmé / Dossier en cours) et au blocage Ne pas relancer.',
        'Cochez vos contacts, cliquez sur « Préparer l’envoi » pour découper vos tranches (ex. 20 contacts/jour ouvrable Mar–Jeu ou Lun–Ven) avec alerte de Mois cible et alerte de cumul quotidien, suivez les statistiques indicatives Brevo (« Actualiser les envois & stats » + synchro quotidienne à 07h30) et préparez les « Relances prêtes » en 1 clic.',
        'Préparez vos devis, contrats et factures : contrôlez l’aperçu PDF puis cliquez sur « Demander la signature » pour notifier la Présidence ou la Trésorerie (validation en 1 clic ou demande de correction, export PDF vierge disponible pour signature papier ; le signataire officiel peut signer et produire/envoyer le PDF directement depuis sa session).'
      ]
    },
    pt: {
      title: '🎷 Polo Difusão & Contratação de Shows',
      description: 'Gestão completa da prospecção cultural: acompanhamento de propostas de apresentações, assinatura controlada de orçamentos/contratos/faturas, caderno de prospecção (CSV e Diretórios públicos), ondas de envio progressivas e acompanhamento Brevo.',
      steps: [
        'Acompanhe cada proposta de show desde o primeiro contato até o cachê quitado e converta datas confirmadas diretamente para a Programação.',
        'Alimente o caderno de prospecção por cadastro manual, importação/exportação CSV não destrutiva (com modelo) ou pelos Diretórios públicos de Dados Abertos (prefeituras e festivais por departamento com remoção de duplicidades).',
        'Qualifique cada instituição com indicadores de 4 estados, Contato direto, Mês-alvo recorrente (01–12), cruzamento automático com as propostas (Já programado / Dossiê em andamento) e bloqueio Não retornar.',
        'Marque seus contatos, clique em « Preparar envio » para dividir os lotes (ex.: 20 contatos/dia útil Ter–Qui ou Seg–Sex) com alerta de Mês-alvo e alerta de volume diário, acompanhe as estatísticas indicativas do Brevo (« Atualizar envios e estatísticas » + sincronização diária às 07h30) e prepare os « Retornos prontos » em 1 clique.',
        'Prepare orçamentos, contratos e faturas: confira a prévia em PDF e clique em « Solicitar assinatura » para notificar Presidência ou Tesouraria (validação em 1 clique ou pedido de correção, mantendo disponível o PDF em branco para assinatura em papel; quem assina oficialmente pode assinar e emitir/enviar o PDF diretamente na própria sessão).'
      ]
    }
  }),
  'gigs-pipeline': makeGuide({
    fr: {
      title: '📊 Suivi des prestations (Kanban, Devis) & Carnet de prospection',
      description: 'Espace unifié regroupant le tableau Kanban des engagements, le circuit de signature contrôlée des devis/contrats/factures et le carnet de prospection des diffuseurs.',
      steps: [
        'Basculez entre le suivi des prestations et le carnet de prospection des programmateurs.',
        'Créez un nouveau dossier d’engagement avec cachet visé, effectif requis et date de relance.',
        'Faites progresser vos dossiers sur le Kanban et gérez devis, contrats et factures : vérifiez l’aperçu PDF puis cliquez sur « Demander la signature » (notification sur l’Accueil et la cloche de la Présidence ou Trésorerie pour validation en 1 clic ou demande de correction, PDF vierge disponible pour signature papier ; le signataire officiel peut apposer sa signature et produire/envoyer le PDF directement depuis sa session).'
      ]
    },
    pt: {
      title: '📊 Acompanhamento de apresentações (Kanban, Orçamentos) & Caderno de prospecção',
      description: 'Espaço unificado reunindo o quadro Kanban de propostas, o circuito de assinatura controlada de orçamentos/contratos/faturas e o caderno de prospecção de contratantes.',
      steps: [
        'Alterne entre o acompanhamento de apresentações e o caderno de prospecção de contratantes.',
        'Crie um novo processo de contratação com cachê estimado, efetivo necessário e data de retorno.',
        'Avance cada proposta no quadro Kanban e gerencie orçamentos, contratos e faturas: confira a prévia em PDF e clique em « Solicitar assinatura » (notificação na Tela Inicial e no sino da Presidência ou Tesouraria para aprovação em 1 clique ou pedido de correção, PDF em branco disponível para assinatura em papel; quem assina oficialmente pode aplicar sua assinatura e gerar/enviar o PDF diretamente na própria sessão).'
      ]
    },
    targets: ['gigs-crm-tabs', 'gigs-add-button', 'gigs-kanban-board']
  }),
  'diffusion-contacts': makeGuide({
    fr: {
      title: '📇 Carnet de prospection, Vagues Brevo & Relances',
      description: 'Répertoire qualifié des programmateurs, festivals, mairies et partenaires culturels avec imports Open Data, voyants à 4 états, planification par tranches quotidiennes et suivi automatique Brevo.',
      steps: [
        'Alimentation du carnet : ajoutez vos contacts en saisie manuelle, par import/export CSV non destructif (avec gabarit) ou depuis les Annuaires publics Open Data (mairies et festivals par département avec dédoublonnage).',
        'Sélection & Envois par tranches : filtrez, cochez vos contacts et cliquez sur « Préparer l’envoi » pour découper les vagues en lots quotidiens configurables (ex. 20 contacts/jour ouvrable Mar–Jeu ou Lun–Ven). L’alerte de Mois cible permet de différer un lot à la bonne période, et l’alerte de cumul quotidien prévient tout dépassement de seuil.',
        'Qualification & Voyants à 4 états : cliquez sur le voyant pour faire défiler Non contacté → 1er contact → 2e relance → Intéressé N+1. Activez Contact direct (salutation nominative conditionnelle), renseignez le Mois cible récurrent (01–12), consultez les badges automatiques Déjà programmé / Dossier en cours, le blocage Ne pas relancer et la distinction claire entre Programmé / Brouillon et Envoyé.',
        'Suivi Brevo & Relances : bandeau récapitulatif (envois, ouvertures et clics indicatifs, rebonds, blocages automatiques des désinscriptions et adresses invalides), bouton « Actualiser les envois & stats » + synchronisation quotidienne à 07h30, bouton « Réglages relances » (délai en jours ouvrables ou calendaires, modèle de relance, seuil quotidien), et bouton « Relances prêtes » en 1 clic (écartant d’office les contacts déjà programmés, ayant un dossier en cours ou marqués Intéressé N+1 / Ne pas relancer).'
      ]
    },
    pt: {
      title: '📇 Caderno de prospecção, Ondas Brevo & Retornos',
      description: 'Cadastro qualificado de curadores, festivais, prefeituras e parceiros culturais com importação de Dados Abertos, indicadores de 4 estados, agendamento em lotes diários e acompanhamento automático Brevo.',
      steps: [
        'Alimentação da carteira: adicione contatos manualmente, por importação/exportação CSV não destrutiva (com modelo) ou pelos Diretórios públicos de Dados Abertos (prefeituras e festivais por departamento sem duplicidades).',
        'Seleção e envios em lotes: filtre, marque seus contatos e clique em « Preparar envio » para dividir as ondas em lotes diários configuráveis (ex.: 20 contatos/dia útil Ter–Qui ou Seg–Sex). O alerta de Mês-alvo permite adiar um lote para o período certo, e o alerta de volume diário avisa ao ultrapassar o limite configurado.',
        'Qualificação e indicadores de 4 estados: clique no indicador para alternar Não contatado → 1º contato → 2º retorno → Interessado N+1. Ative Contato direto (saudação nominal condicional), defina o Mês-alvo recorrente (01–12), veja os selos automáticos Já programado / Dossiê em andamento, o bloqueio Não retornar e a distinção clara entre Agendado / Rascunho e Enviado.',
        'Acompanhamento Brevo e retornos: painel resumido (envios, aberturas e cliques indicativos, rejeições, bloqueios automáticos de descadastros e endereços inválidos), botão « Atualizar envios e estatísticas » + sincronização diária às 07h30, botão « Ajustes de retorno » (prazo em dias úteis ou corridos, modelo de retorno, limite diário) e botão « Retornos prontos » em 1 clique (excluindo automaticamente contatos já programados, com dossiê em andamento ou marcados Interessado N+1 / Não retornar).'
      ]
    },
    targets: ['contacts-add-button', 'contacts-filter-bar', 'contacts-table', 'contacts-analytics-strip']
  })
};
