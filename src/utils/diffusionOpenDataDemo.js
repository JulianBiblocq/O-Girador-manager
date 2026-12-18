/**
 * Jeu de données de démonstration local pour l'import Open Data (Mode Démo sans appel réseau)
 * et correspondance des départements à zéro initial (`01`..`09`) pour l'API Tabular data.gouv.fr.
 */

export const ZERO_PREFIX_DEPARTMENTS = {
  '01': 'Ain',
  '02': 'Aisne',
  '03': 'Allier',
  '04': 'Alpes-de-Haute-Provence',
  '05': 'Hautes-Alpes',
  '06': 'Alpes-Maritimes',
  '07': 'Ardèche',
  '08': 'Ardennes',
  '09': 'Ariège'
};

/** Renvoie 3 mairies ou 2 festivals fictifs réalistes pour la simulation Mode Démo. */
export function buildDemoOpenDataRecords(source) {
  if (source === 'festivals') {
    return [
      {
        nom_structure: 'Festival des Tambours de l’Ouest',
        nom_contact: '',
        type: 'Festival',
        email: 'prog@tambours-ouest-demo.org',
        telephone: '',
        ville: 'Saint-Aubin-sur-Mer',
        date_dernier_contact: '',
        date_prochaine_relance: '',
        notes: 'Musique • Saison (juin - août) • Site web : https://tambours-ouest-demo.org',
        _meta: { discipline: 'Musique' }
      },
      {
        nom_structure: 'Rencontres Arts de la Rue',
        nom_contact: '',
        type: 'Festival',
        email: '',
        telephone: '',
        ville: 'Kerlann-les-Bains',
        date_dernier_contact: '',
        date_prochaine_relance: '',
        notes: 'Spectacle vivant • Avant-saison (mai) • Site web : https://arts-rue-demo.fr',
        _meta: { discipline: 'Spectacle vivant' }
      }
    ];
  }
  return [
    {
      nom_structure: 'Mairie - Saint-Aubin-sur-Mer',
      nom_contact: '',
      type: 'Mairie',
      email: 'mairie@saint-aubin-demo.fr',
      telephone: '02 97 00 10 01',
      ville: 'Saint-Aubin-sur-Mer',
      date_dernier_contact: '',
      date_prochaine_relance: '',
      notes: 'Site web : https://www.saint-aubin-demo.fr'
    },
    {
      nom_structure: 'Mairie - Kerlann-les-Bains',
      nom_contact: '',
      type: 'Mairie',
      email: 'culture@kerlann-demo.fr',
      telephone: '02 97 00 10 02',
      ville: 'Kerlann-les-Bains',
      date_dernier_contact: '',
      date_prochaine_relance: '',
      notes: 'Site web : https://www.kerlann-demo.fr'
    },
    {
      nom_structure: 'Mairie - Port-Rivière',
      nom_contact: '',
      type: 'Mairie',
      email: '',
      telephone: '02 97 00 10 03',
      ville: 'Port-Rivière',
      date_dernier_contact: '',
      date_prochaine_relance: '',
      notes: ''
    }
  ];
}
