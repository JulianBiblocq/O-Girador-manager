/**
 * Pôle 0 (Panorama) du Manuel Interactif d'Organizador (Mode Clair uniquement).
 */

export const ORGANIZADOR_PANORAMA = Object.freeze({
  promise: Object.freeze({
    fr: 'Organizador centralise toute la vie de votre collectif musical et culturel : agenda et convocations, répertoire et Grammaire Vocale v2, parc en pouces relié à Afinador, costumerie, trésorerie, diffusion pro et pilotage de Mostrador.',
    pt: 'O Organizador centraliza toda a vida do seu coletivo musical e cultural: agenda e convocações, repertório e Gramática Vocal v2, acervo em polegadas ligado ao Afinador, figurinos, tesouraria, difusão profissional e controle do Mostrador.'
  }),
  pillars: Object.freeze([
    Object.freeze({
      id: 'troupe-agenda',
      icon: 'layers',
      title: Object.freeze({ fr: 'Vie de Troupe & Agenda', pt: 'Vida do Grupo & Agenda' }),
      description: Object.freeze({
        fr: 'Convocations, sondages matriciels Dates × Pupitres, covoiturage solidaire et messagerie Le Zap / Porte-Voix.',
        pt: 'Convocações, enquetes matriciais Datas × Naipes, carona solidária e mensagens O Zap / Porta-Voz.'
      })
    }),
    Object.freeze({
      id: 'repertoire-bula',
      icon: 'disc',
      title: Object.freeze({ fr: 'Répertoire, Toadas & Bula', pt: 'Repertório, Toadas & Bula' }),
      description: Object.freeze({
        fr: 'Varal, éditeur Toada Grammaire Vocale v2, partitions Bula MusicXML 4.0, Défi Réflexe et Conducteur à trous.',
        pt: 'Varal, editor de Toada Gramática Vocal v2, partituras Bula MusicXML 4.0, Desafio Reflexo e Condutor.'
      })
    }),
    Object.freeze({
      id: 'lutherie-costumes',
      icon: 'gauge',
      title: Object.freeze({ fr: 'Lutherie, Parc & Costumes', pt: 'Luthieria, Acervo & Figurino' }),
      description: Object.freeze({
        fr: 'Fûts en pouces synchronisés avec Afinador, établi lutherie, malles logistiques et matrice des tailles.',
        pt: 'Tambores em polegadas sincronizados com Afinador, bancada de luthieria, malas logísticas e tabela de medidas.'
      })
    }),
    Object.freeze({
      id: 'bureau-ponts',
      icon: 'book',
      title: Object.freeze({ fr: 'Bureau, Diffusion & Ponts', pt: 'Diretoria, Difusão & Pontes' }),
      description: Object.freeze({
        fr: 'Pipeline concerts gigs_pipeline, trésorerie, gouvernance CA/AG et ponts SSO vers les 6 autres applications.',
        pt: 'Funil de shows gigs_pipeline, tesouraria, governança Conselho/AG e pontes SSO com as 6 outras aplicações.'
      })
    })
  ]),
  tracks: Object.freeze([
    Object.freeze({
      id: 'member',
      badge: Object.freeze({ fr: 'Parcours Membre & Musicien', pt: 'Percurso Integrante & Músico' }),
      title: Object.freeze({
        fr: 'Participer aux répétitions et progresser au quotidien',
        pt: 'Participar dos ensaios e evoluir no dia a dia'
      }),
      points: Object.freeze({
        fr: Object.freeze([
          'Confirmez vos présences, votez aux sondages et rejoignez un covoiturage depuis l’Agenda.',
          'Ouvrez le Varal et le Répertoire pour réviser les paroles, la Bula et lancer vos paliers Sequenciador.',
          'Échangez sur Le Zap et consultez vos instruments et costumes attribués dans Mon Espace.'
        ]),
        pt: Object.freeze([
          'Confirme presenças, vote nas enquetes e combine caronas diretamente na Agenda.',
          'Abra o Varal e o Repertório para revisar letras, Bula e abrir seus níveis no Sequenciador.',
          'Converse no O Zap e acompanhe seus instrumentos e figurinos em Meu Espaço.'
        ])
      })
    }),
    Object.freeze({
      id: 'mestre',
      badge: Object.freeze({ fr: 'Parcours Mestre & Bureau', pt: 'Percurso Mestre & Diretoria' }),
      title: Object.freeze({
        fr: 'Orchestrer la direction artistique, l’atelier et la diffusion',
        pt: 'Conduzir direção artística, oficina e difusão'
      }),
      points: Object.freeze({
        fr: Object.freeze([
          'Pilotez l’aisance collective, les arbitrages signalOverrides et la parution des Toadas v2.',
          'Synchronisez le parc en pouces avec Afinador et suivez la trésorerie et les contrats concerts.',
          'Publiez en 1 clic sur Mostrador tout en gardant les répétitions internes strictement privées.'
        ]),
        pt: Object.freeze([
          'Acompanhe o domínio coletivo, ajustes signalOverrides e a edição das Toadas v2.',
          'Sincronize o acervo em polegadas com o Afinador e gerencie tesouraria e contratos de shows.',
          'Publique em 1 clique no Mostrador mantendo os ensaios internos totalmente privados.'
        ])
      })
    })
  ])
});

export const ORGANIZADOR_POLE_0_PANORAMA = Object.freeze({
  id: 'panorama',
  num: '00',
  title: Object.freeze({ fr: 'Panorama Organizador', pt: 'Panorama Organizador' }),
  subtitle: Object.freeze({
    fr: 'Vue d’ensemble des 5 pôles fonctionnels, des 16 fiches pratiques et des ponts O Girador.',
    pt: 'Visão geral dos 5 polos funcionais, das 16 fichas práticas e das pontes O Girador.'
  }),
  cards: Object.freeze([])
});
