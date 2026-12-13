import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { updateAgendaEvent } from '../../services/agendaEventService';
import CordelCard from '../CordelCard';
import { isMemberCaOrBureau } from '../../utils/memberUtils';
import {
  resolveReunionPrivacyConfig,
  isUserInReunionTargetGroup,
  getTargetGroupDisplayName
} from '../../utils/reunionPrivacyUtils';
import EventEmargementFooter from './EventEmargementFooter';
import EventEmargementToolbar from './EventEmargementToolbar';
import { isConcreteRsvpChoice, resolveDefaultRsvpInstrument } from '../../utils/memberArtisticProfileUtils';
import { useTranslation } from '../LanguageContext';

/**
 * Sous-composant dédié à l'émargement manuel des participants lors des réunions.
 * Permet d'initialiser ou de corriger la liste des membres présents en un clic,
 * et de renseigner le décompte des participants externes / public non-adhérent.
 */
export default function EventEmargementSection({
  event,
  groupId,
  isAdmin = false,
  onInscriptionsChanged
}) {
  const { t } = useTranslation();
  const privacyCfg = useMemo(() => resolveReunionPrivacyConfig(event), [event]);
  const isRestrictedTarget = privacyCfg.targetGroup !== 'all' && privacyCfg.reunionPrivacyMode !== 'public';
  const targetGroupLabel = getTargetGroupDisplayName(privacyCfg.targetGroup, [], false);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [caOnlyFilter, setCaOnlyFilter] = useState(isRestrictedTarget || event?.audience === 'ca');
  const [members, setMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [invitesCount, setInvitesCount] = useState(event?.invitesOuPublicCount || 0);
  const [optimisticInscriptions, setOptimisticInscriptions] = useState(null);

  // Synchronisation du décompte d'invités et des inscriptions avec l'événement
  useEffect(() => {
    setInvitesCount(event?.invitesOuPublicCount || 0);
  }, [event?.invitesOuPublicCount]);

  useEffect(() => {
    setOptimisticInscriptions(null);
  }, [event?.inscriptions]);

  // Si la réunion cible un groupe spécifique (CA, Bureau, badge), activer le filtre correspondant par défaut
  useEffect(() => {
    if (isRestrictedTarget || event?.audience === 'ca') {
      setCaOnlyFilter(true);
    }
  }, [isRestrictedTarget, event?.audience]);

  // Récupération de la liste des membres de l'association
  useEffect(() => {
    const targetGroupId = event?.groupId || groupId;
    if (!targetGroupId || (!auth?.currentUser?.uid && !isDemoMode())) return;

    let isMounted = true;
    setLoadingMembers(true);

    const usersRef = collection(db, 'users');
    const q = query(usersRef, where('groupId', '==', targetGroupId));

    getDocs(q)
      .then((snapshot) => {
        if (!isMounted) return;
        const fetched = [];
        snapshot.forEach((docSnap) => {
          fetched.push({ id: docSnap.id, uid: docSnap.id, ...docSnap.data() });
        });

        // Trier par nom de famille puis prénom
        fetched.sort((a, b) => {
          const nomA = `${a.nom || ''} ${a.prenom || ''}`.trim().toLowerCase();
          const nomB = `${b.nom || ''} ${b.prenom || ''}`.trim().toLowerCase();
          return nomA.localeCompare(nomB);
        });

        setMembers(fetched);
        setLoadingMembers(false);
      })
      .catch((err) => {
        console.error("EventEmargementSection - Erreur chargement membres :", err);
        if (isMounted) setLoadingMembers(false);
      });

    return () => {
      isMounted = false;
    };
  }, [event?.groupId, groupId]);

  // Liste des inscriptions actuelles et membres marqués présents
  const currentInscriptions = useMemo(() => {
    if (Array.isArray(optimisticInscriptions)) return optimisticInscriptions;
    return Array.isArray(event?.inscriptions) ? event.inscriptions : [];
  }, [optimisticInscriptions, event?.inscriptions]);

  const presentUserIds = useMemo(() => {
    const set = new Set();
    currentInscriptions.forEach((ins) => {
      if (ins.status === 'present') {
        set.add(ins.userId);
      }
    });
    return set;
  }, [currentInscriptions]);

  const presentsCount = presentUserIds.size;
  const totalParticipants = presentsCount + (invitesCount || 0);

  // Filtrage des membres selon recherche textuelle et restriction de groupe convoqué
  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      if (caOnlyFilter) {
        if (privacyCfg.targetGroup !== 'all') {
          if (!isUserInReunionTargetGroup(privacyCfg, m)) return false;
        } else if (!isMemberCaOrBureau(m)) {
          return false;
        }
      }

      if (searchQuery.trim()) {
        const queryClean = searchQuery.toLowerCase().trim();
        const fullName = `${m.prenom || ''} ${m.nom || ''}`.toLowerCase();
        const nickname = (m.surnom || m.apelido || '').toLowerCase();
        const inst = (m.instrument || m.instrumentPrincipal || resolveDefaultRsvpInstrument(m) || '').toLowerCase();
        return fullName.includes(queryClean) || nickname.includes(queryClean) || inst.includes(queryClean);
      }

      return true;
    });
  }, [members, caOnlyFilter, privacyCfg, searchQuery]);

  // Bascule du statut d'émargement d'un membre (présent <-> absent)
  const handleToggleMember = async (member) => {
    if (!isAdmin || !event?.id) return;

    const memberId = member.id || member.uid;
    const memberName = `${member.prenom || ''} ${member.nom || ''}`.trim() || member.displayName || t('eventEmargementUi.memberFallback');
    const isCurrentlyPresent = presentUserIds.has(memberId);

    let updatedInscriptions;
    const existingIndex = currentInscriptions.findIndex((ins) => ins.userId === memberId);

    const resolvedInst = isConcreteRsvpChoice(currentInscriptions[existingIndex]?.instrumentChoisi)
      ? currentInscriptions[existingIndex].instrumentChoisi
      : resolveDefaultRsvpInstrument(member);

    if (existingIndex >= 0) {
      updatedInscriptions = currentInscriptions.map((ins, idx) =>
        idx === existingIndex
          ? (isCurrentlyPresent ? { ...ins, status: 'absent' } : { ...ins, status: 'present', userName: memberName, instrumentChoisi: resolvedInst })
          : ins
      );
    } else {
      updatedInscriptions = [
        ...currentInscriptions,
        { userId: memberId, userName: memberName, status: 'present', instrumentChoisi: resolvedInst, date: new Date().toISOString() }
      ];
    }

    setOptimisticInscriptions(updatedInscriptions);
    if (onInscriptionsChanged) {
      onInscriptionsChanged(updatedInscriptions);
    }

    try {
      await updateAgendaEvent({ eventId: event.id, groupId: event.groupId || groupId || '', updates: { inscriptions: updatedInscriptions } });
    } catch (err) {
      console.error("EventEmargementSection - Erreur mise à jour présence :", err);
    }
  };

  // Cocher tous les membres affichés par le filtre courant
  const handleCheckAllVisible = async () => {
    if (!isAdmin || !event?.id || filteredMembers.length === 0) return;

    const updatedInscriptions = [...currentInscriptions];
    filteredMembers.forEach((m) => {
      const memberId = m.id || m.uid;
      const memberName = `${m.prenom || ''} ${m.nom || ''}`.trim() || m.displayName || t('eventEmargementUi.memberFallback');
      const idx = updatedInscriptions.findIndex((ins) => ins.userId === memberId);
      const resolvedInst = isConcreteRsvpChoice(updatedInscriptions[idx]?.instrumentChoisi)
        ? updatedInscriptions[idx].instrumentChoisi
        : resolveDefaultRsvpInstrument(m);
      if (idx >= 0) {
        updatedInscriptions[idx] = { ...updatedInscriptions[idx], status: 'present', userName: memberName, instrumentChoisi: resolvedInst };
      } else {
        updatedInscriptions.push({ userId: memberId, userName: memberName, status: 'present', instrumentChoisi: resolvedInst, date: new Date().toISOString() });
      }
    });

    setOptimisticInscriptions(updatedInscriptions);
    if (onInscriptionsChanged) onInscriptionsChanged(updatedInscriptions);

    try {
      await updateAgendaEvent({ eventId: event.id, groupId: event.groupId || groupId || '', updates: { inscriptions: updatedInscriptions } });
    } catch (err) {
      console.error("EventEmargementSection - Erreur émargement collectif :", err);
    }
  };

  // Réinitialiser / Décocher les présences des membres affichés
  const handleUncheckAllVisible = async () => {
    if (!isAdmin || !event?.id) return;

    const visibleIds = new Set(filteredMembers.map((m) => m.id || m.uid));
    const updatedInscriptions = currentInscriptions.map((ins) => {
      if (visibleIds.has(ins.userId)) {
        return { ...ins, status: 'absent' };
      }
      return ins;
    });

    setOptimisticInscriptions(updatedInscriptions);
    if (onInscriptionsChanged) onInscriptionsChanged(updatedInscriptions);

    try {
      await updateAgendaEvent({ eventId: event.id, groupId: event.groupId || groupId || '', updates: { inscriptions: updatedInscriptions } });
    } catch (err) {
      console.error("EventEmargementSection - Erreur réinitialisation émargement :", err);
    }
  };

  // Modification du nombre d'invités / public non-adhérent
  const handleInvitesChange = async (newVal) => {
    const count = Math.max(0, parseInt(newVal, 10) || 0);
    setInvitesCount(count);

    if (!isAdmin || !event?.id || (!auth?.currentUser?.uid && !isDemoMode())) return;
    try {
      await updateAgendaEvent({ eventId: event.id, groupId: event.groupId || groupId || '', updates: { invitesOuPublicCount: count } });
    } catch (err) {
      console.error("EventEmargementSection - Erreur sauvegarde invités :", err);
    }
  };

  return (
    <CordelCard variant="default" useExtremeBorder={false} className="p-3 bg-cordel-bg-light/50 border-dashed">
      {/* En-tête pliable */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between cursor-pointer select-none gap-2 flex-wrap"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm">{isOpen ? '▼' : '▶'}</span>
          <span className="text-xs font-black uppercase tracking-wider text-cordel-wood flex items-center gap-1.5">
            <span>👥</span>
            <span>{t('eventEmargementUi.sectionTitle')}</span>
          </span>
          <span className="theme-stamp-badge text-[8.5px] font-black tracking-wider bg-[var(--color-cordel-vert)]/15 text-[var(--color-cordel-vert)] border border-[var(--color-cordel-vert)]/40 rounded px-1.5 py-0.5">
            {t('eventEmargementUi.membersCountBadge', { count: presentsCount })}
            {invitesCount > 0 && ` ${t('eventEmargementUi.guestsCountBadge', { count: invitesCount })}`}
          </span>
        </div>

        <div className="text-[10px] text-stone-600 font-bold">
          {t('eventEmargementUi.totalParticipantsPrefix')} <strong className="text-encre-noire">{totalParticipants}</strong> {t('eventEmargementUi.participantsUnit')}
          <span className="ml-1 text-[9px] text-[var(--color-cordel-ocre)] hover:underline">
            {isOpen ? t('eventEmargementUi.collapseHint') : t('eventEmargementUi.checkPresentsHint')}
          </span>
        </div>
      </div>

      {/* Corps dépliable */}
      {isOpen && (
        <div className="mt-3 pt-3 border-t border-dashed border-cordel-master-dark/20 flex flex-col gap-3.5">
          <EventEmargementToolbar
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            caOnlyFilter={caOnlyFilter}
            setCaOnlyFilter={setCaOnlyFilter}
            isTargetGroupSpecific={privacyCfg.targetGroup !== 'all'}
            targetGroupLabel={targetGroupLabel}
            isAdmin={isAdmin}
            onCheckAllVisible={handleCheckAllVisible}
            onUncheckAllVisible={handleUncheckAllVisible}
            t={t}
          />

          {/* Grille des membres éligibles */}
          {loadingMembers ? (
            <div className="text-center py-4 text-xs italic text-stone-500">
              {t('eventEmargementUi.loadingMembers')}
            </div>
          ) : filteredMembers.length === 0 ? (
            <div className="text-center py-4 text-xs italic text-stone-500 bg-white/40 rounded border border-dashed border-neutral-300">
              {searchQuery
                ? t('eventEmargementUi.noSearchMatch')
                : caOnlyFilter
                  ? t('eventEmargementUi.noCaBureauFound')
                  : t('eventEmargementUi.noMembersFound')}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 max-h-60 overflow-y-auto pr-1 p-1 bg-white/40 rounded border border-cordel-master-dark/15 varal-scrollbar">
              {filteredMembers.map((member) => {
                const memberId = member.id || member.uid;
                const isChecked = presentUserIds.has(memberId);
                const isCaMember = isMemberCaOrBureau(member);

                return (
                  <label
                    key={memberId}
                    className={`flex items-center gap-2 p-1.5 rounded border transition-all cursor-pointer select-none text-xs ${
                      isChecked
                        ? 'bg-[var(--color-cordel-vert)]/10 border-[var(--color-cordel-vert)]/50 text-green-950 font-bold'
                        : 'bg-white/80 hover:bg-white border-neutral-200 text-stone-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={!isAdmin}
                      onChange={() => handleToggleMember(member)}
                      className="rounded border-neutral-400 text-[var(--color-cordel-vert)] focus:ring-[var(--color-cordel-vert)] cursor-pointer"
                    />
                    <div className="flex-1 min-w-0 flex items-center justify-between gap-1">
                      <span className="truncate">
                        {member.prenom || ''} {member.nom || ''}
                      </span>
                      {isCaMember && (
                        <span className="text-[7.5px] uppercase font-black px-1 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                          CA
                        </span>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          <EventEmargementFooter
            isAdmin={isAdmin}
            invitesCount={invitesCount}
            presentsCount={presentsCount}
            totalParticipants={totalParticipants}
            handleInvitesChange={handleInvitesChange}
          />
        </div>
      )}
    </CordelCard>
  );
}
