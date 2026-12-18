import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  filterAndPartitionStudioEvents,
  filterPastEventsBySeason,
  getStudioSeasonOptions
} from '../src/utils/studioSocialEventsUtils.js';
import {
  formatDefaultHashtags,
  buildEventPublicationText,
  applyHashtagsNonDestructively,
  restoreEventMediaList
} from '../src/utils/studioSocialTextUtils.js';
import { shouldCleanEventIdOnNavigate } from '../src/utils/urlCleanupUtils.js';
import { canAccessTabPermission, canManageEvents } from '../src/utils/permissionUtils.js';
import { getCurrentSeason, getPreviousSeason } from '../src/utils/seasonUtils.js';
import { countUsefulLines } from '../.agents/hooks/pre_write_guard.mjs';
import { fr as frLocale } from '../src/locales/fr.js';
import { pt as ptLocale } from '../src/locales/pt.js';

/**
 * Suite de tests automatisés — Passe 1 : Studio Social
 * Vérifie : filtrage temporel & saisons, textes futurs/passés, protection des brouillons,
 * passerelle Agenda -> Studio Social, RBAC Com', 0 alert/window.confirm, parité FR/PT-BR et plafonds.
 */

function formatIsoOffset(daysOffset) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function makeTranslator(dict) {
  return (key, vars = {}) => {
    const value = key.split('.').reduce((acc, part) => (acc ? acc[part] : undefined), dict);
    if (typeof value !== 'string') return key;
    return value.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? ''));
  };
}

const tFr = makeTranslator(frLocale);
const tPt = makeTranslator(ptLocale);

// 1. Tri & filtrage temporel + saisons + exclusion sondage / annulé
{
  const events = [
    { id: 'up-late', titre: 'Concert Lointain', date: formatIsoOffset(30), status: 'confirme' },
    { id: 'up-soon', titre: 'Répétition Proche', date: formatIsoOffset(3), status: 'confirme' },
    { id: 'past-yesterday', titre: 'Cortège Hier', date: formatIsoOffset(-1), status: 'confirme' },
    { id: 'past-old-season', titre: 'Festival Saison N-1', date: formatIsoOffset(-400), status: 'confirme' },
    { id: 'poll-status', titre: 'Sondage Date', date: formatIsoOffset(5), status: 'sondage' },
    { id: 'poll-flag', titre: 'Sondage Flag', date: formatIsoOffset(6), isPoll: true },
    { id: 'cancelled', titre: 'Sortie Annulée', date: formatIsoOffset(8), status: 'annule' }
  ];

  const { eligibleEvents, upcomingEvents, pastEvents } = filterAndPartitionStudioEvents(events);
  assert.equal(eligibleEvents.length, 4, 'Les sondages et événements annulés doivent être exclus.');
  assert.deepEqual(
    upcomingEvents.map((e) => e.id),
    ['up-soon', 'up-late'],
    'Les événements à venir doivent être triés par ordre chronologique croissant (ASC).'
  );
  assert.deepEqual(
    pastEvents.map((e) => e.id),
    ['past-yesterday', 'past-old-season'],
    'Les événements passés doivent être triés par ordre antéchronologique décroissant (DESC).'
  );

  const currentSeason = getCurrentSeason(9);
  const previousSeason = getPreviousSeason(currentSeason);
  const { seasonOptions } = getStudioSeasonOptions(pastEvents, 9);
  assert.equal(seasonOptions[0], currentSeason, 'La saison courante doit être en tête des options.');
  assert.ok(seasonOptions.includes(previousSeason), 'La saison N-1 doit figurer dans les options.');

  const allPast = filterPastEventsBySeason(pastEvents, 'all', 9);
  assert.equal(allPast.length, 2, 'Option Toutes les saisons doit retourner tous les événements passés.');

  const oldSeasonPast = filterPastEventsBySeason(pastEvents, previousSeason, 9);
  assert.ok(
    oldSeasonPast.some((e) => e.id === 'past-old-season'),
    'Le filtre par saison N-1 doit isoler les événements de la saison antérieure.'
  );
}

