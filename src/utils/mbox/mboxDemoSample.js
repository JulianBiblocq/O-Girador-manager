/**
 * Jeu d'archive `.mbox` factice en mémoire (utilisé uniquement en mode Démo)
 * pour tester en 1 clic l'analyse locale, le filtrage et la fusion dans le carnet.
 */

export function buildDemoMboxSample(lang = 'fr') {
  const isPt = String(lang || 'fr').toLowerCase().startsWith('pt');
  const subject1 = isPt ? 'Carnaval 2023 - Contrato assinado' : 'Carnaval 2023 - Contrat signe';
  const subject2 = isPt ? 'Carnaval 2025 - Nova programacao' : 'Carnaval 2025 - Nouvelle programmation';
  const subject3 = isPt ? 'Festival de verao - Orcamento' : 'Festival Rythmes - Demande de devis';

  return [
    'From claire.dupont@ville-saintclair.fr Sat, 18 Feb 2023 10:15:00 +0100',
    'From: Claire Dupont <claire.dupont@ville-saintclair.fr>',
    'To: contact@asso-demo.org',
    `Subject: ${subject1}`,
    'Date: Sat, 18 Feb 2023 10:15:00 +0100',
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="DEMO_BOUND_1"',
    '',
    '--DEMO_BOUND_1',
    'Content-Type: text/plain; charset=utf-8',
    '',
    'Bonjour, voici le contrat signe pour la deambulation du Carnaval de Saint-Clair.',
    'Claire Dupont - Responsable evenementiel - 02 99 10 20 30',
    '--DEMO_BOUND_1',
    'Content-Type: application/pdf; name="Contrat_Carnaval_2023.pdf"',
    'Content-Disposition: attachment; filename="Contrat_Carnaval_2023.pdf"',
    'Content-Transfer-Encoding: base64',
    '',
    'JVBERi0xLjQKJUZBS0UtUERG',
    '--DEMO_BOUND_1--',
    '',
    'From marc.leroy@ville-saintclair.fr Mon, 12 Jan 2025 14:30:00 +0100',
    'From: Marc Leroy <marc.leroy@ville-saintclair.fr>',
    'To: contact@asso-demo.org',
    `Subject: ${subject2}`,
    'Date: Mon, 12 Jan 2025 14:30:00 +0100',
    'Content-Type: text/plain; charset=utf-8',
    '',
    'Bonjour, je reprends la programmation culturelle de la Mairie de Saint-Clair.',
    'Pouvez-vous confirmer votre disponibilite et le tarif (dernier cachet 1 800 EUR) ?',
    'Marc Leroy - Service culturel - 02 99 10 20 45',
    '',
    'From prog@festival-solaire.org Thu, 06 Mar 2025 09:20:00 +0100',
    'From: Nadia Benali <prog@festival-solaire.org>',
    'To: contact@asso-demo.org',
    `Subject: ${subject3}`,
    'Date: Thu, 06 Mar 2025 09:20:00 +0100',
    'Content-Type: text/plain; charset=utf-8',
    '',
    'Bonjour, nous preparons le festival de juin et souhaitons un devis pour une animation de 45 min.',
    '',
    'From noreply@ma-banque-test.fr Fri, 07 Mar 2025 08:00:00 +0100',
    'From: Notifications <noreply@ma-banque-test.fr>',
    'To: contact@asso-demo.org',
    'Subject: Votre releve bancaire mensuel',
    'Date: Fri, 07 Mar 2025 08:00:00 +0100',
    'Content-Type: text/plain; charset=utf-8',
    '',
    'Ceci est un message automatique.'
  ].join('\n');
}
