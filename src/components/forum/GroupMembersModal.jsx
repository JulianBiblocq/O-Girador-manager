import React, { useState, useMemo } from 'react';
import XiloAvatar from '../XiloAvatar';
import CordelButton from '../CordelButton';
import { useTerminologie } from '../../hooks/useTerminologie';
import useConfirm from '../../hooks/useConfirm';
import { useTranslation } from '../LanguageContext';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import AgendaToastBanner from '../agenda/AgendaToastBanner';

/**
 * Modale de gestion des membres et informations d'un groupe privé.
 * Permet de visualiser les participants, d'en ajouter, d'en retirer,
 * de renommer le groupe et de quitter la boucle de discussion.
 */
export default function GroupMembersModal({
  isOpen,
  onClose,
  conversation,
  currentUserId,
  isSystemAdmin = false,
  allMembers = [],
  onAddParticipants,
  onRemoveParticipant,
  onRenameGroup,
  onLeaveGroup,
  onNotify = null
}) {
  const { t, locale } = useTranslation();
  const { tRole } = useTerminologie();
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();

  const [isAdding, setIsAdding] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedToAdd, setSelectedToAdd] = useState([]);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [newTitle, setNewTitle] = useState(conversation?.name || '');
  const [submitting, setSubmitting] = useState(false);
  const isGeneralGroup = Boolean(
    conversation?.isGeneralGroup || String(conversation?.id || '').startsWith('general_')
  );

  const notify = (msg, tone = 'error') => {
    if (typeof onNotify === 'function') onNotify(msg, tone);
    else showToast(msg, tone);
  };

  // Vérifier si l'utilisateur courant est administrateur du groupe ou de l'association
  const isGroupAdmin = useMemo(() => {
    if (!conversation) return false;
    return Boolean(
      isSystemAdmin ||
      conversation.createdBy === currentUserId ||
      (Array.isArray(conversation.adminIds) && conversation.adminIds.includes(currentUserId))
    );
  }, [conversation, currentUserId, isSystemAdmin]);

  // Carte des membres par identifiant
  const membersMap = useMemo(() => {
    const map = {};
    allMembers.forEach((m) => { if (m?.id) map[m.id] = m; });
    return map;
  }, [allMembers]);

  // Liste des participants actuels
  const currentParticipants = useMemo(() => {
    if (!conversation?.participantIds) return [];
    const fallback = t('commsUi.roleMember');
    return conversation.participantIds.map((id) => membersMap[id] || { id, prenom: fallback, nom: '' });
  }, [conversation?.participantIds, membersMap, t]);

  // Membres éligibles pour être ajoutés au groupe (actifs et pas encore dans le groupe)
  const eligibleMembers = useMemo(() => {
    if (!conversation?.participantIds) return [];
    const currentSet = new Set(conversation.participantIds);
    const term = searchTerm.toLowerCase().trim();
    const sortLocale = locale === 'pt' ? 'pt-BR' : 'fr-FR';

    return allMembers
      .filter((m) => {
        if (!m || currentSet.has(m.id)) return false;
        if (m.statutActuel === 'inactive' || m.statutActuel === 'archived') return false;
        if (!term) return true;
        const fullName = `${m.prenom || ''} ${m.nom || ''}`.toLowerCase();
        return fullName.includes(term) || (m.surnom || '').toLowerCase().includes(term);
      })
      .sort((a, b) => {
        const nameA = `${a.prenom || ''} ${a.nom || ''}`.trim().toLowerCase();
        const nameB = `${b.prenom || ''} ${b.nom || ''}`.trim().toLowerCase();
        return nameA.localeCompare(nameB, sortLocale);
      });
  }, [allMembers, conversation?.participantIds, searchTerm, locale]);

  // Renommage du groupe
  const handleSaveTitle = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || submitting) return;

    setSubmitting(true);
    try {
      await onRenameGroup(conversation.id, newTitle.trim());
      setIsEditingTitle(false);
    } catch (err) {
      console.error('Erreur renommage groupe :', err);
      notify(t('commsUi.errRenameGroup'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Ajout des participants sélectionnés
  const handleAddSubmit = async () => {
    if (selectedToAdd.length === 0 || submitting) return;

    setSubmitting(true);
    try {
      await onAddParticipants(conversation.id, selectedToAdd);
      setSelectedToAdd([]);
      setIsAdding(false);
      setSearchTerm('');
    } catch (err) {
      console.error('Erreur ajout participants :', err);
      notify(t('commsUi.errAddParticipants'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Retrait d'un participant
  const handleRemoveMember = async (member) => {
    const ok = await confirm({
      title: t('commsUi.removeMemberTitle'),
      message: t('commsUi.removeMemberConfirm', { name: member.prenom || t('commsUi.thisMemberFallback') }),
      confirmText: t('commsUi.removeMemberBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await onRemoveParticipant(conversation.id, member.id);
    } catch (err) {
      console.error('Erreur retrait participant :', err);
      notify(t('commsUi.errRemoveMember'), 'error');
    }
  };

  // Quitter le groupe
  const handleLeaveGroup = async () => {
    const ok = await confirm({
      title: t('commsUi.leaveGroupTitle'),
      message: t('commsUi.leaveGroupConfirm', { name: conversation.name }),
      confirmText: t('commsUi.leaveGroupConfirmBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await onLeaveGroup(conversation.id);
      onClose();
    } catch (err) {
      console.error('Erreur sortie du groupe :', err);
      notify(t('commsUi.errLeaveGroup'), 'error');
    }
  };

  if (!isOpen || !conversation) return null;

  const participantCountLabel = currentParticipants.length > 1
    ? t('commsUi.participantsPlural', { count: currentParticipants.length })
    : t('commsUi.participantsSingular', { count: currentParticipants.length });

  return (
    <div
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-encre-noire/70 backdrop-blur-sm animate-fade-in select-none outline-none"
    >
      <div className="relative w-full max-w-md max-h-[85vh] flex flex-col rounded-[8px_6px_10px_7px] bg-cordel-bg border-2 border-encre-noire shadow-[3px_3px_0px_0px_#181716] overflow-hidden text-left">
        {/* 1. En-tête avec nom du groupe */}
        <div className="p-4 border-b-2 border-dashed border-cordel-master-dark/25 bg-cordel-bg-light flex-shrink-0">
          <div className="flex justify-between items-start">
            <span className="text-[9px] font-black uppercase text-cordel-wood tracking-widest block">
              {isGeneralGroup ? t('commsUi.generalChannelBadge') : t('commsUi.privateGroupBadge')} • {participantCountLabel}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="text-lg font-extrabold text-cordel-wood hover:text-red-700 cursor-pointer p-1"
              title={t('common.close')}
            >
              ✕
            </button>
          </div>

          {isEditingTitle ? (
            <form onSubmit={handleSaveTitle} className="mt-2 flex items-center gap-2">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="flex-1 px-2 py-1 text-sm font-bold bg-white border-2 border-encre-noire rounded"
                autoFocus
              />
              <CordelButton type="submit" variant="vert" className="px-3 py-1 text-xs">✓</CordelButton>
              <CordelButton type="button" variant="default" onClick={() => setIsEditingTitle(false)} className="px-2.5 py-1 text-xs">✕</CordelButton>
            </form>
          ) : (
            <div className="flex items-center justify-between mt-1">
              <h3 className="font-heading font-black text-base text-encre-noire tracking-wider uppercase truncate">
                {conversation.name}
              </h3>
              {isGroupAdmin && !isGeneralGroup && (
                <button
                  type="button"
                  onClick={() => {
                    setNewTitle(conversation.name);
                    setIsEditingTitle(true);
                  }}
                  className="text-xs text-cordel-wood hover:underline font-bold ml-2 shrink-0"
                  title={t('commsUi.renameGroupTooltip')}
                >
                  ✏️ {t('common.edit')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* 2. Liste des participants ou formulaire d'ajout */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
          <AgendaToastBanner toast={toast} onClose={clearToast} />

          {/* Bouton pour basculer vers l'ajout de membres */}
          {isGroupAdmin && !isAdding && (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="w-full py-2 px-3 bg-white/70 hover:bg-amber-50 border border-dashed border-cordel-wood text-cordel-wood font-black text-xs uppercase tracking-wider rounded flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
            >
              <span>➕</span>
              <span>{t('commsUi.addParticipantsBtn')}</span>
            </button>
          )}

          {/* Formulaire d'ajout de membres */}
          {isAdding && (
            <div className="p-3 bg-white/80 border-2 border-encre-noire rounded-[6px_8px_5px_7px] space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black uppercase text-encre-noire">
                  {t('commsUi.inviteMembersHeader')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsAdding(false);
                    setSelectedToAdd([]);
                  }}
                  className="text-xs font-bold text-cordel-wood hover:underline"
                >
                  {t('common.cancel')}
                </button>
              </div>

              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('commsUi.searchNamePlaceholder')}
                className="w-full px-2.5 py-1.5 text-xs font-semibold bg-cordel-bg border border-cordel-master-dark/30 rounded focus:outline-none"
                autoFocus
              />

              <div className="max-h-40 overflow-y-auto space-y-1 scrollbar-thin">
                {eligibleMembers.length === 0 ? (
                  <p className="text-[10px] text-cordel-master-dark/70 py-2 text-center">
                    {t('commsUi.noEligibleMembers')}
                  </p>
                ) : (
                  eligibleMembers.map((member) => {
                    const fullName = `${member.prenom || ''} ${member.nom || ''}`.trim() || t('commsUi.roleMember');
                    const isSelected = selectedToAdd.includes(member.id);

                    return (
                      <div
                        key={member.id}
                        onClick={() => setSelectedToAdd((prev) => (isSelected ? prev.filter((id) => id !== member.id) : [...prev, member.id]))}
                        className={`p-1.5 rounded flex items-center justify-between text-xs cursor-pointer border ${
                          isSelected
                            ? 'bg-amber-100 border-encre-noire font-bold'
                            : 'bg-white/60 border-transparent hover:bg-amber-50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input type="checkbox" checked={isSelected} onChange={() => {}} className="w-3.5 h-3.5 accent-cordel-wood shrink-0" />
                          <XiloAvatar src={member.photoURL} name={fullName} size={24} />
                          <span className="truncate">{fullName}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-2 border-t border-dashed border-cordel-master-dark/20 flex justify-end">
                <CordelButton
                  type="button"
                  variant="vert"
                  disabled={selectedToAdd.length === 0 || submitting}
                  onClick={handleAddSubmit}
                  className="px-3 py-1 text-xs font-black uppercase tracking-wider"
                >
                  {t('commsUi.addSelectedCount', { count: selectedToAdd.length })}
                </CordelButton>
              </div>
            </div>
          )}

          {/* Liste des participants réguliers */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-cordel-master-dark/70 block">
              {t('commsUi.groupMembersHeader', { count: currentParticipants.length })}
            </span>
            {currentParticipants.map((member) => {
              const fullName = `${member.prenom || ''} ${member.nom || ''}`.trim() || member.email || t('commsUi.roleMember');
              const isAdmin = conversation.createdBy === member.id || (conversation.adminIds && conversation.adminIds.includes(member.id));
              const isMe = member.id === currentUserId;

              return (
                <div
                  key={member.id}
                  className="p-2 bg-white/70 border border-cordel-master-dark/20 rounded flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <XiloAvatar src={member.photoURL} name={fullName} size={30} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-extrabold text-xs text-encre-noire truncate">
                          {fullName} {isMe ? t('commsUi.youTag') : ''}
                        </span>
                        {isAdmin && (
                          <span className="text-[8px] font-black uppercase tracking-wider bg-cordel-wood text-white px-1.5 py-0.2 rounded-full">
                            {t('commsUi.roleAdmin')}
                          </span>
                        )}
                      </div>
                      <span className="text-[9px] text-cordel-master-dark/60 block">
                        {tRole(member.role || 'membre', member.genre)}
                      </span>
                    </div>
                  </div>

                  {isGroupAdmin && !isMe && !isGeneralGroup && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(member)}
                      className="text-[10px] text-cordel-wood hover:text-red-700 font-bold p-1 cursor-pointer"
                      title={t('commsUi.removeMemberTitle')}
                    >
                      ✕
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Pied de page avec bouton Quitter le groupe (masqué pour la discussion générale) */}
        <div className="p-3 border-t-2 border-dashed border-cordel-master-dark/20 bg-cordel-bg-light flex items-center justify-between">
          {!isGeneralGroup ? (
            <CordelButton
              type="button"
              variant="rouge"
              onClick={handleLeaveGroup}
              className="px-3 py-1.5 text-xs font-black uppercase tracking-wider flex items-center gap-1 text-white"
            >
              <span>🚪</span>
              <span>{t('commsUi.leaveGroupTitle')}</span>
            </CordelButton>
          ) : (
            <span className="text-[10px] font-black uppercase tracking-wider text-[var(--color-cordel-vert,#2d6a4f)]">
              {t('commsUi.generalGroupAllBanner')}
            </span>
          )}

          <CordelButton
            type="button"
            variant="default"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-bold"
          >
            {t('common.close')}
          </CordelButton>
        </div>
      </div>
    </div>
  );
}