// 2. Gabarit de texte différencié (À venir vs Passé sans horaire dépassé) & hashtags assoc
{
  const customTags = formatDefaultHashtags(['#MaracatuNacao', '#BaqueVirado']);
  assert.equal(customTags, '#MaracatuNacao #BaqueVirado', 'Ne pas injecter #OGirador en dur si l association a ses tags.');
  assert.equal(formatDefaultHashtags([]), '#OGirador', 'Repli #OGirador uniquement si aucun tag configuré.');

  const upcomingEv = {
    id: 'evt-up',
    titre: 'Cortejo de Printemps',
    date: formatIsoOffset(10),
    horairesPassages: '15h00 - 17h30',
    lieu: 'Place Royale',
    lienSocial: 'https://exemple.org/cortejo'
  };
  const upcomingFr = buildEventPublicationText({ event: upcomingEv, hashtags: customTags, intlLocale: 'fr-FR', t: tFr });
  assert.ok(upcomingFr.includes('Cortejo de Printemps'), 'Le titre doit figurer dans le texte à venir.');
  assert.ok(upcomingFr.includes('15h00 - 17h30'), 'Les horaires doivent figurer pour un événement à venir.');
  assert.ok(upcomingFr.includes('Place Royale'), 'Le lieu doit figurer.');
  assert.ok(upcomingFr.includes('https://exemple.org/cortejo'), 'Le lien social doit figurer.');
  assert.ok(!upcomingFr.includes('#OGirador'), 'Pas de #OGirador forcé quand l association a ses tags.');

  const pastEv = {
    id: 'evt-past',
    titre: 'Fête de la Musique',
    date: formatIsoOffset(-5),
    horairesPassages: '18h00 - 20h00',
    heureDebut: '18:00',
    lieu: 'Quai de Loire'
  };
  const pastFr = buildEventPublicationText({ event: pastEv, hashtags: customTags, intlLocale: 'fr-FR', t: tFr });
  assert.ok(pastFr.startsWith('✨ Retour sur Fête de la Musique !'), 'Amorce FR passée attendue.');
  assert.ok(!pastFr.includes('18h00'), 'Aucun horaire de convocation dépassé ne doit apparaître pour un événement passé.');
  assert.ok(pastFr.includes('Quai de Loire'), 'Le lieu doit être conservé sur le retour événement passé.');

  const pastPt = buildEventPublicationText({ event: pastEv, hashtags: customTags, intlLocale: 'pt-BR', t: tPt });
  assert.ok(pastPt.startsWith('✨ Retrospectiva: Fête de la Musique !'), 'Amorce PT-BR passée attendue.');
  assert.ok(!pastPt.includes('18h00'), 'Aucun horaire dépassé en PT-BR.');
}

// 3. Non-destruction des brouillons (`publicationTexte`, `publicationMediaUrls`) et des hashtags
{
  const customBody = 'Merci à toute la troupe pour cette énergie incroyable hier soir ! 🥁🔥';
  const initialDraft = `${customBody}\n\n#Maracatu #Baque`;
  const updated = applyHashtagsNonDestructively(initialDraft, '#Maracatu #Baque', '#Maracatu #Baque #Nantes');
  assert.ok(updated.includes(customBody), 'Le corps personnalisé ne doit jamais être effacé lors de l ajout d un hashtag.');
  assert.ok(updated.endsWith('#Maracatu #Baque #Nantes'), 'Les nouveaux hashtags doivent remplacer uniquement le bloc final.');

  const cleared = applyHashtagsNonDestructively(updated, '#Maracatu #Baque #Nantes', '');
  assert.equal(cleared, customBody, 'La suppression de tous les hashtags doit préserver intact le corps du message.');

  const savedEvent = {
    id: 'evt-saved',
    titre: 'Défilé',
    imageUrl: 'https://cdn.example/poster.jpg',
    publicationVisuelUrl: 'https://cdn.example/visuel.png',
    publicationMediaUrls: ['https://cdn.example/p1.jpg', 'https://cdn.example/p2.jpg', 'https://cdn.example/p3.jpg']
  };
  const restored = restoreEventMediaList(savedEvent);
  assert.equal(restored.length, 3, 'L intégralité du carrousel publicationMediaUrls doit être restaurée.');
  assert.equal(restored[0].url, 'https://cdn.example/p1.jpg');
  assert.equal(restored[0].isCover, true);
  assert.equal(restored[1].isCover, false);

  const fallbackEvent = {
    id: 'evt-fallback',
    titre: 'Concert',
    imageUrl: 'https://cdn.example/affiche.jpg',
    publicationVisuelUrl: 'https://cdn.example/visuel-forum.png'
  };
  const restoredFallback = restoreEventMediaList(fallbackEvent);
  assert.equal(restoredFallback.length, 1);
  assert.equal(restoredFallback[0].url, 'https://cdn.example/visuel-forum.png', 'Repli prioritaire sur publicationVisuelUrl.');
}

