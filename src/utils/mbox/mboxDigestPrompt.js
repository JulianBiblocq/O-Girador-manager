/**
 * Schéma JSON de retour attendu et générateur de consigne bilingue (FR / PT-BR)
 * pour l'analyse externe des condensés d'archives mail.
 */

export const RETURN_SCHEMA_SPEC = {
  contacts: [
    {
      nom_structure: 'Mairie de Exemple',
      nom_contact: 'Interlocuteur le plus récent',
      type: 'Mairie | Carnaval | Festival | Salle | Prive | Autre',
      email: 'nom@domaine.fr',
      telephone: '',
      ville: 'Exemple',
      date_dernier_contact: 'YYYY-MM-DD',
      mois_cible: '01..12',
      historique_relation: 'aucun | deja_echange | deja_joue',
      annees_historique: '2022, 2024',
      dernier_tarif_pratique: null,
      a_verifier: true,
      motif_verification: 'Motif court si doute',
      notes: '',
      interlocuteurs_historiques: [
        { nom: 'Ancien contact', role: '', email: '', telephone: '', annee: '2022', notes: '' }
      ],
      prestations_historiques: [
        { annee: '2024', evenement: 'Carnaval', montant: null, devise: 'EUR', notes: 'Contrat.pdf' }
      ]
    }
  ]
};

/** Génère la consigne complète FR ou PT-BR prête à copier pour une analyse externe. */
export function buildExternalAnalysisPrompt(lang = 'fr', currency = 'EUR') {
  const isPt = String(lang || 'fr').toLowerCase().startsWith('pt');
  if (isPt) {
    return [
      'Analise este resumo JSON de arquivos de e-mail (e qualquer planilha eventual que eu anexar) para consolidar nossa agenda de contatos culturais.',
      'Regras obrigatórias:',
      '1. Reconcilie cada estrutura com `existingContacts` (prioridade: e-mail exato, domínio institucional dedicado, depois nome da estrutura e cidade).',
      '2. Ordene os contatos de cada instituição por data: coloque o responsável mais recente nos campos principais (`nom_contact`, `email`, `telephone`) e mova os anteriores para `interlocuteurs_historiques`.',
      `3. Classifique \`historique_relation\` como \`deja_joue\`, \`deja_echange\` ou \`aucun\`. Extraia os cachês em ${currency} em \`prestations_historiques\`. Se o contrato estiver apenas em anexo PDF sem valor no texto, use \`montant: null\` e indique o nome do anexo em \`notes\`.`,
      '4. Marque `a_verifier: true` com um `motif_verification` claro sempre que houver vários interlocutores, e-mail direto diferente de um e-mail genérico, troca antiga (> 2 anos) ou valor pendente em PDF.',
      '5. Retorne exclusivamente um JSON válido seguindo `expectedReturnSchema` (chave raiz `contacts`), sem texto fora do bloco JSON.'
    ].join('\n');
  }
  return [
    'Analyse ce condensé JSON d’archives mail (ainsi qu’un éventuel tableur récapitulatif joint) afin de consolider notre carnet de contacts diffuseurs.',
    'Consignes obligatoires :',
    '1. Réconcilie chaque structure avec `existingContacts` (priorité : courriel exact, domaine institutionnel dédié, puis nom de structure et ville).',
    '2. Trie les interlocuteurs de chaque structure par date : place le plus récent en contact principal (`nom_contact`, `email`, `telephone`) et range les précédents dans `interlocuteurs_historiques`.',
    `3. Qualifie \`historique_relation\` en \`deja_joue\`, \`deja_echange\` ou \`aucun\`. Extrais les tarifs pratiqués en ${currency} dans \`prestations_historiques\`. Si le contrat figure uniquement en pièce jointe PDF sans montant lisible, laisse \`montant: null\` et indique le nom du fichier dans \`notes\`.`,
    '4. Active `a_verifier: true` avec un `motif_verification` explicite en cas de plusieurs interlocuteurs, courriel direct différent d’une adresse générique, échange ancien (> 2 ans) ou tarif à compléter depuis un PDF.',
    '5. Restitue uniquement un JSON strict conforme à `expectedReturnSchema` (clé racine `contacts`), sans commentaire autour.'
  ].join('\n');
}
