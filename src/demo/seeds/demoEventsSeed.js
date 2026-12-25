/**
 * Seed Démo : Répétition hebdomadaire, Prestation publique « Fête Maritime de la Ria »
 * (covoiturage, feuille de route, plan de scène publié, bénévoles, budget) et Atelier ciblé.
 */

import { DEMO_GROUP_ID, getRelativeIsoDateTime, DEMO_SVG_STAGE } from './demoSeedHelpers.js';
import { buildDemoEventsPollsAndReunionsSeed } from './demoEventsPollsSeed.js';
import { buildDemoMostradorPublicEventsSeed } from './demoMostradorPublicEventsSeed.js';

export function buildDemoEventsSeed() {
  const mainEvents = [
    {
      id: 'demo_event_repe_01',
      groupId: DEMO_GROUP_ID,
      type: 'repetition',
      titre: "Répétition Hebdomadaire — Hangar de l'Isthme",
      dateDebut: getRelativeIsoDateTime(3, '19:30:00'),
      dateFin: getRelativeIsoDateTime(3, '22:00:00'),
      date: getRelativeIsoDateTime(3, '19:30:00'),
      lieu: "Hangar associatif de l'Isthme, Locoal-Mendon",
      description: 'Travail des appels de Baque Virado, nuances de Caixa et placement vocal des Toadas.',
      status: 'confirme',
      includesPercussion: true,
      includesDance: true,
      setlist: [
        { pieceId: 'demo_rep_luanda', titre: 'Baque de Luanda', bpm: 108, notes: 'Appels + virada en boucle' },
        { pieceId: 'demo_rep_nagou', titre: 'Nagô da Ria', bpm: 114, notes: 'Chant Puxador / Chœur' }
      ],
      inscriptions: [
        { userId: 'demo_mestre_nachuva', userName: 'Mestre da Ria', status: 'present', instrument: 'Alfaia Marcante' },
        { userId: 'demo_tresoriere_gaelle', userName: 'Gaëlle-Dandara Le Gall', status: 'present', instrument: 'Danse' },
        { userId: 'demo_membre_yann', userName: 'Yann-Bento Guégan', status: 'present', instrument: 'Alfaia Marcante' },
        { userId: 'demo_user_rozenn', userName: 'Rozenn Le Guen', status: 'present', instrument: 'Caixa' },
        { userId: 'demo_user_soig', userName: 'Soig-Tiago Kersauson', status: 'present', instrument: 'Gonguê' },
        { userId: 'demo_user_nolwenn', userName: 'Nolwenn-Iara Cariou', status: 'peut-etre', instrument: 'Agbê' }
      ]
    },
    {
      id: 'demo_event_fete_maritime',
      groupId: DEMO_GROUP_ID,
      type: 'prestation',
      titre: 'Fête Maritime de la Ria — Grand Cortejo',
      titrePt: 'Festa Marítima da Ria — Grande Cortejo',
      dateDebut: getRelativeIsoDateTime(14, '15:30:00'),
      dateFin: getRelativeIsoDateTime(14, '20:30:00'),
      date: getRelativeIsoDateTime(14, '15:30:00'),
      lieu: 'Cale de Pen Mané, Locoal-Mendon',
      lieuPt: 'Cais de Pen Mané, Locoal-Mendon',
      description: 'Déambulation 45 min sur le port puis set scénique complet avec la section Danse.',
      descriptionPt: 'Cortejo de 45 min pelo porto seguido de apresentação completa de palco com a ala de Dança.',
      status: 'confirme',
      isPublic: true,
      publierSurVitrine: true,
      includesPercussion: true,
      includesDance: true,
      enableCarpool: true,
      imageUrl: DEMO_SVG_STAGE,
      coverImageUrl: DEMO_SVG_STAGE,
      publicVolunteerConfig: {
        enabled: true,
        welcomeMessage: 'Merci pour votre coup de main sur le port ! Repas chaud et boissons offerts aux bénévoles de la Fête Maritime.',
        welcomeMessagePt: 'Muito obrigado pela força no porto! Refeição quente e bebidas oferecidas aos voluntários da Festa Marítima.',
        askDietary: true,
        askTshirtSize: true,
        askVehicle: true,
        askAdultStatus: true
      },
      budgetPrevisionnel: { recettes: 1450, depenses: 320, notes: 'Cachet Mairie + défraiement véhicules & collation' },
      feuilleDeRoute: [
        { heure: '15:30', activite: 'Rendez-vous Cale de Pen Mané & déchargement Alfaias' },
        { heure: '16:15', activite: 'Accordage collectif & habillage Costumes' },
        { heure: '17:00', activite: 'Départ Cortejo déambulatoire sur les quais' },
        { heure: '18:30', activite: 'Set scénique final (35 min) & salut final' }
      ],
      covoiturages: [
        { id: 'car_yann', conducteurId: 'demo_membre_yann', conducteurNom: 'Yann-Bento Guégan', depart: 'Auray — Gare', placesTotal: 4, passagers: ['demo_user_anais', 'demo_user_titouan'] },
        { id: 'car_gaelle', conducteurId: 'demo_tresoriere_gaelle', conducteurNom: 'Gaëlle-Dandara Le Gall', depart: 'Belz — Bourg', placesTotal: 3, passagers: ['demo_user_solene'] },
        { id: 'car_rozenn', conducteurId: 'demo_user_rozenn', conducteurNom: 'Rozenn Le Guen', depart: 'Étel — Port', placesTotal: 3, passagers: ['demo_user_nolwenn'] }
      ],
      volunteerSlots: [
        { id: 'slot_charge', label: 'Chargement remorque Alfaias (14h45)', max: 3, volunteers: ['demo_membre_yann', 'demo_user_malo'] },
        { id: 'slot_accueil', label: 'Loges, eau & ravitaillement troupe', max: 2, volunteers: ['demo_tresoriere_gaelle'] }
      ],
      volunteerShifts: [
        {
          id: 'demo_shift_charge_ria',
          nomTache: 'Chargement & transport des Alfaias',
          nomTachePt: 'Carregamento e transporte das Alfaias',
          commissionTitre: 'Logistique & Remorque',
          commissionTitrePt: 'Logística & Reboque',
          heureDebut: '14:45',
          heureFin: '15:30',
          horaires: '14:45 - 15:30',
          quotaRequis: 3,
          inscrits: ['demo_membre_yann', 'demo_user_malo'],
          consigne: 'Rendez-vous devant le Hangar avec des gants si possible.',
          consignePt: 'Ponto de encontro em frente ao Hangar com luvas, se possível.'
        },
        {
          id: 'demo_shift_loges_ria',
          nomTache: 'Accueil troupe, loges & ravitaillement',
          nomTachePt: 'Recepção do grupo, camarim e hidratação',
          commissionTitre: 'Accueil & Bien-être',
          commissionTitrePt: 'Acolhimento & Camarim',
          heureDebut: '15:30',
          heureFin: '18:00',
          horaires: '15:30 - 18:00',
          quotaRequis: 3,
          inscrits: ['demo_tresoriere_gaelle'],
          consigne: 'Préparer les gourdes, fruits frais et le coin vestiaire.',
          consignePt: 'Preparar as garrafas de água, frutas frescas e o espaço de figurinos.'
        },
        {
          id: 'demo_shift_cortejo_ria',
          nomTache: 'Encadrement cortejo & repérage photo',
          nomTachePt: 'Apoio ao cortejo e registro fotográfico',
          commissionTitre: 'Communication & Sécurité',
          commissionTitrePt: 'Comunicação & Segurança',
          heureDebut: '17:00',
          heureFin: '19:30',
          horaires: '17:00 - 19:30',
          quotaRequis: 2,
          inscrits: [],
          consigne: 'Accompagner le cortège sur les quais et sécuriser les passages.',
          consignePt: 'Acompanhar o cortejo no cais e orientar a circulação do público.'
        }
      ],
      isStageLayoutPublished: true,
      stageLayout: {
        width: 800,
        height: 500,
        nodes: [
          { id: 'n_mestre', userId: 'demo_mestre_nachuva', label: 'Mestre da Ria', instrument: 'Alfaia Marcante', x: 400, y: 120 },
          { id: 'n_yann', userId: 'demo_membre_yann', label: 'Yann-Bento', instrument: 'Alfaia Marcante', x: 280, y: 310 },
          { id: 'n_malo', userId: 'demo_user_malo', label: 'Malo', instrument: 'Alfaia Marcante', x: 520, y: 310 },
          { id: 'n_rozenn', userId: 'demo_user_rozenn', label: 'Rozenn', instrument: 'Caixa', x: 320, y: 220 },
          { id: 'n_soig', userId: 'demo_user_soig', label: 'Soig-Tiago', instrument: 'Gonguê', x: 480, y: 220 },
          { id: 'n_gaelle', userId: 'demo_tresoriere_gaelle', label: 'Gaëlle-Dandara', instrument: 'Danse', x: 400, y: 400 }
        ]
      },
      inscriptions: [
        { userId: 'demo_mestre_nachuva', userName: 'Mestre da Ria', status: 'present', instrument: 'Alfaia Marcante' },
        { userId: 'demo_tresoriere_gaelle', userName: 'Gaëlle-Dandara Le Gall', status: 'present', instrument: 'Danse' },
        { userId: 'demo_membre_yann', userName: 'Yann-Bento Guégan', status: 'present', instrument: 'Alfaia Marcante' },
        { userId: 'demo_user_rozenn', userName: 'Rozenn Le Guen', status: 'present', instrument: 'Caixa' },
        { userId: 'demo_user_malo', userName: 'Malo Kergourlay', status: 'present', instrument: 'Alfaia Marcante' },
        { userId: 'demo_user_soig', userName: 'Soig-Tiago Kersauson', status: 'present', instrument: 'Gonguê' },
        { userId: 'demo_user_nolwenn', userName: 'Nolwenn-Iara Cariou', status: 'present', instrument: 'Agbê' },
        { userId: 'demo_user_solene', userName: 'Solène Tanguy', status: 'present', instrument: 'Danse' }
      ]
    },
    {
      id: 'demo_event_atelier_lutherie',
      groupId: DEMO_GROUP_ID,
      type: 'atelier',
      titre: 'Atelier Lutherie & Costumerie — Cordages & Jupes',
      dateDebut: getRelativeIsoDateTime(9, '10:00:00'),
      dateFin: getRelativeIsoDateTime(9, '16:30:00'),
      date: getRelativeIsoDateTime(9, '10:00:00'),
      lieu: "Atelier du Hangar de l'Isthme",
      description: 'Tension des peaux des Alfaias et finition des broderies de jupes Baianas.',
      status: 'confirme',
      targetTags: ['lutherie', 'costumerie'],
      inscriptions: [
        { userId: 'demo_user_malo', userName: 'Malo Kergourlay', status: 'present' },
        { userId: 'demo_tresoriere_gaelle', userName: 'Gaëlle-Dandara Le Gall', status: 'present' },
        { userId: 'demo_user_kelig', userName: 'Kelig Le Gall', status: 'present' }
      ]
    }
  ];

  const { pollAndReunionEvents, commissions } = buildDemoEventsPollsAndReunionsSeed();
  const extraPublicEvents = buildDemoMostradorPublicEventsSeed();
  return { events: [...mainEvents, ...extraPublicEvents, ...pollAndReunionEvents], commissions };
}
