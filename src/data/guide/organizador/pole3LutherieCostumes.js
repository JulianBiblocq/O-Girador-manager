/**
 * Pôle 3 du Manuel Interactif d'Organizador (`or-07` à `or-09`) :
 * Lutherie en pouces, Logistique / Malles & Costumerie.
 */
import { buildLightGuideMedia } from '../guideHelpers.js';

export const ORGANIZADOR_POLE_3 = Object.freeze({
  id: 'pole-3',
  num: '03',
  title: Object.freeze({
    fr: 'Lutherie, Logistique & Costumerie',
    pt: 'Luthieria, Logística & Figurino'
  }),
  subtitle: Object.freeze({
    fr: 'Parc instrumental en pouces, établi de fabrication, malles de convoi, prêts et gestion des tenues.',
    pt: 'Acervo em polegadas, bancada de construção, malas de transporte, empréstimos e trajes.'
  }),
  cards: Object.freeze([
    Object.freeze({
      id: 'or-07',
      code: 'OR-07',
      poleId: 'pole-3',
      level: 'mestre',
      title: Object.freeze({
        fr: 'Parc instrumental en pouces & établi de fabrication lutherie',
        pt: 'Acervo instrumental em polegadas & bancada de luthieria'
      }),
      goal: Object.freeze({
        fr: 'Documenter chaque fût avec ses dimensions réelles et suivre les chantiers de fabrication ou d’entretien.',
        pt: 'Registrar cada tambor com suas dimensões reais e acompanhar projetos de oficina e manutenção.'
      }),
      context: Object.freeze({
        fr: 'Les diamètres en pouces, peaux, tirants et séries servent directement à calibrer Afinador sans double saisie.',
        pt: 'Diâmetros em polegadas, peles, tirantes e séries calibram diretamente o Afinador sem retrabalho.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Créez chaque instrument avec son numéro, son diamètre en pouces, son type de peau et ses tirants.',
          'Suivez les réparations ou assemblages neufs sur l’établi Lutherie.',
          'Baptisez le fût terminé pour le faire apparaître immédiatement dans le parc actif et dans Afinador.'
        ]),
        pt: Object.freeze([
          'Cadastre cada instrumento com número, diâmetro em polegadas, pele e tirantes.',
          'Acompanhe reparos ou montagens novas na bancada de Luthieria.',
          'Finalize o tambor para exibi-lo imediatamente no acervo ativo e no Afinador.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Renseigner fidèlement le nombre de tirants permet un équilibrage en étoile exact dans Afinador.',
        pt: 'Preencher corretamente os tirantes garante equilíbrio em estrela exato no Afinador.'
      }),
      media: buildLightGuideMedia(
        'or-07',
        'image',
        'Établi de lutherie et fiches instruments en pouces dans Organizador',
        'Bancada de luthieria e fichas de instrumentos em polegadas no Organizador'
      )
    }),
    Object.freeze({
      id: 'or-08',
      code: 'OR-08',
      poleId: 'pole-3',
      level: 'member',
      title: Object.freeze({
        fr: 'Logistique, malles de convoi, prêts & commandes groupées',
        pt: 'Logística, malas de comboio, empréstimos & pedidos coletivos'
      }),
      goal: Object.freeze({
        fr: 'Suivre en un clin d’œil quel instrument ou accessoire est prêté, disponible ou chargé en remorque.',
        pt: 'Saber rapidamente qual instrumento ou acessório está emprestado, livre ou embarcado.'
      }),
      context: Object.freeze({
        fr: 'Les malles logistiques relient instruments, sangles et baguettes aux feuilles de route de l’Agenda.',
        pt: 'As malas logísticas conectam instrumentos, talabartes e baquetas aos roteiros da Agenda.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Filtrez l’inventaire par famille, état technique ou affectation membre.',
          'Enregistrez les prêts individuels avec caution et les retours en un clic.',
          'Associez vos malles collectives aux sorties et gérez les achats groupés dans Commandes.'
        ]),
        pt: Object.freeze([
          'Filtre o inventário por família, estado ou membro responsável.',
          'Registre empréstimos individuais com caução e devoluções em um clique.',
          'Vincule malas coletivas aos eventos e organize compras em Pedidos.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Les membres visualisent leur matériel attribué dans leur onglet personnel sans voir les fiches des autres.',
        pt: 'Cada integrante vê seu próprio material emprestado sem expor o cadastro de terceiros.'
      }),
      media: buildLightGuideMedia(
        'or-08',
        'image',
        'Inventaire logistique, malles de transport et suivi des prêts',
        'Inventário logístico, malas de transporte e controle de empréstimos'
      )
    }),
    Object.freeze({
      id: 'or-09',
      code: 'OR-09',
      poleId: 'pole-3',
      level: 'mestre',
      title: Object.freeze({
        fr: 'Costumerie, patronages, mensurations & vestiaire de scène',
        pt: 'Figurino, modelagens, medidas & guarda-roupa de palco'
      }),
      goal: Object.freeze({
        fr: 'Préparer des cortèges homogènes en croisant tailles des adhérents, stock prêt et ateliers couture.',
        pt: 'Preparar cortejos uniformes cruzando medidas dos integrantes, estoque pronto e oficinas de costura.'
      }),
      context: Object.freeze({
        fr: 'Chaque membre met à jour ses mensurations une seule fois dans son profil ; la Costumerie en déduit automatiquement les besoins.',
        pt: 'Cada integrante atualiza suas medidas uma vez no perfil e o Figurino calcula automaticamente as demandas.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Inventoriez jupes, blouses, coiffes et ceintures par taille et état.',
          'Planifiez la confection textile sur l’établi Costumerie avec vos fournitures.',
          'Attribuez les tenues avant une sortie et suivez les retours au vestiaire.'
        ]),
        pt: Object.freeze([
          'Inventarie saias, blusas, adereços e faixas por tamanho e estado.',
          'Planeje a confecção têxtil na bancada de Figurino com os insumos.',
          'Atribua os trajes antes das apresentações e controle as devoluções.'
        ])
      }),
      tip: Object.freeze({
        fr: 'En mode atelier collectif, le vestiaire s’adapte automatiquement pour suivre les lots communs.',
        pt: 'No modo oficina coletiva, o guarda-roupa adapta-se automaticamente para acompanhar lotes comuns.'
      }),
      media: buildLightGuideMedia(
        'or-09',
        'image',
        'Atelier costumerie, tableau des mensurations et vestiaire dans Organizador',
        'Oficina de figurino, tabela de medidas e guarda-roupa no Organizador'
      )
    })
  ])
});
