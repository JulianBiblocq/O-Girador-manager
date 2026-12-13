import React from 'react';
import XiloAvatar from '../XiloAvatar';
import {
  formatBirthdayShort,
  isDefaultMemberBadge,
  resolveMemberInstrumentSubtitle,
  resolveMemberLevel,
  resolvePedagogicalRoles
} from './trombinoscopeUtils';

// Vignette timbre ultra-dense pour la planche du Trombinoscope (Mosaïque dense à hauteur harmonisée).
function MemberStampCard({
  member,
  isOnline = false,
  isCurrentUser = false,
  canSeePushStatus = false,
  pupitreColor = '#181716',
  onClick,
  onEditPhoto,
  t = (key) => key,
  locale = 'fr'
}) {
  const { prenom = '', nom = '', surnom = '', photoURL = null, role = 'membre', isDependent = false, isGhost = false, primaryInstrumentName = '' } = member;
  const isPushReachable = Array.isArray(member.fcmTokens) && member.fcmTokens.length > 0;
  const fullName = `${prenom} ${nom}`.trim() || t('trombiUi.memberFallback');
  const initialName = `${prenom} ${nom ? `${nom[0].toUpperCase()}.` : ''}`.trim();
  const instrumentSubtitle = resolveMemberInstrumentSubtitle(member, t);
  const memberLevel = resolveMemberLevel(member);
  const isBirthdateConsent = Boolean(member.afficherDateNaissance ?? member.publierDateNaissance);
  const formattedBirthday = (isBirthdateConsent && member.dateNaissance) ? formatBirthdayShort(member.dateNaissance, locale) : null;
  const { isMestreBatucada, isMestreDanse, pedagogicalTitle } = resolvePedagogicalRoles(member);
  const memberTags = Array.isArray(member.tags) ? member.tags : [];
  const isBureauOrCA = ['bureau', 'ca', 'admin', 'super-admin', 'president', 'tresorier', 'secretaire'].includes(role) ||
    memberTags.some((tg) => /bureau|ca|president|président|tresorier|trésorier/i.test(String(tg).replace(/\./g, '')));

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onClick && onClick(member)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (onClick) onClick(member);
        }
      }}
      className={`group relative h-full flex flex-col justify-between rounded-md border-2 border-[var(--color-cordel-encre,#181716)] bg-[var(--color-cordel-kraft-sombre,#e2d6b5)] shadow-[2px_2px_0px_0px_#181716] overflow-hidden cursor-pointer transition-transform hover:-translate-y-0.5 active:translate-y-0 select-none ${
        isGhost ? 'opacity-65 hover:opacity-100 grayscale-[0.25] hover:grayscale-0' : ''
      }`}
      title={t('trombiUi.openCardTitle', { name: `${fullName}${surnom ? ` ("${surnom}")` : ''}` })}
    >
      {/* 1. Zone Photo */}
      <div className="aspect-square w-full shrink-0 overflow-hidden bg-neutral-900 relative flex items-center justify-center">
        <XiloAvatar src={photoURL} name={fullName} size="100%" className="w-full h-full rounded-none border-none shadow-none" />

        {/* Pastille de présence en ligne et voyant Push Bureau/CA (Haut Gauche) */}
        <div className="absolute top-1 left-1 z-20 flex items-center gap-1">
          {isOnline && (
            <span className="w-2.5 h-2.5 bg-emerald-500 border border-white rounded-full shadow-xs flex items-center justify-center" title={t('trombinoscope.onlineNow')}>
              <span className="w-1 h-1 bg-white rounded-full animate-ping" />
            </span>
          )}
          {canSeePushStatus && !isDependent && !isGhost && (
            <span
              className={`text-[8px] leading-none px-1 py-0.5 rounded border shadow-xs font-black ${isPushReachable ? 'bg-[var(--color-cordel-vert,#2d6a4f)] text-white border-stone-900' : 'bg-stone-200/90 text-stone-600 border-stone-400'}`}
              title={isPushReachable ? t('trombinoscope.pushReachableTitle') : t('trombinoscope.pushUnreachableTitle')}
            >
              {isPushReachable ? '🔔' : '🔕'}
            </span>
          )}
        </div>

        {/* Micro-tampons inclinés pour les distinctions (Haut Droite) */}
        <div className="absolute top-1 right-1 z-20 flex items-center gap-0.5">
          {isMestreBatucada && (
            <span className="text-[10px] leading-none px-1 py-0.5 rounded bg-amber-400 text-stone-900 border border-stone-900 shadow-xs font-black rotate-[6deg]" title={pedagogicalTitle || t('trombiUi.mestreSectionTitle')}>👑</span>
          )}
          {isMestreDanse && (
            <span className="text-[10px] leading-none px-1 py-0.5 rounded bg-amber-400 text-stone-900 border border-stone-900 shadow-xs font-black rotate-[6deg]" title={pedagogicalTitle || t('trombiUi.danceMestraFallback')}>💃👑</span>
          )}
          {!isMestreBatucada && !isMestreDanse && isBureauOrCA && (
            <span className="text-[10px] leading-none px-1 py-0.5 rounded bg-blue-100 text-blue-900 border border-stone-900 shadow-xs font-black rotate-[-4deg]" title={t('trombiUi.boardTitle')}>🏛️</span>
          )}
          {member.isLeadSinger && (
            <span className="text-[10px] leading-none px-1 py-0.5 rounded bg-amber-100 text-amber-900 border border-stone-900 shadow-xs font-black rotate-[-3deg]" title={t('trombiUi.leadSingerBadge')}>🎤</span>
          )}
          {isDependent && (
            <span className="text-[10px] leading-none px-1 py-0.5 rounded bg-pink-100 text-pink-900 border border-stone-900 shadow-xs font-black rotate-[3deg]" title={t('profileUi.childBadge')}>👶</span>
          )}
        </div>

        {/* Badge Secours / Polyvalence en bas à gauche de la photo */}
        {isGhost && (
          <span className="absolute bottom-1 left-1 z-20 text-[7.5px] font-black uppercase tracking-wider bg-amber-100/95 text-amber-950 border border-amber-600/50 px-1 py-0.2 rounded shadow-xs" title={t('trombiUi.polyvalencePrincipalBadge', { primary: primaryInstrumentName || t('trombinoscope.other') })}>
            👻 {t('trombiUi.backupShortBadge')}
          </span>
        )}

        {/* Bouton direct pour changer sa propre photo (Utilisateur connecté) */}
        {isCurrentUser && onEditPhoto && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEditPhoto(photoURL);
            }}
            className="absolute bottom-1 right-1 z-25 w-5 h-5 rounded-full bg-encre-noire text-white border border-white/60 flex items-center justify-center text-[9px] hover:scale-110 active:scale-95 shadow-xs"
            title={t('trombinoscope.editPhotoFilter')}
          >
            📸
          </button>
        )}
      </div>

      {/* 2. Cartouche texte inférieur */}
      <div className="flex-1 flex flex-col justify-between p-2 sm:p-2.5 text-center bg-[var(--color-cordel-fond,#f4ecd8)] border-t border-[var(--color-cordel-encre,#181716)]">
        <div className="flex flex-col items-center gap-0.5 w-full">
          <span className="text-[11px] sm:text-xs font-black truncate max-w-full text-[var(--color-cordel-encre,#181716)] leading-tight" title={fullName}>
            {initialName}
          </span>
          {surnom && (
            <span className="text-[8.5px] italic truncate max-w-full text-[var(--color-cordel-marron,#8b2a1a)] font-serif leading-none">
              &quot;{surnom}&quot;
            </span>
          )}
          {instrumentSubtitle && (
            <span className="text-[8px] uppercase tracking-wider truncate max-w-full text-stone-600 dark:text-stone-300 font-bold leading-none" title={instrumentSubtitle}>
              {instrumentSubtitle}
            </span>
          )}
        </div>

        <div className="flex flex-col items-center justify-end gap-0.5 w-full mt-auto pt-1 min-h-[38px] sm:min-h-[42px]">
          {memberLevel && (
            <span className={`text-[7.5px] font-black uppercase px-1 py-0.2 rounded leading-none truncate max-w-[95px] mx-auto border ${memberLevel === 'La référence' ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-400' : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-400'}`} title={t('trombiUi.levelTooltip', { level: memberLevel })}>
              {memberLevel === 'La référence' ? '🏆 ' : '🌱 '}{memberLevel}
            </span>
          )}

          {formattedBirthday && (
            <span className="text-[7.5px] sm:text-[8px] font-bold text-stone-600 dark:text-stone-300 leading-none truncate flex items-center justify-center gap-0.5" title={t('trombiUi.birthdayTooltip', { date: formattedBirthday })}>
              <span>🎂</span> {formattedBirthday}
            </span>
          )}

          {Array.isArray(member.secondaryBadges) && member.secondaryBadges.length > 0 && (
            <div className="flex flex-wrap justify-center items-center gap-0.5 mt-0.5">
              {member.secondaryBadges
                .filter((badge) => !isDefaultMemberBadge(badge))
                .slice(0, 3)
                .map((badge, idx) => (
                  <span key={idx} className="text-[7.5px] font-black uppercase px-1 py-0.2 rounded bg-black/5 dark:bg-white/10 text-stone-700 dark:text-stone-300 border border-stone-400/40 leading-none truncate max-w-[85px]" title={badge}>
                    {badge}
                  </span>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Liseré inférieur aux couleurs du pupitre */}
      <div className="h-1 w-full shrink-0" style={{ backgroundColor: pupitreColor || 'var(--color-cordel-encre,#181716)' }} />
    </div>
  );
}

const arePropsEqual = (p, n) => (
  p.member.id === n.member.id && p.isOnline === n.isOnline && p.isCurrentUser === n.isCurrentUser &&
  p.canSeePushStatus === n.canSeePushStatus && p.locale === n.locale &&
  Boolean(p.member.fcmTokens?.length) === Boolean(n.member.fcmTokens?.length) &&
  p.pupitreColor === n.pupitreColor && p.member.photoURL === n.member.photoURL &&
  p.member.prenom === n.member.prenom && p.member.nom === n.member.nom && p.member.surnom === n.member.surnom &&
  p.member.role === n.member.role && p.member.instrument === n.member.instrument &&
  p.member.instrumentPrincipal === n.member.instrumentPrincipal &&
  p.member.primaryPupitreId === n.member.primaryPupitreId &&
  p.member.niveau === n.member.niveau && p.member.level === n.member.level &&
  p.member.isLeadSinger === n.member.isLeadSinger && p.member.isDependent === n.member.isDependent &&
  p.member.dateNaissance === n.member.dateNaissance &&
  p.member.afficherDateNaissance === n.member.afficherDateNaissance &&
  JSON.stringify(p.member.tags) === JSON.stringify(n.member.tags) &&
  JSON.stringify(p.member.secondaryBadges) === JSON.stringify(n.member.secondaryBadges)
);

export default React.memo(MemberStampCard, arePropsEqual);
