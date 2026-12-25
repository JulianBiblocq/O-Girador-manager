/**
 * Pôle 2 du Manuel Interactif d'Organizador (`or-04` à `or-06`) :
 * Répertoire, Éditeur Toada Grammaire Vocale v2, Bula MusicXML 4.0 & Jeux pédagogiques.
 */
import { buildLightGuideMedia } from '../guideHelpers.js';

export const ORGANIZADOR_POLE_2 = Object.freeze({
  id: 'pole-2',
  num: '02',
  title: Object.freeze({
    fr: 'Répertoire, Toadas v2 & Pédagogie',
    pt: 'Repertório, Toadas v2 & Pedagogia'
  }),
  subtitle: Object.freeze({
    fr: 'Varal, éditeur Toada Grammaire Vocale v2, partitions Bula et défis pédagogiques du Mestre.',
    pt: 'Varal, editor de Toada Gramática Vocal v2, partituras Bula e desafios pedagógicos do Mestre.'
  }),
  cards: Object.freeze([
    Object.freeze({
      id: 'or-04',
      code: 'OR-04',
      poleId: 'pole-2',
      level: 'mestre',
      title: Object.freeze({
        fr: 'Répertoire Varal & éditeur Toada (Grammaire Vocale v2)',
        pt: 'Repertório Varal & editor de Toada (Gramática Vocal v2)'
      }),
      goal: Object.freeze({
        fr: 'Éditer des chants précis en synchronisant paroles, rôles Puxador/Coro et placement exact des temps.',
        pt: 'Editar cantos precisos sincronizando letra, papéis Puxador/Coro e posição exata dos tempos.'
      }),
      context: Object.freeze({
        fr: 'La Grammaire Vocale v2 attribue un rôle unique à chaque symbole : 0/𝄽 silence, _ tenue/mélisme, - coupe syllabique liée à <u>, \' élision et / soudure de durée.',
        pt: 'A Gramática Vocal v2 dá função única a cada símbolo: 0/𝄽 silêncio, _ sustentação/melisma, - sílaba ligada a <u>, \' elisão e / ligadura de duração.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Saisissez les paroles en mode Texte (*Puxador*, Coro, ***Tutti***) puis ouvrez l’outil Coller par lot si nécessaire.',
          'Basculez en mode Poser les Temps pour cliquer les temps 1..4 ou insérer une Pause du Batuque.',
          'Consultez la Légende v2 et l’Atelier Papier pour imprimer des fiches de répétition prêtes à annoter.'
        ]),
        pt: Object.freeze([
          'Digite a letra no modo Texto (*Puxador*, Coro, ***Tutti***) ou use Colar em lote para agilizar.',
          'Alterne para Marcar os Tempos para posicionar tempos 1..4 ou inserir uma Pausa do Batuque.',
          'Abra a Legenda v2 e a Oficina Papel para imprimir folhas prontas para o ensaio.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Dans parolesOriginales, chaque balise <u> reste reliée en 1:1 aux tirets syllabiques de l’Atelier Papier.',
        pt: 'Em parolesOriginales, cada marcação <u> corresponde 1:1 aos hífens silábicos da Oficina Papel.'
      }),
      media: buildLightGuideMedia(
        'or-04',
        'video',
        'Éditeur musical de Toada et légende Grammaire Vocale v2 dans Organizador',
        'Editor musical de Toada e legenda Gramática Vocal v2 no Organizador'
      )
    }),
    Object.freeze({
      id: 'or-05',
      code: 'OR-05',
      poleId: 'pole-2',
      level: 'member',
      title: Object.freeze({
        fr: 'Partitions percussions Bula (MusicXML 4.0) & mode gaucher',
        pt: 'Partituras Bula de percussão (MusicXML 4.0) & modo canhoto'
      }),
      goal: Object.freeze({
        fr: 'Lire, partager et imprimer des partitions lisibles par pupitre avec légende dynamique bilingue.',
        pt: 'Ler, compartilhar e imprimir partituras claras por naipe com legenda dinâmica bilíngue.'
      }),
      context: Object.freeze({
        fr: 'Le lecteur Bula prend en charge les équipements réels du groupe, l’inversion gaucher et l’export PDF / MusicXML 4.0.',
        pt: 'O leitor Bula suporta equipamentos reais do grupo, inversão para canhotos e exportação PDF / MusicXML 4.0.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Ouvrez une fiche morceau du Répertoire et sélectionnez votre pupitre pour afficher sa partition.',
          'Activez la légende dynamique Bula ou basculez la lecture en mode gaucher si besoin.',
          'Exportez la partition en PDF propre pour votre classeur ou votre pupitre hors-ligne.'
        ]),
        pt: Object.freeze([
          'Abra uma ficha no Repertório e escolha seu naipe para exibir a partitura correspondente.',
          'Ative a legenda dinâmica Bula ou alterne para leitura canhota se precisar.',
          'Exporte a partitura em PDF limpo para estudar fora da rede.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Chaque élève peut signaler son niveau d’aisance ou cocher « Révision souhaitée » directement sur la fiche.',
        pt: 'Cada aluno pode marcar seu domínio ou pedir revisão diretamente na ficha da música.'
      }),
      media: buildLightGuideMedia(
        'or-05',
        'image',
        'Lecteur de partitions percussions Bula et légende dynamique dans Organizador',
        'Leitor de partituras Bula e legenda dinâmica no Organizador'
      )
    }),
    Object.freeze({
      id: 'or-06',
      code: 'OR-06',
      poleId: 'pole-2',
      level: 'mestre',
      title: Object.freeze({
        fr: 'Défi Réflexe, Conducteur à trous & arbitrages Mestre',
        pt: 'Desafio Reflexo, Condutor com lacunas & ajustes do Mestre'
      }),
      goal: Object.freeze({
        fr: 'Renforcer la mémoire des appels du Mestre et suivre les scores collectifs avant les concerts.',
        pt: 'Fortalecer a memória das chamadas do Mestre e acompanhar os resultados antes dos shows.'
      }),
      context: Object.freeze({
        fr: 'Les surcharges Mestre (signalOverrides) priment toujours sur les réglages automatiques pour les repères, pauses et leurres.',
        pt: 'Os ajustes do Mestre (signalOverrides) têm prioridade absoluta sobre os padrões de marcos, pausas e distratores.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Configurez les appels interactifs et leurs leurres via signalOverrides sur la fiche morceau.',
          'Invitez les musiciens à lancer le Défi Réflexe « Temps 1 » ou le Conducteur à trous.',
          'Analysez la synthèse d’aisance par pupitre dans le tableau de bord Pédagogie du Mestre.'
        ]),
        pt: Object.freeze([
          'Configure chamadas interativas e distratores via signalOverrides na ficha da música.',
          'Convide os músicos a jogar o Desafio Reflexo « Tempo 1 » ou o Condutor com lacunas.',
          'Analise o painel de domínio por naipe na área pedagógica do Mestre.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Les scores Défi Réflexe et Conducteur sont stockés séparément des paliers de tempo d’entraînement progressif.',
        pt: 'As notas de Reflexo e Condutor ficam separadas dos níveis de andamento de treino progressivo.'
      }),
      media: buildLightGuideMedia(
        'or-06',
        'image',
        'Tableau de bord pédagogique Mestre, Défi Réflexe et Conducteur à trous',
        'Painel pedagógico do Mestre, Desafio Reflexo e Condutor com lacunas'
      )
    })
  ])
});