// 4. Passerelle Agenda -> Studio Social & RBAC profil doté uniquement de `studio-social`
{
  assert.equal(
    shouldCleanEventIdOnNavigate('studio-social', null),
    false,
    'eventId ne doit pas être purgé lors de la navigation vers studio-social.'
  );
  assert.equal(
    shouldCleanEventIdOnNavigate('dashboard', null),
    true,
    'eventId doit continuer à être purgé sur les autres vues sans eventId explicite.'
  );

  const comOnlyProfile = {
    uid: 'user-com-1',
    role: 'membre',
    statut: 'actif',
    groupId: 'troupe-test',
    tags: ['badge-com']
  };
  const matrice = {
    'studio-social': ['badge-com'],
    agenda: ['admin']
  };
  const hasStudioAccess = canAccessTabPermission('studio-social', 'studio', comOnlyProfile, matrice, ['badge-com'], false, []);
  const hasEventManageAccess = canManageEvents(comOnlyProfile, matrice, ['badge-com'], { eventGroupId: 'troupe-test' });
  assert.equal(hasStudioAccess, true, 'Un membre doté du droit studio-social doit accéder au Studio Social.');
  assert.equal(hasEventManageAccess, false, 'Un profil Com pur ne doit pas obtenir canManageEvents (édition/suppression).');

  // Vérification du câblage réel dans EventDetails.jsx, App.jsx et StudioSocial.jsx
  const eventDetailsSrc = fs.readFileSync(path.resolve('src/components/EventDetails.jsx'), 'utf8');
  assert.ok(
    eventDetailsSrc.includes("onNavigateToView('studio-social', { eventId: event.id })"),
    'EventDetails doit transmettre { eventId: event.id } vers studio-social.'
  );
  assert.ok(
    eventDetailsSrc.includes('canAccessStudioSocial'),
    'EventDetails doit exposer le bouton Préparer la publication via canAccessStudioSocial.'
  );

  const appSrc = fs.readFileSync(path.resolve('src/App.jsx'), 'utf8');
  assert.ok(appSrc.includes('shouldCleanEventIdOnNavigate'), 'App.jsx doit préserver eventId pour studio-social.');
  assert.ok(appSrc.includes('initialEventId={studioSocialEventId}'), 'App.jsx doit transmettre initialEventId à StudioSocial.');

  const studioSrc = fs.readFileSync(path.resolve('src/components/StudioSocial.jsx'), 'utf8');
  assert.ok(
    studioSrc.includes('canManageCurrentEvent && thumbnailUrl && !selectedEvent.imageUrl'),
    'handleSaveVideoUrl ne doit mettre à jour imageUrl que si canManageEvents est accordé.'
  );
}

