/**
 * Sous-module Seed Démo : Configuration complète et bilingue (`FR` | `PT-BR`)
 * de la Vitrine publique `Mostrador` pour « Maracatu Na Chuva ».
 */

import {
  DEMO_SVG_BANNER,
  DEMO_SVG_STAGE,
  DEMO_SVG_COSTUME
} from './demoSeedHelpers.js';

export function buildDemoMostradorPublicTheme() {
  return {
    isPublished: true,
    associationName: 'Maracatu Na Chuva',
    primaryColor: '#c05621',
    secondaryColor: '#2d6a4f',
    backgroundColor: '#F4ECD8',
    textColor: '#181716',
    buttonBgColor: '#c05621',
    buttonTextColor: '#FFFFFF',
    headingFont: 'Oswald',
    bodyFont: 'Roboto',
    logoUrl: '/brandings/logo-nachuva-pur.svg',
    publicHeroImage: '',
    heroImageUrl: '',
    galleryPhotos: [DEMO_SVG_BANNER, DEMO_SVG_STAGE, DEMO_SVG_COSTUME],
    gallery: [DEMO_SVG_BANNER, DEMO_SVG_STAGE, DEMO_SVG_COSTUME],
    galleryImages: [
      {
        url: DEMO_SVG_BANNER,
        caption: 'Roda de Baque Virado au coucher du soleil sur la Ria',
        captionPt: 'Roda de Baque Virado ao pôr do sol na Ria'
      },
      {
        url: DEMO_SVG_STAGE,
        caption: 'Cortejo sur les quais de la Ria',
        captionPt: 'Cortejo no cais da Ria'
      },
      {
        url: DEMO_SVG_COSTUME,
        caption: 'Atelier lutherie & costumes au Hangar',
        captionPt: 'Oficina de lutheria e figurinos no Hangar'
      }
    ],
    publicCatchphrase: 'Quand le baque réchauffe le crachin',
    publicCatchphrasePt: 'Quando o baque aquece a garoa',
    heroCatchphrase: 'Quand le baque réchauffe le crachin',
    heroCatchphrasePt: 'Quando o baque aquece a garoa',
    publicDescription: "Troupe de Maracatu de Baque Virado & Danse basée à Locoal-Mendon (Ria d'Étel).",
    publicDescriptionPt: "Coletivo de Maracatu de Baque Virado & Dança sediado em Locoal-Mendon (Ria d'Étel).",
    aboutText: "Née sur les rives de la Ria d'Étel, Maracatu Na Chuva rassemble 20 batuqueiras, batuqueiros et danseuses autour des rythmes du Pernambouc.",
    aboutTextPt: "Nascido às margens da Ria d'Étel, o Maracatu Na Chuva reúne 20 batuqueiras, batuqueiros e dançarinas em torno dos baques de Pernambuco.",
    publicContactEmail: 'contact@maracatu-nachuva.bzh',
    publicContactPhone: '06 01 02 03 04',
    afficherVieAssociative: true,
    afficherRecrutement: true,
    afficherGalerie: true,
    afficherAgenda: true,
    enableOrganizerSection: true,
    afficherNewsletter: true,
    dossierPresentationUrl: '/demo-docs/dossier-presentation-nachuva.svg',
    ficheTechniqueUrl: '/demo-docs/fiche-technique-nachuva.svg',
    planSceneUrl: '/demo-docs/plan-scene-nachuva.svg',
    kitPresseUrl: '/demo-docs/kit-presse-nachuva.svg',
    socialLinks: {
      instagram: 'https://instagram.com/maracatu.nachuva.demo',
      facebook: 'https://facebook.com/maracatu.nachuva.demo',
      youtube: 'https://youtube.com/@maracatunachuvademo',
      spotify: 'https://open.spotify.com/artist/maracatunachuvademo'
    },
    formulesRecrutement: [
      {
        id: 'demo_formule_percussion',
        icone: '🥁',
        titre: 'Formule Percussion — Batuque',
        titrePt: 'Modalidade Percussão — Batuque',
        tarif: '60 € / an',
        tarifPt: '60 € / ano',
        description: 'Répétitions hebdomadaires d\'Alfaia, Caixa, Gonguê, Agbê et Mineiro, ouvertes aux débutants.',
        descriptionPt: 'Ensaios semanais de Alfaia, Caixa, Gonguê, Agbê e Mineiro, abertos a iniciantes.',
        descriptionDetaillee: 'Chaque jeudi de 19h30 à 22h au Hangar de l\'Isthme. Prêt d\'instrument inclus la première saison et accès complet à l\'espace membre Organizador.',
        descriptionDetailleePt: 'Toda quinta-feira das 19h30 às 22h no Hangar de l\'Isthme. Empréstimo de instrumento incluso na primeira temporada e acesso completo ao Organizador.',
        avantages: [
          'Prêt d\'instrument inclus au local',
          'Accès aux répétitions & cortejos',
          'Accès complet à l\'espace membre Organizador'
        ],
        avantagesPt: [
          'Empréstimo de instrumento incluso no espaço',
          'Acesso aos ensaios e cortejos',
          'Acesso completo à Área do Integrante Organizador'
        ]
      },
      {
        id: 'demo_formule_danse',
        icone: '💃',
        titre: 'Formule Danse & Chant',
        titrePt: 'Modalidade Dança & Canto',
        tarif: '35 € / an',
        tarifPt: '35 € / ano',
        description: 'Expression scénique, danses traditionnelles du Pernambouc et chœur de Toadas.',
        descriptionPt: 'Expressão cênica, danças tradicionais de Pernambuco e coro de Toadas.',
        descriptionDetaillee: 'Travail chorégraphique, posture de cortejo et chants polyphoniques en lien direct avec la section percussions et la costumerie.',
        descriptionDetailleePt: 'Trabalho coreográfico, postura de cortejo e cantos polifônicos em sintonia direta com a percussão e o acervo de figurinos.',
        avantages: [
          'Ateliers hebdomadaires Danse & Toadas',
          'Costumes de scène fournis pour les sorties',
          'Ouvert à tous les niveaux'
        ],
        avantagesPt: [
          'Oficinas semanais de Dança e Toadas',
          'Figurinos de palco fornecidos nas apresentações',
          'Aberto a todos os níveis'
        ]
      },
      {
        id: 'demo_formule_complete',
        icone: '✨',
        titre: 'Formule Complète & Soutien',
        titrePt: 'Modalidade Completa & Apoio',
        tarif: '80 € / an',
        tarifPt: '80 € / ano',
        description: 'Accès illimité Percussions + Danse + Chant + ateliers lutherie et masterclasses invités.',
        descriptionPt: 'Acesso ilimitado a Percussão + Dança + Canto + oficinas de lutheria e vivências com mestres convidados.',
        descriptionDetaillee: 'La formule idéale pour explorer toutes les facettes du Maracatu de Baque Virado tout en soutenant la lutherie artisanale de la troupe.',
        descriptionDetailleePt: 'A modalidade ideal para vivenciar todas as vertentes do Maracatu de Baque Virado e apoiar a lutheria artesanal do coletivo.',
        avantages: [
          'Tous les ateliers Percussions, Danse & Chant',
          'Priorité sur les stages & masterclasses',
          'Soutien direct à la lutherie artisanale'
        ],
        avantagesPt: [
          'Todas as oficinas de Percussão, Dança e Canto',
          'Prioridade em vivências e masterclasses',
          'Apoio direto à lutheria artesanal'
        ]
      }
    ],
    membershipTiers: [
      { id: 'tier_plein', title: 'Adhésion Plein Tarif', titlePt: 'Adesão Inteira', price: '60 € / an', pricePt: '60 € / ano', description: 'Répétitions hebdomadaires, prêt instrument au local et accès complet Organizador.', descriptionPt: 'Ensaios semanais, empréstimo de instrumento e acesso completo ao Organizador.' },
      { id: 'tier_reduit', title: 'Tarif Réduit / Étudiant', titlePt: 'Meia-entrada / Estudante', price: '35 € / an', pricePt: '35 € / ano', description: 'Même accès complet aux répétitions, ateliers et sorties publiques.', descriptionPt: 'Mesmo acesso completo aos ensaios, oficinas e apresentações públicas.' },
      { id: 'tier_soutien', title: 'Membre Soutien & Amis', titlePt: 'Sócio Apoiador & Amigos', price: '20 € / an', pricePt: '20 € / ano', description: 'Soutien à la lutherie artisanale et invitations aux concerts de la Ria.', descriptionPt: 'Apoio à lutheria artesanal e convites para os shows da Ria.' }
    ],
    bureauMembres: [
      { nom: 'Mestre da Ria', role: 'Direction artistique & Président', rolePt: 'Direção artística e Presidente' },
      { nom: 'Gaëlle-Dandara Le Gall', role: 'Trésorière & Costumerie', rolePt: 'Tesoureira e Figurinos' },
      { nom: 'Rozenn Le Guen', role: 'Secrétaire générale', rolePt: 'Secretária-geral' }
    ]
  };
}
