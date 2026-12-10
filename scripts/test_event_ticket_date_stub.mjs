import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveEventTicketDateStub } from '../src/utils/eventTicketDateUtils.js';
import { fr } from '../src/locales/fr.js';
import { pt } from '../src/locales/pt.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const formatFr = (count) => fr.agenda.ticketMultiDayDuration.replace('{{count}}', String(count));
const formatPt = (count) => pt.agenda.ticketMultiDayDuration.replace('{{count}}', String(count));

const checkFr = (event, expected) => {
  assert.deepStrictEqual(resolveEventTicketDateStub(event, { locale: 'fr', formatDuration: formatFr }), expected);
};

const checkPt = (event, expected) => {
  assert.deepStrictEqual(resolveEventTicketDateStub(event, { locale: 'pt', formatDuration: formatPt }), expected);
};

// 1. Événement d'un jour
checkFr(
  { date: '2027-03-13T10:00', dateFin: '2027-03-13T17:00' },
  { dayLabel: '13', monthLabel: 'MARS', subLabel: '10:00', isMultiDay: false, isCrossMonth: false }
);

// 2. Stage 2 jours même mois (FR & PT)
checkFr(
  { date: '2027-03-13T10:00', dateFin: '2027-03-14T17:00' },
  { dayLabel: '13–14', monthLabel: 'MARS', subLabel: '2 jours', isMultiDay: true, isCrossMonth: false }
);
checkPt(
  { date: '2027-03-13T10:00', dateFin: '2027-03-14T17:00' },
  { dayLabel: '13–14', monthLabel: 'MAR', subLabel: '2 dias', isMultiDay: true, isCrossMonth: false }
);

// 3. Stage 4 jours traversant le passage à l'heure d'été fin mars (28/03/2027)
checkFr(
  { date: '2027-03-27T10:00', dateFin: '2027-03-30T17:00' },
  { dayLabel: '27–30', monthLabel: 'MARS', subLabel: '4 jours', isMultiDay: true, isCrossMonth: false }
);

// 4. Stage à cheval sur 2 mois (Janvier-Février & Avril-Mai, FR & PT)
checkFr(
  { date: '2027-01-30T10:00', dateFin: '2027-02-01T17:00' },
  { dayLabel: '30–1', monthLabel: 'JAN–FÉV', subLabel: '3 jours', isMultiDay: true, isCrossMonth: true }
);
checkPt(
  { date: '2027-01-30T10:00', dateFin: '2027-02-01T17:00' },
  { dayLabel: '30–1', monthLabel: 'JAN–FEV', subLabel: '3 dias', isMultiDay: true, isCrossMonth: true }
);
checkFr(
  { date: '2027-04-30', dateFin: '2027-05-02' },
  { dayLabel: '30–2', monthLabel: 'AVR–MAI', subLabel: '3 jours', isMultiDay: true, isCrossMonth: true }
);
checkPt(
  { date: '2027-04-30', dateFin: '2027-05-02' },
  { dayLabel: '30–2', monthLabel: 'ABR–MAI', subLabel: '3 dias', isMultiDay: true, isCrossMonth: true }
);

// 5. Stage à cheval sur 2 années (Décembre 2026 -> Janvier 2027)
checkFr(
  { date: '2026-12-30T10:00', dateFin: '2027-01-02T17:00' },
  { dayLabel: '30–2', monthLabel: 'DÉC–JAN', subLabel: '4 jours', isMultiDay: true, isCrossMonth: true }
);
checkPt(
  { date: '2026-12-30T10:00', dateFin: '2027-01-02T17:00' },
  { dayLabel: '30–2', monthLabel: 'DEZ–JAN', subLabel: '4 dias', isMultiDay: true, isCrossMonth: true }
);

// 6. Prestation nocturne (21:00 -> 01:30 lendemain) : reste mono-jour
checkFr(
  { date: '2027-03-13T21:00', dateFin: '2027-03-14T01:30' },
  { dayLabel: '13', monthLabel: 'MARS', subLabel: '21:00', isMultiDay: false, isCrossMonth: false }
);

// 7. Tableur Studio (date sans heure + heureDebut) & Option rapide Diffusion (date seule sans heure)
checkFr(
  { date: '2027-03-13', heureDebut: '20:30' },
  { dayLabel: '13', monthLabel: 'MARS', subLabel: '20:30', isMultiDay: false, isCrossMonth: false }
);
checkFr(
  { date: '2027-03-13' },
  { dayLabel: '13', monthLabel: 'MARS', subLabel: '', isMultiDay: false, isCrossMonth: false }
);

// 8. Vérification parité i18n & câblage AgendaEventTicketCard
assert.strictEqual(fr.agenda.ticketMultiDayDuration, '{{count}} jours');
assert.strictEqual(pt.agenda.ticketMultiDayDuration, '{{count}} dias');
const ticketCardSrc = fs.readFileSync(path.join(rootDir, 'src/components/agenda/AgendaEventTicketCard.jsx'), 'utf8');
assert.ok(ticketCardSrc.includes('<AgendaEventDateStub'), 'AgendaEventTicketCard doit utiliser AgendaEventDateStub');

console.log('✅ Tous les tests unitaires du talon de date multi-jours (AgendaEventDateStub) ont réussi !');
