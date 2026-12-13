import React from 'react';
import CordelButton from '../CordelButton';
import { formatTagGender } from '../../utils/tagUtils';
import {
  formatBirthdayShort,
  formatMemberLevel,
  isDefaultMemberBadge,
  getCanonicalTagKey,
  resolvePedagogicalRoles
} from './trombinoscopeUtils';

/**
 * Sous-composant affichant les détails musicaux, coordonnées et tags
 * dans la modale de consultation de membre (Bloc Anti-Monolithe).
 * N'affiche que les étiquettes métier ou administratives réelles (exclut 'Adhérent').
 */
export default function MemberDetailCardContent({
  member,
  percussions = [],
  hasDanse = false,
  niveauDanse = '',
  niveauxParInstrument = {},
  niveau = '',
  getPupitreName = (i) => i,
  showPhone = false,
  telephone = '',
  showBirthdate = false,
  dateNaissance = '',
  displayCity = '',
  validTags = [],
  majoriteFeminine = false,
  tagsDisponibles = [],
  isCurrentUser = false,
  onContactUser,
  onClose,
  t = (key) => key,
  locale = 'fr'
}) {
  const { isMestreDanse, pedagogicalTitle } = resolvePedagogicalRoles(member);

  // Filtrage strict : éliminer tout badge par défaut ('adhérent', 'adhérente', 'membre', etc.)
  // et déduplication canonique rigoureuse (unifie 'ca', 'c.a.', 'conseil d'administration', etc.)
  const seenCanonicalKeys = new Set();
  const visibleTags = [];

  (validTags || []).forEach((tag) => {
    const rawTagId = typeof tag === 'object' ? (tag.id || tag.nom || tag.label || '') : String(tag);
    const rawTagLabel = typeof tag === 'object' ? (tag.nom || tag.label || tag.id || '') : String(tag);
    const formatted = formatTagGender(tag, member?.genre, majoriteFeminine, tagsDisponibles);

    if (isDefaultMemberBadge(rawTagId) || isDefaultMemberBadge(rawTagLabel) || isDefaultMemberBadge(formatted)) {
      return;
    }

    const key = getCanonicalTagKey(tag) || getCanonicalTagKey(formatted);
    if (!key || seenCanonicalKeys.has(key)) return;

    seenCanonicalKeys.add(key);
    visibleTags.push({ tag, label: formatted });
  });

  return (
    <>
      {/* Pupitres et Instruments */}
      <div className="w-full p-2.5 rounded-lg bg-white/70 border border-encre-noire/20 text-left flex flex-col gap-1.5">
        <span className="text-[10px] uppercase font-bold text-stone-600 block border-b border-stone-200 pb-0.5">
          {t('trombiUi.musicPracticeHeading')}
        </span>
        {percussions.length > 0 && (
          <div className="flex flex-wrap gap-1 items-center">
            {percussions.map((inst) => {
              const instNiveau = niveauxParInstrument[inst] || niveau;
              const formattedLevel = instNiveau && instNiveau !== 'aucun' ? formatMemberLevel(instNiveau) : null;
              return (
                <span key={inst} className="px-2 py-0.5 rounded bg-cordel-bg border border-encre-noire/20 text-[10.5px] font-bold flex items-center gap-1">
                  {getPupitreName(inst) || inst}
                  {formattedLevel && (
                    <span className="text-[8px] uppercase text-stone-600 dark:text-stone-300 font-black">
                      ({formattedLevel})
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        )}
        {hasDanse && (
          <div className="pt-1 border-t border-dotted border-stone-200 text-[11px] font-bold text-[var(--color-cordel-marron,#8b2a1a)]">
            💃 {t('trombinoscope.dance')} {isMestreDanse ? `• ${pedagogicalTitle || t('trombiUi.danceMestraFallback')} ` : ''}{niveauDanse && niveauDanse !== 'aucun' && formatMemberLevel(niveauDanse) ? `(${formatMemberLevel(niveauDanse)})` : ''}
          </div>
        )}
        {member?.isLeadSinger && (
          <div className="pt-1 border-t border-dotted border-stone-200 text-[11px] font-bold text-amber-800 dark:text-amber-300">
            🎤 {t('trombiUi.leadSingerBadge')}
          </div>
        )}
      </div>

      {/* Coordonnées si autorisées */}
      {(showPhone || showBirthdate || displayCity) && (
        <div className="w-full p-2.5 rounded-lg bg-white/70 border border-encre-noire/20 text-left text-[11px] flex flex-col gap-1">
          <span className="text-[10px] uppercase font-bold text-stone-600 block border-b border-stone-200 pb-0.5">
            {t('trombiUi.contactInfoHeading')}
          </span>
          {showPhone && (
            <div className="flex items-center justify-between">
              <span className="text-stone-600">{t('trombiUi.phoneLabel')}</span>
              <a href={`tel:${telephone.replace(/\s+/g, '')}`} className="font-bold text-[var(--color-cordel-vert)] hover:underline">
                📞 {telephone}
              </a>
            </div>
          )}
          {showBirthdate && formatBirthdayShort(dateNaissance, locale) && (
            <div className="flex items-center justify-between">
              <span className="text-stone-600">{t('trombiUi.birthdayLabel')}</span>
              <strong className="text-encre-noire">🎂 {formatBirthdayShort(dateNaissance, locale)}</strong>
            </div>
          )}
          {displayCity && (
            <div className="flex items-center justify-between">
              <span className="text-stone-600">{t('trombiUi.cityLabel')}</span>
              <strong className="text-encre-noire">📍 {displayCity}</strong>
            </div>
          )}
        </div>
      )}

      {/* Badges / Étiquettes Cordel */}
      {visibleTags.length > 0 && (
        <div className="flex flex-wrap gap-1 justify-center pt-1">
          {visibleTags.map((item, idx) => (
            <span
              key={idx}
              className="theme-stamp-badge theme-stamp-badge-wood text-[8px] rotate-[-2deg]"
            >
              {item.label}
            </span>
          ))}
        </div>
      )}

      {/* Bouton d'action directe : Contacter */}
      {!isCurrentUser && onContactUser && (
        <div className="w-full pt-2">
          <CordelButton
            variant="primary"
            onClick={() => {
              onContactUser(member.id);
              onClose();
            }}
            className="w-full py-2 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm"
          >
            <span>✉️</span> {t('trombinoscope.contact')}
          </CordelButton>
        </div>
      )}
    </>
  );
}
