import { makeGuide } from './guideHelpers.js';

/**
 * Guides bilingues (FR / PT-BR) du Pôle Configuration — Partie 1 :
 * `config`, `config-identity`, `config-profile`, `config-agenda`.
 */
export const configGuidesPart1 = {
  config: makeGuide({
    fr: {
      title: '⚙️ Pôle Configuration de l’Association',
      description: 'Paramétrage général dans Organizador : identité juridique, formulaire d’inscription et pupitres, agenda et lieux, droits d’accès et sécurité, e-mails et modules.',
      steps: [
        'Renseignez l’identité légale, le Bureau et la nomenclature des pupitres de la troupe.',
        'Paramétrez les salles habituelles, types d’événements, badges, droits d’accès et notifications.',
        'Activez sur mesure les pôles de gestion, les applications O Girador et l’identité visuelle.'
      ]
    },
    pt: {
      title: '⚙️ Polo Configuração da Associação',
      description: 'Configuração geral no Organizador: identidade jurídica, ficha de inscrição e naipes, agenda e locais, permissões e segurança, e-mails e módulos.',
      steps: [
        'Preencha os dados legais, a Diretoria e a nomenclatura dos naipes do grupo.',
        'Configure locais habituais, tipos de eventos, insígnias de permissão e notificações.',
        'Ative sob medida os polos de gestão, os aplicativos O Girador e a identidade visual.'
      ]
    }
  }),

  'config-identity': makeGuide({
    fr: {
      title: '🏛️ Identité Légale, Devise, Langue & Bureau',
      description: 'Informations statutaires officielles (raison sociale, siège, SIRET/RNA), devise (EUR/BRL), langue par défaut (FR/PT-BR), état des signatures officielles et Bureau.',
      steps: [
        'Complétez la dénomination officielle, le numéro d’immatriculation, la devise (EUR/BRL), la langue par défaut (FR/PT-BR) et le siège social.',
        'Suivez en lecture seule l’état des signatures officielles (et réinitialisez-les au changement de mandat) : chaque titulaire (Présidence ou Trésorerie) dépose sa signature sécurisée à l’aveugle dans Mon Profil et contrôle son apposition document par document.',
        'Renseignez la composition actuelle du Bureau et de la Direction artistique.'
      ]
    },
    pt: {
      title: '🏛️ Identidade Legal, Moeda, Idioma & Diretoria',
      description: 'Dados estatutários oficiais (razão social, sede, registro), moeda (EUR/BRL), idioma padrão (FR/PT-BR), status das assinaturas oficiais e Diretoria.',
      steps: [
        'Preencha a razão social, o registro jurídico, a moeda (EUR/BRL), o idioma padrão (FR/PT-BR) e a sede.',
        'Acompanhe em somente leitura o status das assinaturas oficiais (com redefinição na troca de mandato): cada titular (Presidência ou Tesouraria) deposita sua assinatura protegida às cegas em Meu Perfil e controla a aplicação documento por documento.',
        'Atualize a composição vigente da Diretoria e da Direção artística.'
      ]
    },
    targets: ['config-identity-legal', 'config-identity-signatures', 'config-identity-bureau']
  }),

  'config-profile': makeGuide({
    fr: {
      title: '👥 Inscription, Section Danse & Pupitres',
      description: 'Configuration de l’accueil des nouveaux membres, des questions sur mesure, de l’interrupteur Section Danse et de la nomenclature des pupitres.',
      steps: [
        'Activez ou rendez obligatoires les champs standards du formulaire d’inscription et réglez l’option Section Danse.',
        'Créez vos questions personnalisées propres au fonctionnement de votre association.',
        'Choisissez votre univers musical et adaptez les noms et couleurs des pupitres de l’ensemble instrumental et de la danse.'
      ]
    },
    pt: {
      title: '👥 Inscrição, Ala de Dança & Naipes',
      description: 'Configuração do formulário de entrada de membros, perguntas sob medida, opção Ala de Dança e nomenclatura dos naipes.',
      steps: [
        'Ative ou torne obrigatórios os campos padrão da ficha de inscrição e configure a opção Ala de Dança.',
        'Crie perguntas personalizadas específicas para a realidade da sua associação.',
        'Escolha seu universo musical e personalize nomes e cores dos naipes do conjunto instrumental e da dança.'
      ]
    },
    targets: ['config-profile-form-accordion', 'config-profile-custom-fields', 'config-profile-pupitres']
  }),

  'config-agenda': makeGuide({
    fr: {
      title: '📅 Agenda, Lieux Habituels & Formats d’Événements',
      description: 'Répertoire des salles de répétition avec coordonnées GPS, préréglages par type d’événement et options transversales de l’Agenda.',
      steps: [
        'Enregistrez vos salles et lieux habituels avec adresse GPS pour accélérer la création des dates.',
        'Personnalisez les types d’événements (horaires par défaut, feuille de route, covoiturage, programme).',
        'Ajustez les options générales d’inscription RSVP et le badge destinataire des questions logistiques.'
      ]
    },
    pt: {
      title: '📅 Agenda, Locais Habituais & Tipos de Eventos',
      description: 'Cadastro de salas de ensaio com localização GPS, modelos por formato de evento e opções globais da Programação.',
      steps: [
        'Cadastre salas e locais habituais com endereço GPS para agilizar a criação de datas.',
        'Personalize os tipos de evento (horários padrão, roteiro, carona solidária, repertório).',
        'Ajuste as opções globais de confirmação RSVP e a insígnia que recebe dúvidas logísticas.'
      ]
    },
    targets: ['config-agenda-lieux', 'config-agenda-types', 'config-agenda-options']
  })
};
