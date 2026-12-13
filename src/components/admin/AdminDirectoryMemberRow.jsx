import React from 'react';
import { isMemberArchived } from '../../utils/memberUtils';
import { getMemberPushDiagnosticBadge } from '../../utils/pushDiagnosticsUtils';
import { resolveSectionBadgeIcon } from '../../utils/associationSectionsHelper';

/**
 * Ligne d'un membre dans le tableau Annuaire & Export (`AdminExport.jsx`).
 * Affiche le statut Push ainsi que le badge de télé-diagnostic explicite pour les membres non-joignables.
 */
export default function AdminDirectoryMemberRow({
  member,
  getPratiquesList,
  tRole,
  t,
  actionLoadingId,
  canCreateMember,
  canRescueMember = false,
  onToggleArchive,
  onOpenAccessRescue
}) {
  const pratiques = getPratiquesList(member);
  const isArchived = isMemberArchived(member);
  const isLoading = actionLoadingId === member.id;
  const isPushReachable = Array.isArray(member.fcmTokens) && member.fcmTokens.length > 0;
  const pushDiag = getMemberPushDiagnosticBadge(member);

  return (
    <tr className="hover:bg-cordel-bg/40 transition-colors">
      <td className="px-2 py-2 md:px-4 md:py-2.5 font-bold truncate max-w-[150px]">
        {member.prenom} {member.nom}
      </td>
      <td className="px-2 py-2 md:px-4 md:py-2.5 truncate max-w-[200px]">
        {member.email}
      </td>
      <td className="px-2 py-2 md:px-4 md:py-2.5 whitespace-nowrap">
        {member.telephone || '-'}
      </td>
      <td className="px-2 py-2 md:px-4 md:py-2.5 whitespace-nowrap">
        <span className="theme-stamp-badge theme-stamp-badge-wood text-[7.5px] border-dashed">
          {member.role === 'membre' || !member.role
            ? member.genre === 'femme'
              ? t('secretariat.badgeMemberFem')
              : t('secretariat.badgeMemberMasc')
            : tRole(member.role, member.genre)}
        </span>
      </td>
      <td className="px-2 py-2 md:px-4 md:py-2.5 max-w-[240px]">
        {pratiques.length === 0 ? (
          <span className="opacity-50 text-[11px]">
            {member.statutActuel === 'en_attente' ? t('lot2.secretariatUi.memberPending') : '-'}
          </span>
        ) : (
          <div className="flex flex-wrap gap-1 items-center">
            {pratiques.map((pratique, pIdx) => {
              const isSecondary = typeof pratique === 'string' && /danse|passista|corps|chor[eé]/i.test(pratique);
              const badgeIcon = resolveSectionBadgeIcon(pratique);
              return (
                <span
                  key={`${member.id}-prat-${pIdx}`}
                  className={`theme-stamp-badge ${
                    isSecondary
                      ? 'theme-stamp-badge-ocre text-[8px] bg-amber-500/15 border-amber-800/40 text-amber-950 font-black'
                      : 'theme-stamp-badge-wood text-[8px]'
                  } px-1.5 py-0.5 normal-case font-bold inline-flex items-center gap-1 shadow-none`}
                >
                  {badgeIcon} {pratique}
                </span>
              );
            })}
          </div>
        )}
      </td>
      <td className="px-2 py-2 md:px-4 md:py-2.5 whitespace-nowrap text-right">
        <div className="inline-flex items-center justify-end gap-1.5 flex-nowrap">
          <span
            className={`theme-stamp-badge text-[7.5px] font-black px-1.5 py-0.5 max-w-[220px] truncate inline-block align-middle ${
              isPushReachable
                ? 'bg-[var(--color-cordel-vert)]/15 border-[var(--color-cordel-vert)]/40 text-[var(--color-cordel-vert)]'
                : 'bg-stone-200/80 border-stone-400/50 text-stone-700'
            }`}
            title={pushDiag.tooltip || pushDiag.label}
          >
            {isPushReachable ? '🔔 PUSH' : `🔕 ${t('lot2.secretariatUi.memberMuted', { label: pushDiag.shortLabel })}`}
          </span>
          {isArchived ? (
            <span className="theme-stamp-badge text-[7.5px] bg-red-600/15 border-red-700/40 text-red-900 dark:text-red-300 font-black px-1.5 py-0.5">
              🗄️ {t('lot2.secretariatUi.memberArchived')}
            </span>
          ) : (
            <span className="theme-stamp-badge text-[7.5px] bg-[var(--color-cordel-vert)]/15 border-[var(--color-cordel-vert)]/40 text-[var(--color-cordel-vert)] font-black px-1.5 py-0.5">
              {t('lot2.secretariatUi.memberActive')}
            </span>
          )}
          {canRescueMember && Boolean(member.email) && onOpenAccessRescue && (
            <button
              type="button"
              onClick={() => onOpenAccessRescue(member)}
              className="text-[10px] font-black px-1.5 py-0.5 rounded shadow-xs active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer transition-colors border bg-[var(--cordel-paper)] hover:bg-[var(--color-cordel-ocre)] text-encre-noire hover:text-white border-encre-noire/40"
              title={t('accessRescue.btnTooltip') || 'Accès / Mot de passe'}
              aria-label={t('accessRescue.btnTooltip') || 'Accès / Mot de passe'}
            >
              🔑
            </button>
          )}
          {canCreateMember && (
            <button
              type="button"
              onClick={() => onToggleArchive(member)}
              disabled={isLoading}
              className={`text-[9px] font-black uppercase px-2 py-0.5 rounded shadow-xs active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer transition-colors border ${
                isArchived
                  ? 'bg-[var(--color-cordel-vert)]/10 hover:bg-[var(--color-cordel-vert)] text-[var(--color-cordel-vert)] hover:text-white border-[var(--color-cordel-vert)]/40'
                  : 'bg-cordel-wood/10 hover:bg-cordel-wood text-cordel-wood hover:text-white border-cordel-wood/30'
              }`}
              title={isArchived ? t('lot2.secretariatUi.titleUnarchive') : t('lot2.secretariatUi.titleArchive')}
            >
              {isLoading ? '...' : isArchived ? t('lot2.secretariatUi.btnUnarchive') : t('lot2.secretariatUi.btnArchive')}
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

