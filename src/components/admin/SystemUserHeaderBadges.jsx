import React from 'react';
import { resolveMemberArtisticProfile } from '../../utils/memberArtisticProfileUtils';
import { useTranslation } from '../LanguageContext';

/**
 * Badges synthétiques d'instrument validé, de vœux d'orientation et de pratique Danse
 * affichés dans l'en-tête d'une carte membre de `SystemUserList`.
 */
export default function SystemUserHeaderBadges({
  userItem,
  associationSettings = null,
  hasDanceSection = true,
  isNewMember = false
}) {
  const { t } = useTranslation();
  const artistic = resolveMemberArtisticProfile(userItem, associationSettings);
  const instLabel = artistic.isPureDancer ? '' : (artistic.displayInstrument || '');
  const declaredPupitre = String(userItem?.instrumentDeclare || '').trim();
  const rawWishes = Array.isArray(userItem?.voeuxInstruments) ? userItem.voeuxInstruments : [];
  const wishes = [
    userItem?.voeuPrincipal || (typeof rawWishes[0] === 'string' ? rawWishes[0] : rawWishes[0]?.instrument),
    userItem?.voeuSecondaire || (typeof rawWishes[1] === 'string' ? rawWishes[1] : rawWishes[1]?.instrument),
    userItem?.voeuTertiaire || (typeof rawWishes[2] === 'string' ? rawWishes[2] : rawWishes[2]?.instrument)
  ].filter(Boolean);

  const showWishes = wishes.length > 0 && ((!userItem?.instrument && !userItem?.instrumentPrincipal) || isNewMember);
  const showDanceBadge = hasDanceSection && (
    userItem?.pratiqueDanse === true ||
    (userItem?.niveauDanse && userItem.niveauDanse !== 'aucun')
  );

  return (
    <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
      {instLabel && (
        <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] px-1.5 py-0.2 normal-case tracking-normal">
          🥁 {instLabel}
        </span>
      )}
      {declaredPupitre && (
        <span className="text-[8px] font-black text-amber-900 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/50 px-1.5 py-0.5 rounded border border-amber-400">
          🥁 {t('memberLifecycle.declaredPupitreBadge')} : {declaredPupitre}
        </span>
      )}
      {showWishes && wishes.map((wish, idx) => (
        <span
          key={idx}
          className="text-[8px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-400/40"
          title={t('adminMembersUi.memberWishTooltip', { index: idx + 1 })}
        >
          {t('adminMembersUi.memberWishChip', { index: idx + 1, wish })}
        </span>
      ))}
      {showDanceBadge && (
        <span className="theme-stamp-badge theme-stamp-badge-wood text-[8px] px-1.5 py-0.2 normal-case tracking-normal">
          💃 {t('trombinoscope.dance')} {userItem.niveauDanse && userItem.niveauDanse !== 'aucun' ? `(${userItem.niveauDanse})` : ''}
        </span>
      )}
    </div>
  );
}
