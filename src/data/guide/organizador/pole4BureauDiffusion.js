/**
 * Pôle 4 du Manuel Interactif d'Organizador (`or-10` à `or-12`) :
 * Diffusion concerts, Trésorerie & Gouvernance CA/AG / Secrétariat / Studio.
 */
import { buildLightGuideMedia } from '../guideHelpers.js';

export const ORGANIZADOR_POLE_4 = Object.freeze({
  id: 'pole-4',
  num: '04',
  title: Object.freeze({
    fr: 'Bureau, Diffusion & Trésorerie',
    pt: 'Diretoria, Difusão & Tesouraria'
  }),
  subtitle: Object.freeze({
    fr: 'Pipeline concerts gigs_pipeline, cotisations et comptabilité, gouvernance CA/AG et Studio Social.',
    pt: 'Funil de shows gigs_pipeline, mensalidades e finanças, Conselho/AG e Estúdio Social.'
  }),
  cards: Object.freeze([
    Object.freeze({
      id: 'or-10',
      code: 'OR-10',
      poleId: 'pole-4',
      level: 'mestre',
      title: Object.freeze({
        fr: 'Pipeline concerts (gigs_pipeline), devis & signatures Bureau',
        pt: 'Funil de shows (gigs_pipeline), orçamentos & assinaturas'
      }),
      goal: Object.freeze({
        fr: 'Piloter chaque opportunité de spectacle du premier contact jusqu’au contrat signé et facturé.',
        pt: 'Acompanhar cada oportunidade de show do primeiro contato até o contrato assinado e faturado.'
      }),
      context: Object.freeze({
        fr: 'Les demandes de devis reçues depuis Mostrador arrivent directement dans votre Kanban multi-saisons avec mémoire tarifaire.',
        pt: 'Pedidos de orçamento enviados pelo Mostrador chegam direto no seu Kanban com histórico de valores.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Enregistrez vos contacts programmateurs (manuel, CSV ou import MBOX) et suivez leur avancement.',
          'Déplacez chaque dossier entre Prospect, Devis, Option, Confirmé et Facturé.',
          'Déclenchez la demande de signature Présidence / Trésorerie pour générer et envoyer le PDF signé.'
        ]),
        pt: Object.freeze([
          'Cadastre contratantes (manual, CSV ou importação MBOX) e acompanhe o histórico.',
          'Mova cada proposta entre Prospecção, Orçamento, Opção, Confirmado e Faturado.',
          'Solicite assinatura da Presidência / Tesouraria para gerar e enviar o PDF assinado.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Reliez les prestations confirmées à l’Agenda pour éviter toute double saisie des horaires et cachets.',
        pt: 'Vincule os shows confirmados à Agenda para evitar redigitar horários e cachês.'
      }),
      media: buildLightGuideMedia(
        'or-10',
        'video',
        'Pipeline diffusion concerts gigs_pipeline et génération de devis signés',
        'Funil de difusão de shows gigs_pipeline e geração de orçamentos assinados'
      )
    }),
    Object.freeze({
      id: 'or-11',
      code: 'OR-11',
      poleId: 'pole-4',
      level: 'mestre',
      title: Object.freeze({
        fr: 'Trésorerie, cotisations, frais kilométriques & bilans',
        pt: 'Tesouraria, mensalidades, reembolsos & balanços'
      }),
      goal: Object.freeze({
        fr: 'Tenir une comptabilité associative limpide et prête pour le rapport financier annuel.',
        pt: 'Manter uma contabilidade associativa clara e pronta para o relatório financeiro anual.'
      }),
      context: Object.freeze({
        fr: 'Comptes bancaires, caisse, cotisations, cautions et notes de frais avancés sont cloisonnés par badge Trésorerie.',
        pt: 'Contas bancárias, caixa, mensalidades, cauções e reembolsos são restritos ao selo Tesouraria.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Consultez les soldes consolidés par compte et surveillez les seuils d’alerte.',
          'Pointez les cotisations membres, validations de remboursement et budgets prévisionnels d’événements.',
          'Exportez les journaux CSV/PDF classés par saison pour l’Assemblée Générale.'
        ]),
        pt: Object.freeze([
          'Confira os saldos consolidados por conta e acompanhe os limites de alerta.',
          'Registre mensalidades, aprovações de reembolso e orçamentos de eventos.',
          'Exporte os extratos CSV/PDF por temporada para a Assembleia Geral.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Chaque adhérent accède uniquement à sa propre situation cotisation et à ses notes de frais.',
        pt: 'Cada integrante visualiza apenas suas próprias mensalidades e pedidos de reembolso.'
      }),
      media: buildLightGuideMedia(
        'or-11',
        'image',
        'Tableau de bord Trésorerie, cotisations et frais kilométriques dans Organizador',
        'Painel de Tesouraria, mensalidades e reembolsos no Organizador'
      )
    }),
    Object.freeze({
      id: 'or-12',
      code: 'OR-12',
      poleId: 'pole-4',
      level: 'mestre',
      title: Object.freeze({
        fr: 'Gouvernance CA/AG, badges, droits & Studio Social',
        pt: 'Governança Conselho/AG, selos, permissões & Estúdio Social'
      }),
      goal: Object.freeze({
        fr: 'Déléguer chaque pôle en sécurité et produire des publications culturelles justes et bilingues.',
        pt: 'Delegar cada polo com segurança e criar publicações culturais fiéis e bilíngues.'
      }),
      context: Object.freeze({
        fr: 'La matrice de droits contrôle finement chaque sous-onglet, tandis que le Studio Social inclut le guide d’équivalences culturelles.',
        pt: 'A matriz de permissões controla cada sub-aba, e o Estúdio Social inclui o guia de equivalências culturais.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Créez vos badges et cochez exactement les pôles ou onglets ouverts à chaque responsable.',
          'Convoquez vos réunions CA/AG, suivez le collège de relecture des PV et projetez le bilan annuel.',
          'Préparez vos visuels et textes de sortie dans le Studio Social avec le guide terminologique FR / PT-BR.'
        ]),
        pt: Object.freeze([
          'Crie seus selos e marque exatamente os polos ou abas liberados para cada responsável.',
          'Convoque reuniões de Conselho/AG, revise atas e projete o balanço anual.',
          'Prepare artes e textos de divulgação no Estúdio Social com o guia cultural FR / PT-BR.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Activez le Simulateur de vue pour vérifier exactement ce que voit un adhérent ou un référent avant d’annoncer une nouveauté.',
        pt: 'Use o Simulador de visão para conferir o que um integrante ou responsável enxerga antes de publicar.'
      }),
      media: buildLightGuideMedia(
        'or-12',
        'image',
        'Gouvernance CA/AG, matrice des droits par badge et Studio Social',
        'Governança Conselho/AG, matriz de permissões por selo e Estúdio Social'
      )
    })
  ])
});
