/**
 * Pôle 5 du Manuel Interactif d'Organizador — Partie 2 (`or-15` & `or-16`) :
 * Ponts `pont-organizador-sequenciador`, `pont-organizador-cantador`,
 * `pont-dancador-organizador` et `pont-orquestrador-sso-axe`.
 */
import { buildLightGuideMedia } from '../guideHelpers.js';

export const ORGANIZADOR_POLE_5_PART_2 = Object.freeze([
  Object.freeze({
    id: 'or-15',
    code: 'OR-15',
    poleId: 'pole-5',
    level: 'member',
    bridgeId: 'pont-organizador-sequenciador',
    bridgeAlias: 'pont-organizador-cantador',
    title: Object.freeze({
      fr: 'Relier Répertoire, Sequenciador & Cantador (paliers & Toadas)',
      pt: 'Conectar Repertório, Sequenciador & Cantador (níveis & Toadas)'
    }),
    goal: Object.freeze({
      fr: 'Lancer les exercices de tempo et les prises vocales directement depuis la fiche morceau du Répertoire.',
      pt: 'Abrir exercícios de andamento e gravações vocais direto da ficha musical no Repertório.'
    }),
    context: Object.freeze({
      fr: 'Reçoit : entraînements /trainings de Sequenciador, packs Toadas et tonalité verrouillée de Cantador. Envoie : nomenclature des pupitres, paroles syllabiques et diapason.',
      pt: 'Recebe: treinos /trainings do Sequenciador, pacotes de Toadas e tom travado do Cantador. Envia: nomenclatura dos naipes, letras silábicas e diapasão.'
    }),
    steps: Object.freeze({
      fr: Object.freeze([
        'Associez l’identifiant preset Sequenciador et la Toada Cantador sur la fiche morceau.',
        'Cliquez sur un palier TrainingCompactCard pour ouvrir l’exercice pré-paramétré via SSO.',
        'Observez les paliers validés et la tonalité de troupe synchronisés automatiquement.'
      ]),
      pt: Object.freeze([
        'Vincule o preset do Sequenciador e a Toada do Cantador na ficha da música.',
        'Clique em um nível no cartão TrainingCompactCard para abrir o treino via SSO.',
        'Acompanhe os níveis concluídos e a tonalidade oficial sincronizados automaticamente.'
      ])
    }),
    tip: Object.freeze({
      fr: 'Règle Zéro Bloc Vide : si aucun entraînement n’est rattaché à un morceau, aucun encart fantôme n’apparaît.',
      pt: 'Regra Zero Bloco Vazio: se não houver treino vinculado, nenhum quadro vazio é exibido.'
    }),
    media: buildLightGuideMedia(
      'or-15',
      'image',
      'Pont Organizador ↔ Sequenciador & Cantador : paliers d’entraînement et Toadas',
      'Ponte Organizador ↔ Sequenciador & Cantador: níveis de treino e Toadas'
    )
  }),
  Object.freeze({
    id: 'or-16',
    code: 'OR-16',
    poleId: 'pole-5',
    level: 'member',
    bridgeId: 'pont-dancador-organizador',
    bridgeAlias: 'pont-orquestrador-sso-axe',
    title: Object.freeze({
      fr: 'Chorégraphies Dançador & Moyeu SSO 1 clic Orquestrador',
      pt: 'Coreografias Dançador & Hub SSO 1 clique Orquestrador'
    }),
    goal: Object.freeze({
      fr: 'Relier les chorégraphies aux sorties du groupe et naviguer dans les 7 applications sans ressaisir son mot de passe.',
      pt: 'Ligar coreografias aos shows do grupo e navegar pelos 7 aplicativos sem redigitar a senha.'
    }),
    context: Object.freeze({
      fr: 'Dançador renvoie le lien chorégraphie, l’ouverture Table Mestre / Lecteur Élève et les quiz Danse. Orquestrador fournit le jeton SSO, le sceau combiné et les Points d’Axé.',
      pt: 'O Dançador envia o vínculo coreográfico, abertura Mestre/Aluno e quizzes de Dança. O Orquestrador fornece token SSO, selo combinado e Pontos de Axé.'
    }),
    steps: Object.freeze({
      fr: Object.freeze([
        'Ouvrez le lanceur d’applications dans la barre supérieure pour basculer vers Dançador ou Orquestrador en SSO.',
        'Sur une fiche morceau ou un événement, ouvrez directement la chorégraphie associée selon votre rôle.',
        'Retrouvez votre sceau de troupe unifié et vos partages communautaires Terreiro dans Orquestrador.'
      ]),
      pt: Object.freeze([
        'Abra o lançador na barra superior para saltar para Dançador ou Orquestrador via SSO.',
        'Em uma música ou evento, abra diretamente a coreografia ligada conforme o seu papel.',
        'Confira seu selo do grupo unificado e as partilhas Terreiro no Orquestrador.'
      ])
    }),
    tip: Object.freeze({
      fr: 'Sur les écrans internes d’Organizador, l’en-tête affiche toujours le sceau combiné de votre association.',
      pt: 'Nas telas internas do Organizador, o cabeçalho exibe sempre o selo combinado da associação.'
    }),
    media: buildLightGuideMedia(
      'or-16',
      'image',
      'Pont Dançador ↔ Organizador et lanceur SSO Orquestrador avec sceau combiné',
      'Ponte Dançador ↔ Organizador e lançador SSO Orquestrador com selo combinado'
    )
  })
]);

export const ORGANIZADOR_POLE_5 = Object.freeze({
  id: 'pole-5',
  num: '05',
  title: Object.freeze({
    fr: 'Ponts avec l’Écosystème O Girador',
    pt: 'Pontes com o Ecossistema O Girador'
  }),
  subtitle: Object.freeze({
    fr: 'Flux bidirectionnels réels avec Mostrador, Afinador, Sequenciador, Cantador, Dançador et Orquestrador.',
    pt: 'Fluxos bidirecionais reais com Mostrador, Afinador, Sequenciador, Cantador, Dançador e Orquestrador.'
  }),
  cards: Object.freeze([])
});
