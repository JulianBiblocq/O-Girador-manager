/**
 * Seed Démo : Effectif complet de 20 membres de « Maracatu Na Chuva ».
 * Définit les 4 personas interactifs, 2 profils `isNew: true` en attente
 * de validation et 2 anniversaires dans le mois courant.
 */

import { DEMO_GROUP_ID, getCurrentMonthBirthday } from './demoSeedHelpers.js';
import { buildDemoExtraMembersSeed } from './demoExtraMembersSeed.js';
import { buildDemoXyloAvatarDataUri } from './demoAvatarHelper.js';

function makeMember({
  id, prenom, nom, surnom = '', role = 'membre', isMestre = false, isNew = false,
  instrumentPrincipal = 'Alfaia Marcante', instrumentsJoues = null, tags = ['batuqueiro'],
  genre = 'femme', niveau = 'pratique', cotisation = 'paye', dateNaissance = '1991-04-12',
  afficherDateNaissance = false, hasCar = false, carSeats = 0, extra = {}
}) {
  return {
    id,
    uid: id,
    prenom,
    nom,
    surnom,
    displayName: `${prenom} ${nom}`.trim(),
    email: `${id.replace(/^demo_/, '')}@maracatu-nachuva.bzh`,
    telephone: '06 12 34 56 78',
    role,
    isMestre,
    isSystemAdmin: false,
    isNew,
    onboardingCompleted: true,
    statutActuel: 'active',
    groupId: DEMO_GROUP_ID,
    genre,
    instrumentPrincipal,
    instrumentsJoues: instrumentsJoues || [instrumentPrincipal],
    niveau,
    tags,
    cotisationStatut: cotisation,
    cotisationStatus: cotisation,
    paymentStatus: cotisation === 'exonere' ? 'exempted' : (cotisation === 'paye' ? 'paid' : 'pending'),
    droitImage: true,
    aptitudeMedicale: true,
    dateNaissance,
    afficherDateNaissance,
    vehicule: hasCar,
    placesVoiture: carSeats,
    photoURL: buildDemoXyloAvatarDataUri(prenom, nom, id),
    ...extra
  };
}

export function buildDemoUsersSeed() {
  const corePersonas = [
    makeMember({
      id: 'demo_mestre_nachuva', prenom: 'Mestre', nom: 'da Ria', surnom: 'O Mestre',
      role: 'mestre', isMestre: true, genre: 'homme', niveau: 'referent', cotisation: 'exonere',
      instrumentPrincipal: 'Alfaia Marcante', instrumentsJoues: ['Alfaia Marcante', 'Gonguê', 'Caixa'],
      tags: ['mestre', 'referent', 'bureau', 'batuqueiro'], hasCar: true, carSeats: 4,
      extra: { mensurations: { tailleHaut: 'L', tailleBas: 'L', pointure: '43' } }
    }),
    makeMember({
      id: 'demo_tresoriere_gaelle', prenom: 'Gaëlle-Dandara', nom: 'Le Gall', surnom: 'Dandara',
      role: 'bureau', genre: 'femme', niveau: 'alaise', cotisation: 'paye',
      instrumentPrincipal: 'Danse', instrumentsJoues: ['Danse', 'Agbê'],
      tags: ['bureau', 'tresorier', 'danseur'], hasCar: true, carSeats: 3,
      dateNaissance: getCurrentMonthBirthday(1988, 12), afficherDateNaissance: true,
      extra: { tailleTshirt: 'M', taillePantalon: '38', mensurations: { tailleHaut: 'M', tailleBas: '38', pointure: '38' } }
    }),
    makeMember({
      id: 'demo_membre_yann', prenom: 'Yann-Bento', nom: 'Guégan', surnom: 'Bento',
      role: 'membre', genre: 'homme', niveau: 'pratique', cotisation: 'paye',
      instrumentPrincipal: 'Alfaia Marcante', instrumentsJoues: ['Alfaia Marcante', 'Caixa'],
      tags: ['batuqueiro', 'covoit'], hasCar: true, carSeats: 4,
      dateNaissance: getCurrentMonthBirthday(1992, 22), afficherDateNaissance: true,
      extra: {
        tailleTshirt: 'L',
        taillePantalon: '42',
        mensurations: { tailleHaut: 'L', tailleBas: '42', tourTete: '58', pointure: '43' },
        userCostumeChecklist: {
          demo_costume_batuque: {
            piece_coiffe_bandana: true,
            piece_chemise_maracatu: true,
            piece_pantalon_lin: true,
            piece_ceinture_cordel: true
          }
        },
        quizHistory: [
          { date: '2026-10-12T18:00:00.000Z', theme: 'toadas', score: 4, total: 4, targetId: 'demo_doc_toada_ria', passed: true }
        ]
      }
    }),
    makeMember({
      id: 'demo_new_loic', prenom: 'Loïc-Caio', nom: 'Morvan', surnom: 'Caio',
      role: 'membre', isNew: true, genre: 'homme', niveau: 'debutant', cotisation: 'en_attente',
      instrumentPrincipal: 'Alfaia Meião', instrumentsJoues: ['Alfaia Meião'], tags: []
    }),
    makeMember({
      id: 'demo_new_maia', prenom: 'Maïa-Solène', nom: 'Kervadec',
      role: 'membre', isNew: true, genre: 'femme', niveau: 'debutant', cotisation: 'en_attente',
      instrumentPrincipal: 'Agbê', instrumentsJoues: ['Agbê', 'Danse'], tags: []
    })
  ];

  return [...corePersonas, ...buildDemoExtraMembersSeed(makeMember)];
}
