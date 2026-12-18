/**
 * Contenu bilingue (FR / PT-BR) du sous-onglet 5 du Guide de mise en route :
 * « 5. Bureau & Droits d'accès ».
 */

export const setupGuideTab5Permissions = {
  id: 'permissions',
  stepNumber: 5,
  icon: '🔐',
  shortTitle: {
    fr: 'Bureau & Droits',
    pt: 'Diretoria e Acessos'
  },
  title: {
    fr: "5. Bureau & Droits d'accès",
    pt: '5. Diretoria e Permissões'
  },
  intro: {
    fr: "Partagez la gestion de l'association en toute sérénité : chaque bénévole accède uniquement aux écrans utiles à sa mission.",
    pt: 'Divida a gestão da associação com tranquilidade: cada voluntário acessa apenas as telas úteis para a sua função.'
  },
  cards: [
    {
      id: 'perm-step-1-badges',
      icon: '🏷️',
      title: {
        fr: "1. Créer les Badges de l'association",
        pt: '1. Criar as Insígnias da associação'
      },
      body: {
        fr: "Dans Configuration > Badges, définissez les rôles du groupe avec leurs variantes Masculin / Féminin (Trésorier / Trésorière, Secrétaire, Régie, Équipe Com', Couturier / Couturière…) ainsi que d'éventuels héritages entre rôles.",
        pt: 'Em Configuração > Insígnias, defina os papéis do grupo com suas formas Masculino / Feminino (Tesoureiro / Tesoureira, Secretário / Secretária, Produção, Comunicação, Figurinista…) e eventuais heranças entre papéis.'
      }
    },
    {
      id: 'perm-step-2-matrix',
      icon: '✅',
      title: {
        fr: '2. Cocher uniquement les pôles ou onglets utiles',
        pt: '2. Marcar apenas os polos ou abas necessários'
      },
      body: {
        fr: "Dans Configuration > Droits d'accès & Sécurité, ouvrez la Trésorerie au trésorier ou le Studio à l'équipe communication sans leur donner accès à toute la Configuration ni surcharger leur barre de navigation. Ces mêmes Badges pilotent aussi les circuits collaboratifs ciblés, comme la validation pair-à-pair des publications du Studio Social entre coéquipiers porteurs du même Badge sur le Porte-Voix.",
        pt: 'Em Configuração > Permissões e Segurança, libere a Tesouraria para a tesouraria ou o Estúdio para a equipe de comunicação sem dar acesso a toda a Configuração nem poluir o menu. Essas mesmas Insígnias também orientam circuitos colaborativos direcionados, como a validação entre pares das publicações do Studio Social entre colegas com a mesma Insígnia no Porta-Voz.'
      }
    },
    {
      id: 'perm-step-3-simulator',
      icon: '👁️',
      title: {
        fr: '3. Attribuer le Badge et vérifier avec le Simulateur de vue',
        pt: '3. Atribuir a Insígnia e conferir com o Simulador de visão'
      },
      body: {
        fr: "Posez le Badge sur la fiche du bénévole, puis cliquez sur « 👁️ Simuler une vue » en bas du menu latéral pour contrôler en temps réel exactement ce qu'il voit sur son écran.",
        pt: 'Adicione a Insígnia na ficha do voluntário e clique em « 👁️ Simular visão » na base do menu lateral para verificar em tempo real exatamente o que essa pessoa vê na tela.'
      }
    }
  ],
  accordionGroups: [],
  checklist: [
    {
      id: 'perm-badges-create',
      label: {
        fr: "Créer les Badges du Bureau et des équipes bénévoles de l'association",
        pt: 'Criar as Insígnias da Diretoria e das equipes voluntárias da associação'
      }
    },
    {
      id: 'perm-matrix-test',
      label: {
        fr: 'Régler la grille des droits et tester le rendu avec « 👁️ Simuler une vue »',
        pt: 'Ajustar a grade de permissões e testar o resultado com « 👁️ Simular visão »'
      }
    }
  ],
  actions: [
    {
      id: 'go-config-badges',
      icon: '🏷️',
      type: 'navigate-tab',
      poleId: 'config',
      tabId: 'config-badges',
      label: {
        fr: 'Créer nos Badges',
        pt: 'Criar nossas Insígnias'
      }
    },
    {
      id: 'go-config-security',
      icon: '🔐',
      type: 'navigate-tab',
      poleId: 'config',
      tabId: 'config-security',
      label: {
        fr: 'Régler la Grille des Droits',
        pt: 'Ajustar a Grade de Permissões'
      }
    }
  ]
};
