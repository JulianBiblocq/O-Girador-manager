import React, { useState, useMemo } from 'react';
import { setMemberTags } from '../../services/memberLifecycleService';
import XiloAvatar from '../XiloAvatar';
import EmptyState from '../EmptyState';
import useConfirm from '../../hooks/useConfirm';
import useModalEscape from '../../hooks/useModalEscape';
import { useTranslation } from '../LanguageContext';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import { matchesMemberTagEntry } from '../../utils/adminMembersHelpers';

/**
 * Modale d'audit et de vue inverse des membres porteurs d'un badge spécifique.
 * Permet de visualiser instantanément qui possède une étiquette et de la retirer au besoin.
 */
export default function TagMembersAuditModal({ tag, members = [], groupId, onClose }) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast(3200);
  const [removingMemberId, setRemovingMemberId] = useState(null);

  useModalEscape(Boolean(tag), onClose);

  const carrierMembers = useMemo(() => {
    if (!tag || !Array.isArray(members)) return [];
    return members.filter((m) => Array.isArray(m.tags) && m.tags.some((uTag) => matchesMemberTagEntry(uTag, tag)));
  }, [members, tag]);

  const handleRemoveTag = async (member) => {
    if (!groupId || !member?.id || !tag || removingMemberId) return;

    const memberDisplayName = member.surnom
      ? `${member.surnom} (${member.prenom || ''} ${member.nom || ''})`.trim()
      : `${member.prenom || ''} ${member.nom || ''}`.trim() || t('adminMembersUi.thisMemberFallback');

    const tagDisplayName = tag.nomM || tag.id;

    const confirmDelete = await confirm({
      title: t('tagManagerUi.auditRemoveConfirmTitle'),
      message: t('tagManagerUi.auditRemoveConfirmMsg', { tag: tagDisplayName, member: memberDisplayName }),
      confirmText: t('tagManagerUi.auditRemoveConfirmBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!confirmDelete) return;

    setRemovingMemberId(member.id);
    try {
      const currentTags = Array.isArray(member.tags) ? member.tags : [];
      const updatedTags = currentTags.filter((uTag) => !matchesMemberTagEntry(uTag, tag));

      await setMemberTags({ groupId, targetUserId: member.id, tags: updatedTags });

      showToast(
        t('tagManagerUi.auditRemoveSuccessToast', { name: member.prenom || member.surnom || t('tagManagerUi.theMemberFallback') }),
        'success'
      );
    } catch (err) {
      console.error("TagMembersAuditModal - Erreur lors du retrait de l'étiquette :", err);
      showToast(t('tagManagerUi.auditRemoveErrorToast'), 'error');
    } finally {
      setRemovingMemberId(null);
    }
  };

  if (!tag) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[90dvh] flex flex-col bg-cordel-bg border-2 border-encre-noire shadow-[4px_4px_0px_0px_#181716] rounded-[8px_12px_10px_14px] overflow-hidden text-encre-noire mt-2 sm:mt-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 pt-2">
          <AgendaToastBanner toast={toast} onClose={clearToast} />
        </div>

        {/* En-tête de la modale */}
        <div className="p-4 border-b-2 border-encre-noire/20 bg-cordel-bg-light flex items-start justify-between gap-3 shrink-0">
          <div className="flex flex-col gap-1.5 min-w-0 flex-1 pr-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-widest text-cordel-wood bg-cordel-wood/10 px-2 py-0.5 rounded border border-cordel-wood/30">
                {t('tagManagerUi.auditBadgeTitle')}
              </span>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                carrierMembers.length > 0
                  ? 'bg-emerald-100 text-[var(--color-cordel-vert)] border-[#2d6a4f]/40'
                  : 'bg-cordel-master-dark/10 text-cordel-master-dark/60 border-cordel-master-dark/20'
              }`}>
                👥 {carrierMembers.length} {carrierMembers.length > 1 ? t('tagManagerUi.carriersPlural') : t('tagManagerUi.carrierSingular')}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap pt-0.5">
              <span className="theme-stamp-badge theme-stamp-badge-wood text-xs px-2.5 py-1 font-black">
                👨 {tag.nomM}
              </span>
              <span className="theme-stamp-badge theme-stamp-badge-ocre text-xs px-2.5 py-1 font-black">
                👩 {tag.nomF}
              </span>
              {tag.inheritsFrom && tag.inheritsFrom.length > 0 && (
                <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-amber-100/90 text-amber-900 border border-amber-400">
                  🔗 {t('tagManager.includes')} {tag.inheritsFrom.join(', ')}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -mt-2 rounded-lg text-encre-noire hover:text-cordel-wood hover:bg-black/5 active:bg-black/10 transition-colors cursor-pointer shrink-0 select-none touch-manipulation"
            title={t('common.close')}
            aria-label={t('common.close')}
          >
            <span className="text-xl font-black leading-none pointer-events-none">✕</span>
          </button>
        </div>

        {/* Corps de la modale */}
        <div className="p-4 flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-2.5">
          {carrierMembers.length === 0 ? (
            <EmptyState
              title={t('tagManagerUi.auditEmptyTitle')}
              description={t('tagManagerUi.auditEmptyDesc')}
              icon="🏷️"
              variant="card"
              className="py-8"
            />
          ) : (
            <div className="flex flex-col gap-2">
              <div className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark/70 px-1">
                {t('tagManagerUi.auditMembersWithRole', { count: carrierMembers.length })}
              </div>

              {carrierMembers.map((member) => {
                const fullName = `${member.prenom || ''} ${member.nom || ''}`.trim() || t('tagManagerUi.unnamedMember');
                const mainInstrument = member.instrumentPrincipal || member.pupitrePrincipal || member.role || t('trombiUi.memberFallback');
                const isRemoving = removingMemberId === member.id;

                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-3 p-2.5 bg-cordel-bg-light/70 border border-encre-noire/30 rounded-[6px_10px_8px_12px] shadow-[1px_1px_0px_0px_#181716] hover:bg-white/80 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <XiloAvatar src={member.avatar || member.photoURL} name={fullName} size={38} />
                      <div className="flex flex-col min-w-0">
                        <div className="text-xs font-black truncate text-encre-noire">
                          {fullName}
                          {member.surnom && (
                            <span className="ml-1 text-[10px] font-bold text-cordel-wood opacity-90 italic">
                              « {member.surnom} »
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-medium text-cordel-master-dark/75 flex items-center gap-1.5 flex-wrap">
                          <span>🥁 {mainInstrument}</span>
                          {member.statutActuel && (
                            <span className="text-[8.5px] uppercase font-bold px-1.5 py-0.2 rounded bg-cordel-master-dark/10 border border-cordel-master-dark/20">
                              {member.statutActuel}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveTag(member)}
                      disabled={isRemoving}
                      className="p-1.5 px-2.5 border border-encre-noire bg-cordel-wood text-cordel-bg-light hover:brightness-110 active:scale-95 rounded shadow-[1px_1px_0px_0px_#181716] cursor-pointer disabled:opacity-50 transition-all shrink-0 flex items-center gap-1 text-[10px] font-black"
                      title={t('tagManagerUi.auditRemoveTooltip', { name: fullName })}
                    >
                      {isRemoving ? (
                        <span>⏳ {t('tagManagerUi.removing')}</span>
                      ) : (
                        <>
                          <span className="text-xs">✕</span>
                          <span className="hidden sm:inline">{t('tagManagerUi.removeBtn')}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pied de la modale */}
        <div className="p-3 sm:p-4 border-t-2 border-encre-noire/20 bg-[var(--theme-bg)] flex justify-between items-center shrink-0 pb-[max(env(safe-area-inset-bottom),1rem)]">
          <span className="text-[10px] text-cordel-master-dark/60 font-medium italic">
            {t('tagManagerUi.auditFooterHint')}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 border border-encre-noire bg-cordel-bg hover:bg-white text-encre-noire rounded font-extrabold text-xs shadow-[1px_1px_0px_0px_#181716] cursor-pointer transition-transform active:scale-95 shrink-0"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
