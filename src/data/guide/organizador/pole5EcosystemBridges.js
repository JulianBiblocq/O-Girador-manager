/**
 * Pôle 5 du Manuel Interactif d'Organizador — Partie 1 (`or-13` & `or-14`) :
 * Ponts `pont-organizador-mostrador` et `pont-organizador-afinador`.
 */
import { buildLightGuideMedia } from '../guideHelpers.js';

export const ORGANIZADOR_POLE_5_PART_1 = Object.freeze([
  Object.freeze({
    id: 'or-13',
    code: 'OR-13',
    poleId: 'pole-5',
    level: 'mestre',
    bridgeId: 'pont-organizador-mostrador',
    title: Object.freeze({
      fr: 'Piloter Mostrador en 1 clic (Agenda, Dossiers Pro & Bénévoles)',
      pt: 'Controlar o Mostrador em 1 clique (Agenda, Dossiês Pro & Voluntários)'
    }),
    goal: Object.freeze({
      fr: 'Publier dates, galerie et dossiers techniques sur votre vitrine sans aucune double saisie.',
      pt: 'Publicar datas, galeria e dossiês técnicos na sua vitrine sem nenhum retrabalho.'
    }),
    context: Object.freeze({
      fr: 'Envoie : dates publiques confirmées, thème, galerie et PDF pro vers Mostrador. Reçoit : demandes de devis dans gigs_pipeline et candidatures bénévoles.',
      pt: 'Envia: datas públicas confirmadas, tema, galeria e PDFs pro para o Mostrador. Recebe: pedidos de orçamento em gigs_pipeline e inscrições de voluntários.'
    }),
    steps: Object.freeze({
      fr: Object.freeze([
        'Dans le pôle Mostrador d’Organizador, renseignez nom, description SEO, couleurs et liens réseaux.',
        'Déposez vos 4 ressources pro (dossier artistique, fiche technique, plan de scène, kit presse).',
        'Cochez « Publier sur la vitrine » sur vos prestations confirmées : elles paraissent aussitôt en ligne.'
      ]),
      pt: Object.freeze([
        'No polo Mostrador do Organizador, ajuste nome, descrição SEO, cores e redes sociais.',
        'Envie os 4 materiais pro (portfólio, ficha técnica, mapa de palco, kit de imprensa).',
        'Marque « Publicar na vitrine » nos shows confirmados para exibi-los imediatamente.'
      ])
    }),
    tip: Object.freeze({
      fr: 'Les répétitions internes et options non confirmées ne sont jamais exposées sur Mostrador.',
      pt: 'Ensaios internos e opções não confirmadas nunca aparecem no Mostrador.'
    }),
    media: buildLightGuideMedia(
      'or-13',
      'video',
      'Pont Organizador ↔ Mostrador : publication des dates publiques et retour devis',
      'Ponte Organizador ↔ Mostrador: publicação de datas públicas e retorno de orçamentos'
    )
  }),
  Object.freeze({
    id: 'or-14',
    code: 'OR-14',
    poleId: 'pole-5',
    level: 'mestre',
    bridgeId: 'pont-organizador-afinador',
    title: Object.freeze({
      fr: 'Synchroniser fûts en pouces & diapason officiel avec Afinador',
      pt: 'Sincronizar tambores em polegadas & diapasão oficial com Afinador'
    }),
    goal: Object.freeze({
      fr: 'Garantir un accordage homogène sur tout le parc de la troupe sans ressaisir un seul diamètre.',
      pt: 'Garantir afinação homogênea em todo o acervo do grupo sem redigitar nenhum diâmetro.'
    }),
    context: Object.freeze({
      fr: 'Envoie : inventaire réel en pouces, peaux, tirants et séries multiples vers Afinador. Reçoit : diapason officiel referencePitchHz [415–466 Hz] du groupe.',
      pt: 'Envia: inventário real em polegadas, peles, tirantes e séries para o Afinador. Recebe: diapasão oficial referencePitchHz [415–466 Hz] do grupo.'
    }),
    steps: Object.freeze({
      fr: Object.freeze([
        'Complétez les diamètres en pouces et le nombre de tirants de chaque fût dans l’inventaire Organizador.',
        'Ouvrez Afinador via le lanceur d’applications : vos séries physiques et numéros sont chargés automatiquement.',
        'Validez le diapason officiel sur la cloche dans Afinador : le badge Hz s’actualise aussitôt dans Organizador.'
      ]),
      pt: Object.freeze([
        'Preencha diâmetros em polegadas e quantidade de tirantes de cada tambor no inventário.',
        'Abra o Afinador pelo lançador de aplicativos: séries e números chegam automaticamente.',
        'Confirme o diapasão oficial na campana do Afinador: o selo Hz atualiza na hora no Organizador.'
      ])
    }),
    tip: Object.freeze({
      fr: 'Chaque série physique (ex. Tarols 14" Baque vs Agudo) conserve ses propres cibles acoustiques.',
      pt: 'Cada série física (ex.: Taróis 14" Baque vs Agudo) preserva seus próprios alvos acústicos.'
    }),
    media: buildLightGuideMedia(
      'or-14',
      'image',
      'Pont Organizador ↔ Afinador : parc instrumental en pouces et badge diapason Hz',
      'Ponte Organizador ↔ Afinador: acervo em polegadas e selo diapasão Hz'
    )
  })
]);