// 5. Zéro alert() / window.confirm(), URL.revokeObjectURL, plafonds lignes utiles & parité 1:1 FR === PT-BR
{
  const studioFiles = [
    'src/components/StudioSocial.jsx',
    'src/components/studio/StudioMultiPhotoManager.jsx',
    'src/components/studio/StudioMediaThumbnailGrid.jsx',
    'src/components/studio/StudioEventModeSelector.jsx',
    'src/components/studio/StudioSocialAdminConfigPanel.jsx',
    'src/components/studio/StudioAdminChipSection.jsx',
    'src/components/studio/StudioSocialPreview.jsx',
    'src/components/studio/preview/InstagramPreviewCard.jsx',
    'src/hooks/useStudioSocialData.js',
    'src/utils/studioPhotoUploadUtils.js',
    'src/utils/studioSocialEventsUtils.js',
    'src/utils/studioSocialTextUtils.js',
    'src/utils/studioSocialBlobUtils.js',
    'src/utils/studioSocialExportUtils.js'
  ];

  const newFiles = [
    'src/utils/studioPhotoUploadUtils.js',
    'src/components/studio/StudioMediaThumbnailGrid.jsx',
    'src/utils/studioSocialEventsUtils.js',
    'src/utils/studioSocialTextUtils.js',
    'src/utils/studioSocialBlobUtils.js',
    'src/utils/studioSocialExportUtils.js',
    'src/hooks/useStudioSocialData.js',
    'src/components/studio/StudioEventModeSelector.jsx',
    'src/components/studio/StudioSocialAdminConfigPanel.jsx',
    'src/components/studio/StudioAdminChipSection.jsx'
  ];

  for (const rel of studioFiles) {
    const content = fs.readFileSync(path.resolve(rel), 'utf8');
    assert.ok(!/\balert\s*\(/.test(content), `alert() interdit détecté dans ${rel}`);
    assert.ok(!/\bwindow\.confirm\s*\(/.test(content), `window.confirm() interdit détecté dans ${rel}`);
  }

  for (const rel of newFiles) {
    const useful = countUsefulLines(fs.readFileSync(path.resolve(rel), 'utf8'));
    assert.ok(useful <= 155, `Nouveau fichier ${rel} dépasse 155 L utiles (${useful} L).`);
  }

  const multiPhotoLines = countUsefulLines(fs.readFileSync(path.resolve('src/components/studio/StudioMultiPhotoManager.jsx'), 'utf8'));
  assert.ok(multiPhotoLines <= 195, `StudioMultiPhotoManager.jsx doit être <= 195 L utiles (${multiPhotoLines} L).`);

  const blobUtilsSrc = fs.readFileSync(path.resolve('src/utils/studioSocialBlobUtils.js'), 'utf8');
  assert.ok(blobUtilsSrc.includes('URL.revokeObjectURL'), 'Nettoyage URL.revokeObjectURL requis dans studioSocialBlobUtils.js.');

  const hookSrc = fs.readFileSync(path.resolve('src/hooks/useStudioSocialData.js'), 'utf8');
  assert.ok(
    hookSrc.includes('if (!groupId || (!user?.uid && !isDemoMode()))'),
    'Garde Firestore user?.uid || isDemoMode() obligatoire dans useStudioSocialData.js.'
  );

  // Parité stricte 1:1 fr.js === pt.js sur studioSocial et l'ensemble des clés
  function flattenKeys(obj, prefix = '') {
    const keys = [];
    for (const [k, v] of Object.entries(obj || {})) {
      const full = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        keys.push(...flattenKeys(v, full));
      } else {
        keys.push(full);
      }
    }
    return keys.sort();
  }

  const frStudioKeys = flattenKeys(frLocale.studioSocial);
  const ptStudioKeys = flattenKeys(ptLocale.studioSocial);
  assert.deepEqual(frStudioKeys, ptStudioKeys, 'Parité stricte 1:1 requise sur studioSocial (fr.js === pt.js).');

  const frAllKeys = flattenKeys(frLocale);
  const ptAllKeys = flattenKeys(ptLocale);
  assert.deepEqual(frAllKeys, ptAllKeys, 'Parité stricte 1:1 requise sur l ensemble de fr.js === pt.js.');
}

console.log('✅ Tous les tests Studio Social (Passés/Saisons, Libre, Brouillons, Passerelle Agenda, RBAC, Multi-Photos, i18n 1:1) sont VERTS !');
