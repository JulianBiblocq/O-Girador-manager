import { makeGuide } from './guideHelpers.js';

/**
 * Guides bilingues (FR / PT-BR) des 5 sous-onglets du Pôle Studio :
 * `studio-social`, `newsletter`, `varal-photos`, `studio-communication`, `studio-lexique`.
 */
export const studioTabsGuides = {
  'studio-social': makeGuide({
    fr: {
      title: '📱 Réseaux & Médias : Atelier de Publications',
      description: 'Préparation complète des publications Instagram, Facebook et Affiche Cordel : événements à venir, rétrospectives passées ou posts libres, carrousel multi-photos, mise en forme Unicode et validation entre pairs.',
      steps: [
        'Choisissez le sujet (À venir, Passés par saison ou Publication libre) : annoncez une prochaine date, publiez une rétrospective de la répétition ou du concert de la veille (texte adapté sans horaire dépassé, accessible aussi en 1 clic depuis une fiche de l’Agenda via « Préparer la publication »), ou rédigez un post libre.',
        'Assemblez un carrousel multi-photos : importez plusieurs clichés ou piochez dans la médiathèque, définissez la photo de couverture et ordonnez votre carrousel.',
        'Soignez la légende (Unicode & Lexique) : appliquez le Gras/Italique compatible réseaux sociaux, insérez emojis, @mentions partenaires, termes du lexique et hashtags officiels sans écraser votre brouillon.',
        'Prévisualisez, faites valider entre pairs et exportez : vérifiez le rendu Instagram / Facebook / Affiche Cordel, soumettez au salon Porte-Voix dédié (validation par les coéquipiers porteurs du même badge — à 100 % ou dès le 1er accord — avec délai d’auto-validation paramétrable via ⚙️ Régler le circuit, rappel sur leur Accueil et option de forçage), puis copiez la légende et partagez ou téléchargez toutes les photos en 1 clic.'
      ]
    },
    pt: {
      title: '📱 Redes & Mídias: Oficina de Publicações',
      description: 'Preparação completa de postagens para Instagram, Facebook e Cartaz Cordel: eventos futuros, retrospectivas de datas passadas ou publicações livres, carrossel multifotos, formatação Unicode e validação entre pares.',
      steps: [
        'Escolha o assunto (Próximos, Passados por temporada ou Publicação livre): divulgue uma próxima data, publique uma retrospectiva do ensaio ou show da véspera (texto adaptado sem horário já vencido, acessível também em 1 clique pela ficha da Programação via « Preparar publicação »), ou redija um post livre.',
        'Monte um carrossel multifotos: importe várias imagens ou escolha no acervo de fotos, defina a foto de capa e ordene o carrossel.',
        'Capriche na legenda (Unicode e Glossário): aplique Negrito/Itálico compatível com redes sociais, insira emojis, @menções de parceiros, termos do glossário e hashtags oficiais sem sobrescrever seu rascunho.',
        'Pré-visualize, valide entre pares e exporte: confira o visual Instagram / Facebook / Cartaz Cordel, envie ao canal dedicado do Porta-Voz (validação pelos colegas com a mesma insígnia — 100 % ou já no 1º acordo — com prazo de autovalidação configurável em ⚙️ Ajustar circuito, lembrete na Tela Inicial e opção de aprovação forçada), depois copie a legenda e compartilhe ou baixe todas as fotos em 1 clique.'
      ]
    },
    targets: [
      'studio-social-mode-selector',
      'studio-social-media-manager',
      'studio-social-caption-editor',
      'studio-social-preview-validation'
    ]
  }),

  newsletter: makeGuide({
    fr: {
      title: '📰 Compositeur de Lettres d’Information',
      description: 'Assemblage éditorial des infolettres publiques mêlant mot d’accueil, agenda des concerts à venir et souvenirs illustrés.',
      steps: [
        'Rédigez le texte d’ouverture et le fil conducteur de votre lettre d’information.',
        'Cochez les prochaines dates publiques et les retours en images à mettre en avant.',
        'Prévisualisez le rendu complet puis exportez ou transmettez la campagne vers Brevo.'
      ]
    },
    pt: {
      title: '📰 Compositor de Boletins Informativos',
      description: 'Montagem editorial dos informativos públicos reunindo mensagem de abertura, agenda de shows e memórias fotográficas.',
      steps: [
        'Escreva o texto de boas-vindas e o destaque principal da edição.',
        'Selecione as próximas apresentações públicas e os registros de eventos passados.',
        'Pré-visualize o boletim completo e exporte a campanha para disparo no Brevo.'
      ]
    }
  }),

  'varal-photos': makeGuide({
    fr: {
      title: '📸 Médiathèque Photos & Passerelle Cloud',
      description: 'Centralisation du stockage Cloud externe (Framaspace, Drive, Dropbox), collecte par QR code et publication sur le Varal Photos.',
      steps: [
        'Configurez le dossier Cloud racine de l’association pour un accès direct de l’équipe.',
        'Rattachez aux événements leurs liens de collecte publique et éditez les QR codes d’affiche.',
        'Publiez les albums triés pour alimenter le Varal Photos des membres et Mostrador.'
      ]
    },
    pt: {
      title: '📸 Acervo de Fotos & Conexão Cloud',
      description: 'Centralização do armazenamento externo (Framaspace, Drive, Dropbox), coleta por QR code e publicação no Varal de Fotos.',
      steps: [
        'Configure a pasta Cloud principal da associação para acesso rápido da equipe.',
        'Vincule aos eventos os links de envio público e gere os QR codes de divulgação.',
        'Publique os álbuns selecionados no Varal de Fotos dos membros e no Mostrador.'
      ]
    },
    targets: ['studio-cloud-root', 'studio-events-media-table', 'studio-varal-photos-rope']
  }),

  'studio-communication': makeGuide({
    fr: {
      title: '📣 Communication, Presse & Synchronisation Brevo',
      description: 'Pilotage des campagnes promotionnelles, suivi des listes d’abonnés à l’infolettre et coordination des supports presse.',
      steps: [
        'Vérifiez la synchronisation de votre liste d’abonnés publics avec votre compte Brevo.',
        'Planifiez vos jalons d’annonces avant chaque concert majeur ou rentrée associative.',
        'Maintenez en cohérence vos éléments presse avec l’espace organisateur de Mostrador.'
      ]
    },
    pt: {
      title: '📣 Comunicação, Imprensa & Integração Brevo',
      description: 'Coordenação de campanhas de divulgação, gestão da lista de inscritos no informativo e alinhamento de materiais de imprensa.',
      steps: [
        'Confira a sincronização da lista de inscritos públicos com sua conta Brevo.',
        'Planeje o cronograma de divulgação antes de grandes shows ou oficinas abertas.',
        'Mantenha os materiais de imprensa alinhados ao espaço do contratante no Mostrador.'
      ]
    }
  }),

  'studio-lexique': makeGuide({
    fr: {
      title: '📖 Lexique Culturel, Mentions (@) & Hashtags',
      description: 'Référentiel éditorial partagé garantissant un vocabulaire culturel juste (noms d’instruments, rythmes, chants et traditions), des comptes @ vérifiés et des hashtags homogènes.',
      steps: [
        'Enregistrez dans le carnet de mentions les identifiants @ des partenaires, photographes et nations amies.',
        'Définissez les équivalences culturelles recommandées afin d’éviter toute approximation lexicale dans vos publications.',
        'Configurez vos grappes de hashtags récurrents injectables en un clic dans l’atelier Réseaux & Médias.'
      ]
    },
    pt: {
      title: '📖 Glossário Cultural, Menções (@) & Hashtags',
      description: 'Referência editorial compartilhada garantindo vocabulário cultural fiel (nomes de instrumentos, ritmos, cantos e tradições), perfis @ corretos e hashtags padronizadas.',
      steps: [
        'Cadastre no catálogo de menções os perfis @ de parceiros, fotógrafos e grupos amigos.',
        'Defina os termos culturais recomendados para preservar o rigor tradicional nas publicações.',
        'Configure seus conjuntos de hashtags recorrentes prontos para inserir em um clique nas postagens.'
      ]
    },
    targets: ['studio-lexique-mentions', 'studio-lexique-vocab', 'studio-lexique-hashtags']
  })
};
