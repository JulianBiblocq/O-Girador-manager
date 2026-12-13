/**
 * Sous-module Seed Démo : Les 15 membres complémentaires de la troupe
 * couvrant tous les pupitres Maracatu + la section Danse.
 */

export function buildDemoExtraMembersSeed(makeMember) {
  return [
    makeMember({
      id: 'demo_user_rozenn', prenom: 'Rozenn', nom: 'Le Guen', role: 'bureau',
      instrumentPrincipal: 'Caixa', instrumentsJoues: ['Caixa', 'Mineiro'],
      tags: ['bureau', 'secretaire', 'batuqueiro'], niveau: 'alaise', hasCar: true, carSeats: 3
    }),
    makeMember({
      id: 'demo_user_malo', prenom: 'Malo', nom: 'Kergourlay', role: 'membre', genre: 'homme',
      instrumentPrincipal: 'Alfaia Marcante', instrumentsJoues: ['Alfaia Marcante', 'Alfaia Meião'],
      tags: ['lutherie', 'referent', 'batuqueiro'], niveau: 'referent'
    }),
    makeMember({
      id: 'demo_user_soig', prenom: 'Soig-Tiago', nom: 'Kersauson', genre: 'homme',
      instrumentPrincipal: 'Gonguê', instrumentsJoues: ['Gonguê', 'Caixa'],
      tags: ['referent', 'batuqueiro'], niveau: 'referent'
    }),
    makeMember({
      id: 'demo_user_nolwenn', prenom: 'Nolwenn-Iara', nom: 'Cariou',
      instrumentPrincipal: 'Agbê', instrumentsJoues: ['Agbê', 'Mineiro'],
      tags: ['referent', 'batuqueiro'], niveau: 'referent'
    }),
    makeMember({
      id: 'demo_user_gurvan', prenom: 'Gurvan', nom: 'Cariou', genre: 'homme',
      instrumentPrincipal: 'Alfaia Marcante', tags: ['batuqueiro', 'lutherie']
    }),
    makeMember({
      id: 'demo_user_ronan', prenom: 'Ronan', nom: 'Le Bihan', genre: 'homme',
      instrumentPrincipal: 'Alfaia Meião', tags: ['batuqueiro']
    }),
    makeMember({
      id: 'demo_user_titouan', prenom: 'Titouan', nom: 'Morel', genre: 'homme',
      instrumentPrincipal: 'Alfaia Repique', instrumentsJoues: ['Alfaia Repique', 'Caixa'], tags: ['batuqueiro']
    }),
    makeMember({
      id: 'demo_user_brieuc', prenom: 'Brieuc', nom: 'Jaffré', genre: 'homme',
      instrumentPrincipal: 'Alfaia Meião', tags: ['batuqueiro']
    }),
    makeMember({
      id: 'demo_user_anais', prenom: 'Anaïs', nom: 'Rio',
      instrumentPrincipal: 'Caixa', tags: ['batuqueiro']
    }),
    makeMember({
      id: 'demo_user_gwendal', prenom: 'Gwendal', nom: 'Tanguy', genre: 'homme',
      instrumentPrincipal: 'Mineiro', tags: ['batuqueiro']
    }),
    makeMember({
      id: 'demo_user_youenn', prenom: 'Youenn-Caboclo', nom: 'Bellec', genre: 'homme',
      instrumentPrincipal: 'Gonguê', tags: ['batuqueiro']
    }),
    makeMember({
      id: 'demo_user_kelig', prenom: 'Kelig', nom: 'Le Gall',
      instrumentPrincipal: 'Agbê', tags: ['batuqueiro', 'costumerie']
    }),
    makeMember({
      id: 'demo_user_klervi', prenom: 'Klervi', nom: 'Eveno',
      instrumentPrincipal: 'Alfaia Repique', tags: ['batuqueiro']
    }),
    makeMember({
      id: 'demo_user_solene', prenom: 'Solène', nom: 'Tanguy',
      instrumentPrincipal: 'Danse', tags: ['danseur', 'costumerie'], niveau: 'alaise'
    }),
    makeMember({
      id: 'demo_user_alexandre', prenom: 'Alexandre', nom: 'Dréan', genre: 'homme',
      instrumentPrincipal: 'Danse', tags: ['danseur'], niveau: 'alaise'
    })
  ];
}
