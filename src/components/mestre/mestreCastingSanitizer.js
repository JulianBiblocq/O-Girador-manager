/**
 * Assainissement des vœux d'orientation Danse/Percussions pour `MestreOrientationCasting.jsx` (<= 145 lignes utiles).
 * Extrait du composant principal pour respecter strictement la Loi Anti-Monolithe et le Mode Cliquet.
 */
import { assignMemberCasting } from '../../services/memberLifecycleService';

/**
 * Assainit les vœux d'orientation d'un membre pour extraire "Danse" des vœux de percussions.
 * Si "Danse" figurait dans voeuPrincipal, voeuSecondaire, voeuTertiaire ou voeuxInstruments :
 * 1. Bascule pratiqueDanse à true.
 * 2. Purge "Danse" du tableau des vœux de percussions.
 * 3. Persiste l'assainissement dans Firestore si nécessaire.
 *
 * @param {Object} memberData - Données brutes du profil membre
 * @param {string} memberId - Identifiant Firestore du membre
 * @returns {Object} Copie assainie des données membre
 */
export function sanitizeMemberDanseWishes(memberData, memberId) {
  if (!memberData) return memberData;

  const copy = { ...memberData };
  let needsUpdate = false;

  const rawWishes = [
    copy.voeuPrincipal,
    copy.voeuSecondaire,
    copy.voeuTertiaire,
    ...(Array.isArray(copy.voeuxInstruments) ? copy.voeuxInstruments : [])
  ].filter(Boolean);

  const containsDanseWish = rawWishes.some((w) => typeof w === 'string' && w.toLowerCase().trim() === 'danse');
  const containsDanseInstrument = (copy.instrument || '').toLowerCase().trim() === 'danse' || (copy.instrumentPrincipal || '').toLowerCase().trim() === 'danse';

  if (containsDanseWish || containsDanseInstrument) {
    if (!copy.pratiqueDanse) {
      copy.pratiqueDanse = true;
      needsUpdate = true;
    }

    const cleanPercussionWishes = rawWishes.filter((w) => typeof w === 'string' && w.toLowerCase().trim() !== 'danse');
    const uniqueCleanWishes = Array.from(new Set(cleanPercussionWishes));

    if (JSON.stringify(copy.voeuxInstruments || []) !== JSON.stringify(uniqueCleanWishes)) {
      copy.voeuxInstruments = uniqueCleanWishes;
      copy.voeuPrincipal = uniqueCleanWishes[0] || '';
      copy.voeuSecondaire = uniqueCleanWishes[1] || '';
      copy.voeuTertiaire = uniqueCleanWishes[2] || '';
      needsUpdate = true;
    }

    if (needsUpdate && memberId) {
      try {
        const updatePayload = {
          pratiqueDanse: true,
          voeuxInstruments: copy.voeuxInstruments || [],
          voeuPrincipal: copy.voeuPrincipal || '',
          voeuSecondaire: copy.voeuSecondaire || '',
          voeuTertiaire: copy.voeuTertiaire || ''
        };
        assignMemberCasting({ groupId: copy.groupId, targetUserId: memberId, updates: updatePayload })
          .catch((err) => console.error("MestreOrientationCasting - Erreur de sauvegarde assainissement :", err));
      } catch (e) {
        console.error("MestreOrientationCasting - Erreur d'assainissement :", e);
      }
    }
  }

  return copy;
}
