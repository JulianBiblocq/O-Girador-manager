/**
 * Contenu bilingue (FR / PT-BR) du sous-onglet 3 du Guide de mise en route :
 * « 3. Élèves, Danse & Instruments ».
 */

import { setupGuideTab3ParcoursAccordions } from './setupGuideTab3ParcoursAccordions.js';

export const setupGuideTab3Eleves = {
  id: 'eleves',
  stepNumber: 3,
  icon: '🥁',
  shortTitle: {
    fr: 'Élèves & Pupitres',
    pt: 'Integrantes e Naipes'
  },
  title: {
    fr: '3. Élèves, Danse & Instruments',
    pt: '3. Integrantes, Dança e Instrumentos'
  },
  intro: {
    fr: "Préparez votre catalogue d'instruments et la fiche d'inscription, puis découvrez le parcours complet d'un élève depuis sa demande jusqu'à son pupitre définitif.",
    pt: 'Prepare seu catálogo de instrumentos e a ficha de inscrição e conheça as 4 etapas exatas desde a chegada de um novo integrante até o naipe definitivo.'
  },
  cards: [
    {
      id: 'eleves-dance-toggle',
      icon: '💃',
      title: {
        fr: 'Groupe avec ou sans Section Danse',
        pt: 'Grupo com ou sem Ala de Dança'
      },
      body: {
        fr: "Dans Inscription, Profils & Pupitres, couper l'interrupteur Section Danse retire instantanément toute mention de la danse de l'inscription, des fiches membres, des tenues, des filtres d'agenda et du plan de scène.",
        pt: 'Em Inscrição, Perfis e Naipes, desligar a opção Ala de Dança remove instantaneamente qualquer menção à dança da inscrição, das fichas, dos figurinos, dos filtros da agenda e do mapa de palco.'
      }
    },
    {
      id: 'eleves-instruments-linked',
      icon: '🪘',
      title: {
        fr: "Catalogue d'instruments, pupitres liés & rôles de scène",
        pt: 'Catálogo de instrumentos, naipes ligados e funções de palco'
      },
      body: {
        fr: "Créez votre propre liste d'instruments, jumelez deux instruments joués par la même personne au sein d'un même pupitre et ouvrez au besoin le tiroir des sous-rôles de scène (la direction artistique restant réservée à l'administration).",
        pt: 'Crie sua própria lista de instrumentos, vincule dois instrumentos tocados pela mesma pessoa dentro do mesmo naipe e abra, se precisar, as funções extras de palco (a direção artística permanece reservada à administração).'
      }
    },
    {
      id: 'eleves-profile-fields',
      icon: '📋',
      title: {
        fr: 'Questions de la fiche membre',
        pt: 'Perguntas da ficha do integrante'
      },
      body: {
        fr: "Activez ou masquez les champs standards (téléphone, date de naissance, tailles, droit à l'image, santé, latéralité) et ajoutez vos questions sur-mesure (ex. permis remorque, régime alimentaire).",
        pt: 'Ative ou oculte os campos padrão (telefone, data de nascimento, tamanhos, direito de imagem, saúde, lateralidade) e crie perguntas sob medida (ex. habilitação para reboque, restrição alimentar).'
      }
    }
  ],
  accordionGroups: setupGuideTab3ParcoursAccordions,
  checklist: [
    {
      id: 'eleves-danse-pupitres',
      label: {
        fr: "Régler l'interrupteur Danse et la liste des instruments / pupitres",
        pt: 'Configurar a Ala de Dança e a lista de instrumentos e naipes'
      }
    },
    {
      id: 'eleves-profil-fields',
      label: {
        fr: 'Personnaliser les champs et questions de la fiche membre',
        pt: 'Personalizar os campos e perguntas da ficha do integrante'
      }
    },
    {
      id: 'eleves-parcours-test',
      label: {
        fr: 'Vérifier le circuit de validation (Système) et Casting & Orientation',
        pt: 'Conferir o circuito de aprovação (Sistema) e Casting e Orientação'
      }
    }
  ],
  actions: [
    {
      id: 'go-config-profile',
      icon: '🥁',
      type: 'navigate-tab',
      poleId: 'config',
      tabId: 'config-profile',
      label: {
        fr: 'Configurer Danse, Instruments & Profil',
        pt: 'Configurar Dança, Instrumentos e Perfil'
      }
    },
    {
      id: 'go-mestre-orientation',
      icon: '🎭',
      type: 'navigate-tab',
      poleId: 'mestre',
      tabId: 'mestre-orientation',
      requiredPole: 'mestre',
      label: {
        fr: 'Ouvrir Casting & Orientation',
        pt: 'Abrir Casting e Orientação'
      }
    },
    {
      id: 'go-system-admin',
      icon: '🛠️',
      type: 'navigate-view',
      viewName: 'system-admin',
      requiredAccess: 'system-admin',
      label: {
        fr: "Ouvrir l'onglet Système (Validations)",
        pt: 'Abrir a aba Sistema (Aprovações)'
      }
    }
  ]
};
