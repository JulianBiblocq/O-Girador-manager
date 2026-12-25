/**
 * Pôle 0 (Panorama) du Manuel Interactif de Mostrador (Mode Clair uniquement).
 */

export const MOSTRADOR_PANORAMA = Object.freeze({
  promise: Object.freeze({
    fr: 'Mostrador offre à chaque troupe un site public sobre en marque blanche, mis à jour en direct depuis Organizador : agenda filtré, espace organisateur pro, galerie HD, recrutement et appels à bénévoles sans maintenance technique.',
    pt: 'O Mostrador oferece a cada grupo um site público em marca branca, atualizado ao vivo pelo Organizador: agenda filtrada, espaço do contratante, galeria HD, recrutamento e chamados de voluntários sem manutenção técnica.'
  }),
  pillars: Object.freeze([
    Object.freeze({
      id: 'identite-seo',
      icon: 'layers',
      title: Object.freeze({ fr: 'Identité & SEO SSR', pt: 'Identidade & SEO SSR' }),
      description: Object.freeze({
        fr: 'URL dédiée ou domaine personnalisé, métadonnées OpenGraph dynamiques et logo pur de la troupe.',
        pt: 'URL dedicada ou domínio próprio, metadados OpenGraph dinâmicos e logo puro do grupo.'
      })
    }),
    Object.freeze({
      id: 'histoire-medias',
      icon: 'disc',
      title: Object.freeze({ fr: 'Histoire & Galerie HD', pt: 'História & Galeria HD' }),
      description: Object.freeze({
        fr: 'Présentation culturelle, crédits photo, réseaux sociaux officiels et infolettre publique.',
        pt: 'Apresentação cultural, créditos fotográficos, redes sociais oficiais e informativo público.'
      })
    }),
    Object.freeze({
      id: 'agenda-booking',
      icon: 'gauge',
      title: Object.freeze({ fr: 'Agenda & Dossiers Pro', pt: 'Agenda & Dossiês Pro' }),
      description: Object.freeze({
        fr: 'Prochaines prestations confirmées, souvenirs passés et 4 documents pro prêts à télécharger.',
        pt: 'Próximos shows confirmados, registros passados e 4 materiais profissionais para download.'
      })
    }),
    Object.freeze({
      id: 'benevoles-ponts',
      icon: 'book',
      title: Object.freeze({ fr: 'Bénévoles & Ponts', pt: 'Voluntários & Pontes' }),
      description: Object.freeze({
        fr: 'Pages /benevoles/:eventId, retour automatique des devis dans gigs_pipeline et accès SSO Organizador.',
        pt: 'Páginas /benevoles/:eventId, retorno automático dos orçamentos para gigs_pipeline e acesso SSO Organizador.'
      })
    })
  ]),
  tracks: Object.freeze([
    Object.freeze({
      id: 'visitor',
      badge: Object.freeze({ fr: 'Parcours Visiteur & Programmateur', pt: 'Percurso Visitante & Contratante' }),
      title: Object.freeze({
        fr: 'Découvrir la troupe, voir les dates et réserver une prestation',
        pt: 'Conhecer o grupo, conferir datas e contratar uma apresentação'
      }),
      points: Object.freeze({
        fr: Object.freeze([
          'Consultez la présentation, les photos de cortèges et les prochains événements confirmés.',
          'Téléchargez le dossier de présentation, la fiche technique, le plan de scène et le kit presse.',
          'Envoyez une demande de devis ou inscrivez-vous comme bénévole ou futur élève en quelques clics.'
        ]),
        pt: Object.freeze([
          'Confira a apresentação, as fotos de cortejo e os próximos eventos confirmados.',
          'Baixe portfólio, ficha técnica, mapa de palco e kit de imprensa.',
          'Envie pedido de orçamento ou inscreva-se como voluntário ou novo aluno em poucos cliques.'
        ])
      })
    }),
    Object.freeze({
      id: 'comms',
      badge: Object.freeze({ fr: 'Parcours Communication', pt: 'Percurso Comunicação' }),
      title: Object.freeze({
        fr: 'Piloter la vitrine sans double saisie depuis Organizador',
        pt: 'Atualizar a vitrine sem retrabalho direto pelo Organizador'
      }),
      points: Object.freeze({
        fr: Object.freeze([
          'Ajustez palette, polices, texte d’accroche et liens sociaux une seule fois dans Organizador.',
          'Cochez les concerts publics dans l’Agenda : les répétitions et options restent invisibles.',
          'Centralisez chaque demande Booking et chaque candidature bénévole dans vos tableaux internes.'
        ]),
        pt: Object.freeze([
          'Ajuste paleta, fontes, frase de destaque e redes sociais uma única vez no Organizador.',
          'Marque os shows públicos na Agenda: ensaios e opções permanecem invisíveis.',
          'Receba cada pedido de show e inscrição de voluntário nos painéis internos.'
        ])
      })
    })
  ])
});

export const MOSTRADOR_POLE_0_PANORAMA = Object.freeze({
  id: 'panorama',
  num: '00',
  title: Object.freeze({ fr: 'Panorama Mostrador', pt: 'Panorama Mostrador' }),
  subtitle: Object.freeze({
    fr: 'Vue d’ensemble du portail public marque blanche, des 4 pôles et des 12 fiches pratiques.',
    pt: 'Visão geral do portal público marca branca, dos 4 polos e das 12 fichas práticas.'
  }),
  cards: Object.freeze([])
});
