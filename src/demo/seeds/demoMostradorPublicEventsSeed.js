/**
 * Sous-module Seed Démo : prestations publiques supplémentaires pour la vitrine Mostrador
 * (1 prestation confirmée à venir + 2 prestations publiques passées alimentant `pastEvents`).
 */

import {
  DEMO_GROUP_ID,
  getRelativeIsoDateTime,
  DEMO_SVG_BANNER,
  DEMO_SVG_STAGE,
  DEMO_SVG_COSTUME
} from './demoSeedHelpers.js';

export function buildDemoMostradorPublicEventsSeed() {
  return [
    {
      id: 'demo_event_festival_ria_nuit',
      groupId: DEMO_GROUP_ID,
      type: 'prestation',
      titre: 'Nuit des Tambours de la Ria — Concert & Initiation',
      titrePt: 'Noite dos Tambores da Ria — Show & Oficina',
      dateDebut: getRelativeIsoDateTime(28, '19:00:00'),
      dateFin: getRelativeIsoDateTime(28, '22:30:00'),
      date: getRelativeIsoDateTime(28, '19:00:00'),
      lieu: 'Place du Port, Étel',
      lieuPt: 'Praça do Porto, Étel',
      description: 'Ouverture en cortejo acoustique, concert de Baque Virado avec danse et séance découverte ouverte au public.',
      descriptionPt: 'Abertura em cortejo acústico, show de Baque Virado com dança e vivência aberta ao público.',
      status: 'confirme',
      isPublic: true,
      publierSurVitrine: true,
      includesPercussion: true,
      includesDance: true,
      imageUrl: DEMO_SVG_BANNER,
      coverImageUrl: DEMO_SVG_BANNER,
      inscriptions: [
        { userId: 'demo_mestre_nachuva', userName: 'Mestre da Ria', status: 'present', instrument: 'Alfaia Marcante' },
        { userId: 'demo_tresoriere_gaelle', userName: 'Gaëlle-Dandara Le Gall', status: 'present', instrument: 'Danse' },
        { userId: 'demo_membre_yann', userName: 'Yann-Bento Guégan', status: 'present', instrument: 'Alfaia Marcante' }
      ]
    },
    {
      id: 'demo_event_passe_carnaval_etel',
      groupId: DEMO_GROUP_ID,
      type: 'prestation',
      titre: 'Carnaval Maritime — Déambulation du Quai',
      titrePt: 'Carnaval Marítimo — Cortejo do Cais',
      dateDebut: getRelativeIsoDateTime(-6, '15:00:00'),
      dateFin: getRelativeIsoDateTime(-6, '18:00:00'),
      date: getRelativeIsoDateTime(-6, '15:00:00'),
      lieu: "Quai des Thoniers, Étel",
      lieuPt: 'Cais dos Pescadores, Étel',
      description: 'Souvenir de notre grand cortejo en bord de mer devant plus de 500 spectateurs.',
      descriptionPt: 'Registro do nosso grande cortejo à beira-mar diante de mais de 500 espectadores.',
      status: 'confirme',
      isPublic: true,
      publierSurVitrine: true,
      includesPercussion: true,
      includesDance: true,
      imageUrl: DEMO_SVG_COSTUME,
      coverImageUrl: DEMO_SVG_COSTUME,
      inscriptions: [
        { userId: 'demo_mestre_nachuva', userName: 'Mestre da Ria', status: 'present', instrument: 'Alfaia Marcante' },
        { userId: 'demo_user_rozenn', userName: 'Rozenn Le Guen', status: 'present', instrument: 'Caixa' }
      ]
    },
    {
      id: 'demo_event_passe_nuit_tambours',
      groupId: DEMO_GROUP_ID,
      type: 'prestation',
      titre: 'Roda de Printemps — Halle du Marché',
      titrePt: 'Roda de Primavera — Mercado Central',
      dateDebut: getRelativeIsoDateTime(-12, '17:30:00'),
      dateFin: getRelativeIsoDateTime(-12, '20:00:00'),
      date: getRelativeIsoDateTime(-12, '17:30:00'),
      lieu: 'Halle du Marché, Auray',
      lieuPt: 'Mercado Central, Auray',
      description: 'Rencontre ouverte autour des Toadas traditionnelles et démonstration de nos alfaias artisanales.',
      descriptionPt: 'Encontro aberto em torno das Toadas tradicionais e apresentação das nossas alfaias artesanais.',
      status: 'confirme',
      isPublic: true,
      publierSurVitrine: true,
      includesPercussion: true,
      includesDance: true,
      imageUrl: DEMO_SVG_STAGE,
      coverImageUrl: DEMO_SVG_STAGE,
      inscriptions: [
        { userId: 'demo_mestre_nachuva', userName: 'Mestre da Ria', status: 'present', instrument: 'Alfaia Marcante' },
        { userId: 'demo_user_soig', userName: 'Soig-Tiago Kersauson', status: 'present', instrument: 'Gonguê' }
      ]
    }
  ];
}
