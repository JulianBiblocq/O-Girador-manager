/**
 * Pôle 4 du Manuel Interactif de Mostrador (`mo-10` à `mo-12`) :
 * Appels à bénévoles publics et ponts réels avec Organizador & Orquestrador.
 */
import { buildLightGuideMedia } from '../guideHelpers.js';

export const MOSTRADOR_POLE_4 = Object.freeze({
  id: 'pole-4',
  num: '04',
  title: Object.freeze({
    fr: 'Bénévoles & Ponts Écosystème',
    pt: 'Voluntários & Pontes do Ecossistema'
  }),
  subtitle: Object.freeze({
    fr: 'Pages publiques /benevoles/:eventId, flux bidirectionnel Organizador et lien Orquestrador.',
    pt: 'Páginas públicas /benevoles/:eventId, fluxo bidirecional Organizador e ligação Orquestrador.'
  }),
  cards: Object.freeze([
    Object.freeze({
      id: 'mo-10',
      code: 'MO-10',
      poleId: 'pole-4',
      level: 'visitor',
      bridgeId: 'pont-organizador-mostrador',
      title: Object.freeze({
        fr: 'Pages publiques d’appel à bénévoles (/benevoles/:eventId)',
        pt: 'Páginas públicas de chamado a voluntários (/benevoles/:eventId)'
      }),
      goal: Object.freeze({
        fr: 'Recruter facilement des coups de main extérieurs sur vos festivals et grands cortèges.',
        pt: 'Recrutar apoio externo com facilidade para festivais e grandes cortejos.'
      }),
      context: Object.freeze({
        fr: 'Chaque événement peut exposer une page dédiée présentant les créneaux horaires, quotas restants et questions pratiques.',
        pt: 'Cada evento pode publicar uma página própria com turnos, vagas disponíveis e perguntas práticas.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Activez l’appel public sur la fiche événement dans Organizador et créez vos créneaux bénévoles.',
          'Partagez le lien /benevoles/:eventId sur vos réseaux et affiches.',
          'Validez les candidatures reçues dans Organizador et envoyez le Mémo Jour J en un clic.'
        ]),
        pt: Object.freeze([
          'Ative o chamado público no evento do Organizador e crie os turnos de voluntariado.',
          'Compartilhe o link /benevoles/:eventId nas redes e cartazes.',
          'Valide as inscrições no Organizador e envie o Resumo do Dia em um clique.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Les bénévoles externes n’ont besoin d’aucun compte O Girador pour s’inscrire.',
        pt: 'Voluntários externos não precisam de conta O Girador para se inscrever.'
      }),
      media: buildLightGuideMedia(
        'mo-10',
        'image',
        'Page publique d’appel à bénévoles Mostrador avec créneaux horaires',
        'Página pública de voluntários Mostrador com turnos e vagas'
      )
    }),
    Object.freeze({
      id: 'mo-11',
      code: 'MO-11',
      poleId: 'pole-4',
      level: 'comms',
      bridgeId: 'pont-organizador-mostrador',
      title: Object.freeze({
        fr: 'Pont bidirectionnel Organizador ↔ Mostrador (zéro double saisie)',
        pt: 'Ponte bidirecional Organizador ↔ Mostrador (zero retrabalho)'
      }),
      goal: Object.freeze({
        fr: 'Comprendre ce qui est publié automatiquement et ce qui revient dans vos outils de gestion.',
        pt: 'Entender o que vai automaticamente ao ar e o que retorna para a sua gestão interna.'
      }),
      context: Object.freeze({
        fr: 'Reçoit : dates publiques, dossiers pro, galerie, formules et thème. Envoie : demandes de devis gigs_pipeline, inscriptions bénévoles et contacts.',
        pt: 'Recebe: datas públicas, dossiês pro, galeria, modalidades e tema. Envia: pedidos em gigs_pipeline, inscrições de voluntários e contatos.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Mettez à jour un événement ou un document PDF une seule fois côté Organizador.',
          'Actualisez Mostrador : la vitrine reflète instantanément la donnée canonique.',
          'Traitez chaque formulaire public entrant depuis votre tableau Diffusion ou Événement.'
        ]),
        pt: Object.freeze([
          'Atualize um evento ou PDF uma única vez no Organizador.',
          'Recarregue o Mostrador: a vitrine exibe na hora os dados oficiais.',
          'Acompanhe cada formulário recebido no painel Difusão ou no evento.'
        ])
      }),
      tip: Object.freeze({
        fr: 'Le domaine canonique de la plateforme est https://o-girador.com avec tolérance entrante sur www.',
        pt: 'O domínio canônico da plataforma é https://o-girador.com com aceitação automática de www.'
      }),
      media: buildLightGuideMedia(
        'mo-11',
        'image',
        'Flux bidirectionnel entre Organizador et la vitrine Mostrador',
        'Fluxo bidirecional entre Organizador e a vitrine Mostrador'
      )
    }),
    Object.freeze({
      id: 'mo-12',
      code: 'MO-12',
      poleId: 'pole-4',
      level: 'visitor',
      bridgeId: 'pont-orquestrador-sso-axe',
      title: Object.freeze({
        fr: 'Accès Espace Membre & passerelle réseau Orquestrador',
        pt: 'Acesso Área do Integrante & conexão Orquestrador'
      }),
      goal: Object.freeze({
        fr: 'Offrir une porte d’entrée discrète aux membres connectés tout en préservant la marque blanche.',
        pt: 'Oferecer uma entrada discreta para integrantes conectados preservando a marca branca.'
      }),
      context: Object.freeze({
        fr: 'Le pied de page discret renvoie vers l’écosystème O Girador (Orquestrador) et le bouton Espace Membre ouvre directement Organizador en SSO.',
        pt: 'O rodapé discreto conecta ao ecossistema O Girador (Orquestrador) e o acesso abre diretamente o Organizador via SSO.'
      }),
      steps: Object.freeze({
        fr: Object.freeze([
          'Cliquez sur « Espace Membre » depuis la vitrine pour rejoindre votre groupe dans Organizador.',
          'Utilisez le lien discret de pied de page pour découvrir les autres applications sur Orquestrador.',
          'En Mode Démo, basculez entre Mostrador et Organizador sans authentification.'
        ]),
        pt: Object.freeze([
          'Clique em « Área do Integrante » na vitrine para entrar no seu grupo no Organizador.',
          'Use o link discreto do rodapé para conhecer os demais aplicativos no Orquestrador.',
          'No Modo Demo, alterne entre Mostrador e Organizador sem precisar fazer login.'
        ])
      }),
      tip: Object.freeze({
        fr: 'La sobriété marque blanche garantit que l’attention reste portée sur votre troupe et vos dates.',
        pt: 'A sobriedade marca branca garante que o foco fique no seu grupo e nas suas apresentações.'
      }),
      media: buildLightGuideMedia(
        'mo-12',
        'image',
        'Passerelle discrète Mostrador vers Organizador et Orquestrador',
        'Ponte discreta do Mostrador para Organizador e Orquestrador'
      )
    })
  ])
});
