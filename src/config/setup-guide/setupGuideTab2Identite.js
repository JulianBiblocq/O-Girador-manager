/**
 * Contenu bilingue (FR / PT-BR) du sous-onglet 2 du Guide de mise en route :
 * « 2. Données de l'association ».
 */

export const setupGuideTab2Identite = {
  id: 'identite',
  stepNumber: 2,
  icon: '🪪',
  shortTitle: {
    fr: 'Association',
    pt: 'Associação'
  },
  title: {
    fr: "2. Données de l'association",
    pt: '2. Dados da associação'
  },
  intro: {
    fr: "Renseignez une seule fois les coordonnées, le cadre juridique et les lieux habituels du groupe : toute l'application les réutilise automatiquement.",
    pt: 'Preencha uma única vez os dados cadastrais, o enquadramento jurídico e os locais habituais do grupo: todo o aplicativo passa a reutilizá-los automaticamente.'
  },
  cards: [
    {
      id: 'id-tone-card',
      icon: '🗣️',
      title: {
        fr: 'Identité, langue, devise & ton du groupe',
        pt: 'Identidade, idioma, moeda e tom do grupo'
      },
      body: {
        fr: "Dans Identité légale & Juridique, définissez le nom officiel, le sigle, la devise (EUR / BRL), la langue par défaut (FR / PT-BR) et l'accord grammatical majoritaire. Le logo et les couleurs du groupe se règlent dans Modules, Apparence & Médias.",
        pt: 'Em Identidade legal e Jurídico, defina o nome oficial, a sigla, a moeda (EUR / BRL), o idioma padrão (FR / PT-BR) e a concordância gramatical predominante. O logotipo e as cores do grupo ficam em Módulos, Aparência e Mídias.'
      }
    },
    {
      id: 'id-legal-pdf-card',
      icon: '🧾',
      title: {
        fr: 'Cadre juridique, RIB & signatures PDF automatiques',
        pt: 'Dados jurídicos, conta bancária e assinaturas em PDF'
      },
      body: {
        fr: "Indiquez le mois de rentrée et d'exercice comptable, le SIRET / RNA, l'adresse du siège, le RIB/IBAN ainsi que les signatures numérisées du Président et du Trésorier. Une fois enregistrés, ces éléments pré-remplissent tout seuls vos devis, factures, contrats de cession et reçus PDF.",
        pt: 'Informe o mês de início da temporada e do exercício contábil, os registros fiscais, o endereço da sede, os dados bancários e as assinaturas digitalizadas da Presidência e Tesouraria. Depois de salvos, eles preenchem automaticamente orçamentos, faturas, contratos e recibos em PDF.'
      }
    },
    {
      id: 'id-agenda-places-card',
      icon: '📍',
      title: {
        fr: 'Salles habituelles & modèles de dates',
        pt: 'Locais habituais e modelos de eventos'
      },
      body: {
        fr: "Dans Agenda & Lieux, enregistrez votre salle de répétition principale avec son point GPS, puis dépliez chaque format de date (Prestation, Répétition, Stage, Atelier, Réunion) pour cocher ce qui s'allume par défaut : feuille de route, boîte photos QR Code, dépôt vidéo, plan de scène, covoiturage et délai limite d'inscription.",
        pt: 'Em Programação e Locais, salve o espaço principal de ensaio com o ponto de mapa e abra cada formato de data (Apresentação, Ensaio, Curso, Oficina, Reunião) para marcar o que já vem ativado: roteiro, caixa de fotos por QR Code, envio de vídeo, mapa de palco, caronas e prazo de confirmação.'
      }
    }
  ],
  accordionGroups: [],
  checklist: [
    {
      id: 'id-legal',
      label: {
        fr: "Compléter l'identité, la devise, la langue et le cadre juridique",
        pt: 'Preencher a identidade, a moeda, o idioma e os dados jurídicos'
      }
    },
    {
      id: 'id-signatures-rib',
      label: {
        fr: 'Ajouter le RIB/IBAN et les signatures PDF du Bureau',
        pt: 'Adicionar os dados bancários e as assinaturas em PDF da Diretoria'
      }
    },
    {
      id: 'id-agenda-lieux',
      label: {
        fr: 'Enregistrer les lieux habituels et les modèles par type de date',
        pt: 'Cadastrar os locais habituais e os modelos por tipo de evento'
      }
    }
  ],
  actions: [
    {
      id: 'go-config-identity',
      icon: '🪪',
      type: 'navigate-tab',
      poleId: 'config',
      tabId: 'config-identity',
      label: {
        fr: "Remplir l'Identité & le Juridique",
        pt: 'Preencher Identidade e Jurídico'
      }
    },
    {
      id: 'go-config-agenda',
      icon: '📍',
      type: 'navigate-tab',
      poleId: 'config',
      tabId: 'config-agenda',
      label: {
        fr: 'Régler les Lieux & Types de dates',
        pt: 'Ajustar Locais e Tipos de datas'
      }
    }
  ]
};
