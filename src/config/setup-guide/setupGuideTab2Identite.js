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
        fr: 'Cadre juridique, RIB & signatures officielles (PDF)',
        pt: 'Dados jurídicos, conta bancária e assinaturas oficiais (PDF)'
      },
      body: {
        fr: "Indiquez le mois de rentrée et d'exercice comptable, le SIRET / RNA, l'adresse du siège et le RIB/IBAN pour pré-remplir vos devis, factures, contrats et reçus PDF. Pour les signatures officielles (PDF), seul le ou la titulaire du badge Président(e) / Co-président(e) ou Trésorier(ère) dépose et révoque sa signature numérisée à l'aveugle dans son coffre-fort personnel (Mon Profil, sans aucun aperçu d'image affiché à l'écran), tandis que Configuration > Identité légale & Juridique permet au Bureau de vérifier si les signatures sont opérationnelles. Aucune signature n'est apposée sans notification préalable et validation personnelle du signataire sur chaque document. Une fois la pièce validée par le signataire depuis Mon Profil ou l'Accueil, le PDF signé est directement téléchargeable et envoyable par courriel depuis la fiche de la prestation dans Diffusion.",
        pt: 'Informe o mês de início da temporada e do exercício contábil, os registros fiscais, o endereço da sede e os dados bancários para preencher orçamentos, faturas, contratos e recibos em PDF. Para as assinaturas oficiais (PDF), somente quem possui a insígnia Presidente / Co-presidente ou Tesoureiro(a) deposita e revoga sua assinatura digitalizada às cegas em seu cofre pessoal (Meu Perfil, sem nenhuma pré-visualização de imagem exibida na tela), enquanto Configuração > Identidade legal e Jurídico permite à Diretoria verificar se as assinaturas estão operacionais. Nenhuma assinatura é aplicada sem notificação prévia e validação pessoal de quem assina em cada documento. Assim que o documento for validado por quem assina em Meu Perfil ou na Tela Inicial, o PDF assinado fica disponível para download e envio direto por e-mail na ficha da apresentação em Difusão.'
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
        fr: "Ajouter le RIB/IBAN et vérifier l'état des signatures officielles (déposées dans Mon Profil)",
        pt: 'Adicionar os dados bancários e conferir o status das assinaturas oficiais (depositadas em Meu Perfil)'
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
