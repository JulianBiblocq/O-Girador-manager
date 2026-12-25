/**
 * Pôle 2 du Manuel Interactif de Mostrador (`mo-04` à `mo-06`) :
 * Histoire culturelle, Galerie HD, Réseaux sociaux & Infolettre publique.
 */
import { buildLightGuideMedia } from '../guideHelpers.js';

export const MOSTRADOR_POLE_2 = Object.freeze({
  id: 'pole-2',
  num: '02',
  title: Object.freeze({
    fr: 'Histoire, Galerie & Réseaux',
    pt: 'História, Galeria & Redes'
  }),
  subtitle: Object.freeze({
    fr: 'Récit du collectif, visuels de scène, canaux sociaux officiels et inscription à l’infolettre.',
    pt: 'Trajetória do coletivo, fotos de palco, canais sociais oficiais e inscrição no informativo.'
  }),
  cards: Object.freeze([
    Object.freeze({
      id: 'mo-04',
      code: 'MO-04',
      poleId: 'pole-2',
      level: 'visitor',
      title: Object.freeze({
        fr: 'Présentation culturelle, histoire & vie associative',
        pt: 'Apresentação cultural, história & vida associativa'
      }),
      goal: Object.freeze({
        fr: 'Raconter l’identité artistique, l’ancrage territorial et les pupitres de votre groupe.',
        pt: 'Contar a identidade artística, o vínculo local e os naipes do seu grupo.'
      }),
      context: Object.freeze({
        fr: 'Les textes de présentation supportent le français et le portugais brésilien pour toucher tous vos publics.',
        pt: 'Os textos de apresentação aceitam francês e português brasileiro para alcançar todo o público.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Rédigez une accroche courte résumant votre univers musical et votre ville.',
          'Développez l’histoire du collectif, la direction artistique et la répartition des sections.',
          'Mettez en avant le Bureau ou la Mestria si vous souhaitez afficher l’équipe référente.'
        ]),
        pt: Object.freeze([
          'Escreva uma frase curta resumindo seu universo musical e sua cidade.',
          'Detalhe a história do coletivo, a direção artística e os naipes participantes.',
          'Destaque a Diretoria ou a Mestria se desejar apresentar a equipe responsável.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Des phrases courtes et concrètes facilitent la lecture rapide par les programmateurs culturels.',
        pt: 'Frases curtas e diretas facilitam a leitura rápida por produtores culturais.'
      }),
      media: buildLightGuideMedia(
        'mo-04',
        'video',
        'Section Présentation et histoire du groupe sur Mostrador',
        'Seção Apresentação e história do grupo no Mostrador'
      )
    }),
    Object.freeze({
      id: 'mo-05',
      code: 'MO-05',
      poleId: 'pole-2',
      level: 'comms',
      title: Object.freeze({
        fr: 'Galerie photo HD & souvenirs de cortèges',
        pt: 'Galeria de fotos HD & registros de cortejos'
      }),
      goal: Object.freeze({
        fr: 'Transmettre l’énergie de la scène et valoriser les photographies officielles de la troupe.',
        pt: 'Transmitir a energia do palco e valorizar as fotos oficiais do grupo.'
      }),
      context: Object.freeze({
        fr: 'Chaque photo peut recevoir une légende bilingue FR / PT-BR et un ordre d’affichage maîtrisé.',
        pt: 'Cada imagem aceita legenda bilíngue FR / PT-BR e ordenação personalizada.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Ajoutez des photos nettes et lumineuses représentant vos sorties, ateliers et costumes.',
          'Renseignez les légendes et crédits photographes dans l’onglet Galerie d’Organizador.',
          'Placez votre cliché horizontal le plus marquant en première position.'
        ]),
        pt: Object.freeze([
          'Envie fotos nítidas e iluminadas mostrando apresentações, oficinas e figurinos.',
          'Preencha legendas e créditos fotográficos na aba Galeria do Organizador.',
          'Coloque sua foto horizontal mais forte na primeira posição.'
        ])
      }),
      tip: Object.freeze({
        fr: 'En Mode Démo, la galerie fonctionne 100 % hors-ligne avec des visuels vectoriels autonomes.',
        pt: 'No Modo Demo, a galeria funciona 100% offline com ilustrações vetoriais próprias.'
      }),
      media: buildLightGuideMedia(
        'mo-05',
        'image',
        'Galerie photo HD bilingue sur la vitrine Mostrador',
        'Galeria de fotos HD bilíngue na vitrine Mostrador'
      )
    }),
    Object.freeze({
      id: 'mo-06',
      code: 'MO-06',
      poleId: 'pole-2',
      level: 'comms',
      title: Object.freeze({
        fr: 'Réseaux sociaux officiels & infolettre publique',
        pt: 'Redes sociais oficiais & informativo público'
      }),
      goal: Object.freeze({
        fr: 'Prolonger la visite en reliant vos communautés sociales et en fidélisant le public.',
        pt: 'Manter contato com o público conectando suas redes oficiais e o cadastro de novidades.'
      }),
      context: Object.freeze({
        fr: 'Mostrador affiche automatiquement uniquement les réseaux renseignés (Instagram, Facebook, YouTube, Spotify, TikTok, etc.).',
        pt: 'O Mostrador exibe automaticamente apenas os canais preenchidos (Instagram, Facebook, YouTube, Spotify, TikTok etc.).'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Saisissez les URLs officielles de vos réseaux dans l’onglet Réseaux & Infolettre.',
          'Activez la section Infolettre pour permettre aux visiteurs de suivre vos prochaines dates.',
          'Vérifiez que le lien « Espace membre » redirige proprement vers Organizador.'
        ]),
        pt: Object.freeze([
          'Informe os links oficiais das redes na aba Redes & Informativo.',
          'Ative a seção Informativo para que visitantes acompanhem as próximas datas.',
          'Confira se o botão « Área do integrante » direciona corretamente para o Organizador.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Un seul bouton discret donne accès à l’espace membre sans alourdir la navigation publique.',
        pt: 'Um único botão discreto abre a área do integrante sem poluir a vitrine pública.'
      }),
      media: buildLightGuideMedia(
        'mo-06',
        'image',
        'Liens réseaux sociaux officiels et infolettre sur Mostrador',
        'Links de redes sociais oficiais e informativo no Mostrador'
      )
    })
  ])
});
