import React, { useState, useEffect } from 'react';
import { onSnapshot, doc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import { canManageMembersOrTags, canAccessSystemMaintenance } from '../utils/memberLifecycleAccessUtils';
import { approvePendingMember, updateMemberAdmin, setMemberStatus } from '../services/memberLifecycleService';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { useTranslation } from './LanguageContext';
import { useAssociationMembers } from '../hooks/useAssociationMembers';
import { forceUpdateAndClearCache } from '../utils/pwaUtils';
import { XiloSettings, XiloPeople } from './XiloIcons';
import SystemUserList from './admin/SystemUserList';
import SystemMaintenanceCards from './admin/SystemMaintenanceCards';
import useConfirm from '../hooks/useConfirm';
import { useAgendaToast } from '../hooks/useAgendaToast';
import AgendaToastBanner from './agenda/AgendaToastBanner';
import { clearUserDraftMaps } from '../utils/adminMembersHelpers';
import { getMigratedRoleAndTags, VALID_SYSTEM_ROLES } from '../utils/roleMigration';
import { telemetryService } from '../services/telemetryService';
// findDuplicateHelloAssoTransactions géré côté TreasuryOperations
import { purgeAndRebuildHelloAssoTransactions } from '../services/helloAssoService';
import { isMemberArchived } from '../utils/memberUtils';
import { archiveMember, unarchiveMember } from '../services/memberArchiveService';
import { DEFAULT_FIELDS_CONFIG } from '../hooks/useAssociationSettings';
import { resolveEffectiveUserTags } from '../utils/tagUtils';
import { resolvePupitreSpecialtiesMap } from '../utils/pupitreSpecialtiesUtils';
import { buildMemberInstrumentValidationPatch } from '../utils/memberInstrumentAssignmentUtils';

export default function SystemAdminPanel({ user, profileData, groupId: propGroupId, associationName: propAssociationName, permissionsMatrice: propPermissionsMatrice = null, effectiveCallerTags: propEffectiveCallerTags = null, breakGlassActive = false, onBack, onNavigateToView }) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const [availableTags, setAvailableTags] = useState([]);
  const [permissionsMatrice, setPermissionsMatrice] = useState(propPermissionsMatrice);

  const isAuthorized = Boolean(profileData?.canViewAll === true || canManageMembersOrTags({
    profileData, permissionsMatrice: permissionsMatrice || propPermissionsMatrice, tagsDisponibles: availableTags,
    effectiveUserTags: propEffectiveCallerTags, targetGroupId: propGroupId || profileData?.groupId,
    breakGlassActive: Boolean(breakGlassActive || profileData?.isSystemAdmin === true)
  }));
  const canViewMaintenance = canAccessSystemMaintenance(profileData, breakGlassActive);

  // Synchronisation unifiée et multi-tenant des profils membres de l'association active
  const { currentGroupId, members: usersList, loading } = useAssociationMembers({
    groupId: propGroupId,
    profileData,
    enabled: isAuthorized,
    transformMember: (docId, uData) => {
      if (isMemberArchived(uData)) {
        return { id: docId, ...uData, role: 'inactif', tags: [], isArchived: true };
      }
      const migration = getMigratedRoleAndTags(uData);
      if (migration.needsMigration && canViewMaintenance) {
        updateMemberAdmin({ groupId: propGroupId || profileData?.groupId, targetUserId: docId, updates: { role: migration.newRole, tags: migration.newTags } }).catch(() => {});
        return { id: docId, ...uData, role: migration.newRole, tags: migration.newTags };
      }
      return { id: docId, ...uData };
    }
  });

  const [draftRoles, setDraftRoles] = useState({}); // { [userId]: newRole }
  const [draftTags, setDraftTags] = useState({}); // { [userId]: [tag1, tag2, ...] }
  const [draftFields, setDraftFields] = useState({}); // { [userId]: { telephone, tshirt, ... } }
  const [draftLevels, setDraftLevels] = useState({}); // { [userId]: 'debutant' | 'confirme' }
  const [draftDanceLevels, setDraftDanceLevels] = useState({}); // { [userId]: 'aucun' | 'debutant' | 'confirme' }
  const [draftAppRights, setDraftAppRights] = useState({}); // { [userId]: { sequenciador: boolean, dansador: boolean, orchestrador: boolean } }
  const [quotas, setQuotas] = useState({}); // { sequenciador: number, dansador: number, orchestrador: number }
  const [fieldsConfig, setFieldsConfig] = useState(null);
  const [instrumentsDisponibles, setInstrumentsDisponibles] = useState([]);
  const [linkedInstruments, setLinkedInstruments] = useState([]);
  const [associationSettings, setAssociationSettings] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [associationName, setAssociationName] = useState(propAssociationName || '');
  const [cleaningDuplicates, setCleaningDuplicates] = useState(false);

  useEffect(() => {
    if (propAssociationName) {
      setAssociationName(propAssociationName);
    }
  }, [propAssociationName]);

  // Synchronisation temps réel de la liste des étiquettes et des paramètres depuis la collection associations
  useEffect(() => {
    const hasAuthUid = Boolean(user?.uid || profileData?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!currentGroupId || !isAuthorized || !hasAuthUid) return;

    const assocRef = doc(db, 'associations', currentGroupId);
    const unsubscribe = onSnapshot(assocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setAssociationSettings(data);
        if (data.nom) {
          setAssociationName(data.nom);
        }
        if (Array.isArray(data.tagsDisponibles)) {
          setAvailableTags(data.tagsDisponibles);
        }
        if (data.permissionsMatrice && typeof data.permissionsMatrice === 'object') {
          setPermissionsMatrice(data.permissionsMatrice);
        }
        if (Array.isArray(data.instrumentsDisponibles)) {
          setInstrumentsDisponibles(data.instrumentsDisponibles);
        }
        if (Array.isArray(data.linkedInstruments)) {
          setLinkedInstruments(data.linkedInstruments);
        }
        if (data.fieldsConfig) {
          setFieldsConfig({ ...DEFAULT_FIELDS_CONFIG, ...data.fieldsConfig });
        } else {
          setFieldsConfig(DEFAULT_FIELDS_CONFIG);
        }
        const rawQuotas = data.quotas || {};
        const effectiveQuotas = {
          sequenciador: (data.appAccess?.sequenciador === false || data.appAccess?.sequenceur === false || data.mestreSequenciadorQuota === 0 || rawQuotas.sequenciador === 0) 
            ? 0 
            : (rawQuotas.sequenciador ?? 20),
          dansador: (data.appAccess?.dancador === false || data.appAccess?.dansador === false || data.mestreDansadorQuota === 0 || rawQuotas.dansador === 0) 
            ? 0 
            : (rawQuotas.dansador ?? 10),
          orchestrador: (data.appAccess?.orchestrador === false || data.mestreOrchestradorQuota === 0 || rawQuotas.orchestrador === 0) 
            ? 0 
            : (rawQuotas.orchestrador ?? 10)
        };
        setQuotas(effectiveQuotas);
      }
    }, (error) => {
      console.error("SystemAdminPanel - Erreur onSnapshot associations :", error);
    });

    return () => unsubscribe();
  }, [user?.uid, profileData?.uid, currentGroupId, isAuthorized]);

  // Contrôle de sécurité ultime
  if (!profileData || !isAuthorized) {
    return (
      <div className="text-center py-12">
        <div className="w-16 h-16 bg-cordel-wood text-cordel-bg-light rounded-full flex items-center justify-center text-3xl font-black mx-auto mb-4 border-2 border-encre-noire shadow-[3px_3px_0px_0px_#181716] select-none">
          🚨
        </div>
        <h2 className="text-xl font-bold text-cordel-wood uppercase tracking-wider">{t('systemAdmin.accessDenied')}</h2>
        <p className="text-xs opacity-75 mt-2 font-semibold">
          {t('systemAdmin.accessDeniedDesc')}
        </p>
        <CordelButton variant="default" onClick={onBack} className="mt-6 px-5 py-2 text-xs">
          {t('common.back')}
        </CordelButton>
      </div>
    );
  }

  const handleRoleChange = (userId, value) => {
    setDraftRoles((prev) => ({ ...prev, [userId]: value }));
  };

  const handleLevelChange = (userId, value) => {
    setDraftLevels((prev) => ({ ...prev, [userId]: value }));
  };

  const handleDanceLevelChange = (userId, value) => {
    setDraftDanceLevels((prev) => ({ ...prev, [userId]: value }));
  };

  const handleAppRightToggle = (userId, appName, value) => {
    setDraftAppRights((prev) => ({
      ...prev,
      [userId]: {
        ...(prev[userId] || {}),
        [appName]: value
      }
    }));
  };

  const handleFieldChange = (userId, fieldKey, value) => {
    setDraftFields((prev) => ({
      ...prev,
      [userId]: {
        ...(prev[userId] || {}),
        [fieldKey]: value
      }
    }));
  };

  const handleTagToggle = (userId, tag, isChecked, currentTags = []) => {
    setDraftTags((prev) => {
      const userTags = prev[userId] !== undefined ? prev[userId] : (currentTags || []);
      let updatedTags;
      if (isChecked) {
        updatedTags = [...userTags, tag];
      } else {
        updatedTags = userTags.filter(t => t !== tag);
      }
      return { ...prev, [userId]: updatedTags };
    });
  };

  const handleSavePermissions = async (targetUserId, currentUserItem) => {
    const currentRole = currentUserItem.role || 'membre';
    const currentTags = currentUserItem.tags || [];
    const currentLevel = currentUserItem.niveau || 'aucun';
    const currentDanceLevel = currentUserItem.niveauDanse || 'aucun';

    const rawRole = draftRoles[targetUserId] !== undefined ? draftRoles[targetUserId] : currentRole;
    const migration = getMigratedRoleAndTags({ role: rawRole, tags: currentTags });
    const finalRole = VALID_SYSTEM_ROLES.includes(rawRole) ? rawRole : migration.newRole;
    const newTags = draftTags[targetUserId] !== undefined ? draftTags[targetUserId] : (migration.needsMigration ? migration.newTags : currentTags);
    const newLevel = draftLevels[targetUserId] !== undefined ? draftLevels[targetUserId] : currentLevel;
    const newDanceLevel = draftDanceLevels[targetUserId] !== undefined ? draftDanceLevels[targetUserId] : currentDanceLevel;

    const appRights = draftAppRights[targetUserId] || {};

    const userDraft = draftFields[targetUserId] || {};
    const isEnabled = (key) => fieldsConfig?.[key]?.enabled === true;

    const updatePayload = {
      role: finalRole,
      tags: newTags,
      niveau: newLevel,
      niveauDanse: newDanceLevel
    };

    if (appRights.sequenciador !== undefined) {
      if (appRights.sequenciador && quotas.sequenciador === 0 && !currentUserItem.canWriteSequenciador) {
        // Bloqué : quota à zéro
      } else {
        updatePayload.canWriteSequenciador = appRights.sequenciador;
      }
    }
    if (appRights.dansador !== undefined) {
      if (appRights.dansador && quotas.dansador === 0 && !currentUserItem.canWriteDansador) {
        // Bloqué : quota à zéro
      } else {
        updatePayload.canWriteDansador = appRights.dansador;
      }
    }
    if (appRights.orchestrador !== undefined) {
      if (appRights.orchestrador && quotas.orchestrador === 0 && !currentUserItem.canWriteOrchestrador) {
        // Bloqué : quota à zéro
      } else {
        updatePayload.canWriteOrchestrador = appRights.orchestrador;
      }
    }

    if (userDraft.instrument !== undefined || userDraft.instrumentSecondaire !== undefined) {
      const specialtiesMap = resolvePupitreSpecialtiesMap(associationSettings);
      const nextPrimary = userDraft.instrument !== undefined
        ? userDraft.instrument
        : (currentUserItem.instrumentPrincipal || currentUserItem.instrument || '');
      Object.assign(
        updatePayload,
        buildMemberInstrumentValidationPatch({
          memberDoc: currentUserItem,
          nextPrimary,
          nextSecondary: userDraft.instrumentSecondaire,
          specialtiesMap,
          clearWishes: false
        })
      );
    }

    if (isEnabled('telephone')) {
      updatePayload.telephone = userDraft.telephone !== undefined ? userDraft.telephone : (currentUserItem.telephone || '');
    }
    const deleteFields = [];
    if (isEnabled('adresse')) {
      const defaultRue = currentUserItem.adresseRue || currentUserItem.adresse || '';
      updatePayload.adresseRue = userDraft.adresseRue !== undefined ? userDraft.adresseRue : defaultRue;
      updatePayload.adresseCP = userDraft.adresseCP !== undefined ? userDraft.adresseCP : (currentUserItem.adresseCP || '');
      updatePayload.adresseVille = userDraft.adresseVille !== undefined ? userDraft.adresseVille : (currentUserItem.adresseVille || '');
      deleteFields.push('adresse');
    }
    if (isEnabled('surnom')) {
      updatePayload.surnom = userDraft.surnom !== undefined ? userDraft.surnom : (currentUserItem.surnom || '');
    }
    if (isEnabled('tailleTshirt')) {
      updatePayload.tailleTshirt = userDraft.tailleTshirt !== undefined ? userDraft.tailleTshirt : (currentUserItem.tailleTshirt || 'M');
    }
    if (isEnabled('droitImage')) {
      updatePayload.droitImage = userDraft.droitImage !== undefined ? userDraft.droitImage : (currentUserItem.droitImage !== undefined ? currentUserItem.droitImage : true);
    }
    if (isEnabled('aptitudeMedicale')) {
      updatePayload.aptitudeMedicale = userDraft.aptitudeMedicale !== undefined ? userDraft.aptitudeMedicale : (currentUserItem.aptitudeMedicale !== undefined ? currentUserItem.aptitudeMedicale : false);
    }
    if (isEnabled('lateralite')) {
      updatePayload.lateralite = userDraft.lateralite !== undefined ? userDraft.lateralite : (currentUserItem.lateralite || 'droitier');
    }
    if (isEnabled('dateNaissance')) {
      updatePayload.dateNaissance = userDraft.dateNaissance !== undefined ? userDraft.dateNaissance : (currentUserItem.dateNaissance || '');
    }

    setSavingId(targetUserId);
    try {
      await updateMemberAdmin({ groupId: currentGroupId || profileData?.groupId, targetUserId, updates: updatePayload, deleteFields });
      clearUserDraftMaps(targetUserId, [setDraftRoles, setDraftTags, setDraftLevels, setDraftDanceLevels, setDraftAppRights, setDraftFields]);
      showToast(t('common.saveSuccess'), 'success');
    } catch (error) {
      console.error('SystemAdminPanel - Erreur updateMemberAdmin :', error);
      telemetryService.logError(error, 'SystemAdminPanel_SavePermissions', currentGroupId || profileData?.groupId);
      showToast(error?.message || t('common.saveError'), 'error');
    } finally {
      setSavingId(null);
    }
  };

  // Validation 1 clic d'une nouvelle inscription via la callable manageMemberLifecycle
  const handleValidateNewMember = async (targetUserId, assignedPupitre) => {
    if (!targetUserId) return;
    setSavingId(targetUserId);
    try {
      const res = await approvePendingMember({ groupId: currentGroupId || profileData?.groupId, targetUserId, assignedPupitre });
      const confirmedInst = res?.patch?.instrumentPrincipal;
      const msg = confirmedInst && confirmedInst !== 'En attente'
        ? t('adminMembersUi.validationSuccessWithPupitre', { pupitre: confirmedInst })
        : t('adminMembersUi.validationSuccessActive');
      showToast(msg, 'success');
    } catch (error) {
      console.error('SystemAdminPanel - Erreur lors de la validation du nouveau membre :', error);
      telemetryService.logError(error, 'SystemAdminPanel_ValidateNewMember', currentGroupId || profileData?.groupId);
      showToast(t('adminMembersUi.validationError', { error: error?.message || String(error) }), 'error');
    } finally {
      setSavingId(null);
    }
  };

  // Sauvegarde complète du profil d'un membre depuis la modale d'édition avancée
  const handleSaveFullModalProfile = async (targetUserId, updatedPayload) => {
    if (!targetUserId || !updatedPayload) return;
    setSavingId(targetUserId);
    try {
      await updateMemberAdmin({ groupId: currentGroupId || profileData?.groupId, targetUserId, updates: updatedPayload });
      showToast(t('adminMembersUi.memberUpdatedSuccess'), 'success');
    } catch (error) {
      console.error('SystemAdminPanel - Erreur lors de la mise à jour complète du membre :', error);
      telemetryService.logError(error, 'SystemAdminPanel_SaveFullModalProfile', currentGroupId || profileData?.groupId);
      showToast(t('adminMembersUi.saveErrorWithDetail', { error: error?.message || String(error) }), 'error');
    } finally {
      setSavingId(null);
    }
  };

  // Assainissement immédiat et purge complète des doublons HelloAsso dans le Journal des Opérations
  const handleCleanHelloAssoDuplicates = async () => {
    const activeGroupId = currentGroupId || profileData?.groupId;
    if (!activeGroupId) {
      showToast(t('adminMembersUi.missingGroupIdError'), 'error');
      return;
    }

    const isOk = await confirm({
      title: t('adminMembersUi.cleanHelloAssoConfirmTitle'),
      message: t('adminMembersUi.cleanHelloAssoConfirmMsg'),
      confirmText: t('adminMembersUi.cleanHelloAssoConfirmBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!isOk) return;

    setCleaningDuplicates(true);
    try {
      const res = await purgeAndRebuildHelloAssoTransactions(db, activeGroupId);
      if (res.success) {
        showToast(t('adminMembersUi.cleanHelloAssoSuccess', { deleted: res.deletedCount, rebuilt: res.rebuiltCount }), 'success', 6000);
      } else {
        showToast(t('adminMembersUi.cleanHelloAssoError', { error: res.error || t('adminMembersUi.unknownError') }), 'error');
      }
    } catch (error) {
      console.error("SystemAdminPanel - Erreur lors de l'assainissement HelloAsso :", error);
      showToast(t('adminMembersUi.cleanHelloAssoError', { error: error?.message || String(error) }), 'error');
    } finally {
      setCleaningDuplicates(false);
    }
  };

  const handleToggleArchive = async (targetUserId, shouldReactivate) => {
    const confirmation = await confirm({
      title: shouldReactivate ? t('adminMembersUi.reactivateConfirmTitle') : t('adminMembersUi.archiveConfirmTitle'),
      message: shouldReactivate ? t('adminMembersUi.reactivateConfirmMsg') : t('adminMembersUi.archiveConfirmMsg'),
      confirmText: shouldReactivate ? t('adminMembersUi.reactivateConfirmBtn') : t('adminMembersUi.archiveConfirmBtn'),
      cancelText: t('common.cancel'),
      variant: shouldReactivate ? 'warning' : 'danger'
    });
    if (!confirmation) return;

    setSavingId(targetUserId);
    try {
      if (shouldReactivate) {
        await unarchiveMember(targetUserId);
        showToast(t('adminMembersUi.memberReactivatedToast'), 'success');
      } else {
        const result = await archiveMember(targetUserId, currentGroupId || profileData?.groupId);
        const msg = result.modifiedEventsCount > 0
          ? t('adminMembersUi.memberArchivedEventsToast', { count: result.modifiedEventsCount })
          : t('adminMembersUi.memberArchivedToast');
        showToast(msg, 'success');
      }
    } catch (error) {
      console.error("SystemAdminPanel - Erreur lors de l'archivage/réactivation :", error);
      telemetryService.logError(error, 'SystemAdminPanel_ToggleArchive', currentGroupId || profileData?.groupId);
      showToast(t('adminMembersUi.operationGenericError'), 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteUser = async (targetUserId, userFullName) => {
    if (!targetUserId) return;
    const confirmation = await confirm({
      title: t('adminMembersUi.deleteMemberConfirmTitle'),
      message: t('adminMembersUi.deleteMemberConfirmMsg', { name: userFullName || t('adminMembersUi.thisMemberFallback') }),
      confirmText: t('adminMembersUi.deleteMemberConfirmBtn'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!confirmation) return;

    setSavingId(targetUserId);
    try {
      await setMemberStatus({ groupId: currentGroupId || profileData?.groupId, targetUserId, mode: 'delete' });
      showToast(t('adminMembersUi.memberDeletedToast', { name: userFullName || '' }), 'success');
    } catch (error) {
      console.error('SystemAdminPanel - Erreur lors de la suppression du membre :', error);
      telemetryService.logError(error, 'SystemAdminPanel_DeleteUser', currentGroupId || profileData?.groupId);
      showToast(t('adminMembersUi.deleteErrorWithDetail', { error: error?.message || String(error) }), 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleForceUpdate = async () => {
    const ok = await confirm({
      title: t('profileUi.forceUpdateTitle'),
      message: t('pwa.confirmForceUpdate'),
      confirmText: t('profileUi.forceUpdateConfirmBtn'),
      cancelText: t('common.cancel'),
      variant: 'warning'
    });
    if (ok) forceUpdateAndClearCache();
  };

  return (
    <div className="flex flex-col gap-4 text-left">
      <AgendaToastBanner toast={toast} onClose={clearToast} floating={true} />
      {/* Header bar */}
      <div className="flex justify-between items-center border-b-2 border-dashed border-cordel-master-dark/30 pb-2 select-none">
        <CordelButton variant="default" onClick={onBack} className="px-3 py-1 text-xs">
          ← {t('common.back')}
        </CordelButton>
        <span className="panel-title text-base font-extrabold tracking-wider text-cordel-wood uppercase">
          {t('systemAdmin.title')}
        </span>
        <div className="flex gap-2">
          <button 
            type="button"
            onClick={() => onNavigateToView('tag-manager')}
            className="text-[10px] font-black uppercase tracking-widest bg-cordel-bg border border-encre-noire px-3 py-1 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-95 cursor-pointer flex items-center gap-1"
          >
            🏷️ {t('tags.managerTitle')}
          </button>
          <button 
            type="button"
            onClick={() => onNavigateToView('association-settings')}
            className="text-[10px] font-black uppercase tracking-widest bg-cordel-bg border border-encre-noire px-3 py-1 rounded-[4px_6px_3px_5px] shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:brightness-95 cursor-pointer flex items-center gap-1"
          >
            <XiloSettings size={12} /> {t('common.settings')}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-12">
          <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">⏳ {t('systemAdmin.loading')}</span>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {canViewMaintenance && (
            <SystemMaintenanceCards
              t={t}
              onForceUpdate={handleForceUpdate}
              onCleanHelloAssoDuplicates={handleCleanHelloAssoDuplicates}
              cleaningDuplicates={cleaningDuplicates}
            />
          )}

          {/* Global Statistics Card */}
          <CordelCard variant="default" useExtremeBorder={true} className="py-4">
            <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-1">
              {t('systemAdmin.globalStats')}
            </h3>
            <p className="text-sm font-bold text-encre-noire leading-relaxed flex items-center justify-center gap-1.5">
              <XiloPeople size={14} /> {t('systemAdmin.totalRegistered')} : <span className="text-base font-black text-cordel-wood">{usersList.length}</span>
            </p>
          </CordelCard>

          {/* Users List Title */}
          <h3 className="text-xs font-extrabold tracking-wider text-cordel-master-dark opacity-75 uppercase pl-1 mt-2">
            {t('systemAdmin.usersHeading')}
          </h3>

          {(() => {
            const baseUsage = {
              sequenciador: usersList.filter(u => u.canWriteSequenciador).length,
              dansador: usersList.filter(u => u.canWriteDansador).length,
              orchestrador: usersList.filter(u => u.canWriteOrchestrador).length,
            };

            const appRightsUsage = { ...baseUsage };
            Object.keys(draftAppRights).forEach(uid => {
              const rights = draftAppRights[uid];
              const user = usersList.find(u => u.id === uid);
              if (user) {
                if (rights.sequenciador !== undefined) {
                  if (rights.sequenciador && !user.canWriteSequenciador) appRightsUsage.sequenciador++;
                  if (!rights.sequenciador && user.canWriteSequenciador) appRightsUsage.sequenciador--;
                }
                if (rights.dansador !== undefined) {
                  if (rights.dansador && !user.canWriteDansador) appRightsUsage.dansador++;
                  if (!rights.dansador && user.canWriteDansador) appRightsUsage.dansador--;
                }
                if (rights.orchestrador !== undefined) {
                  if (rights.orchestrador && !user.canWriteOrchestrador) appRightsUsage.orchestrador++;
                  if (!rights.orchestrador && user.canWriteOrchestrador) appRightsUsage.orchestrador--;
                }
              }
            });

            return (
              <SystemUserList
                usersList={usersList}
                currentUserProfile={profileData}
                permissionsMatrice={permissionsMatrice || propPermissionsMatrice}
                effectiveCallerTags={propEffectiveCallerTags || resolveEffectiveUserTags(profileData?.tags || [], availableTags)}
                draftRoles={draftRoles}
                draftTags={draftTags}
                draftFields={draftFields}
                draftLevels={draftLevels}
                draftDanceLevels={draftDanceLevels}
                draftAppRights={draftAppRights}
                quotas={quotas}
                appRightsUsage={appRightsUsage}
                savingId={savingId}
                availableTags={availableTags}
                fieldsConfig={fieldsConfig}
                associationName={associationName}
                associationSettings={associationSettings}
                instrumentsDisponibles={instrumentsDisponibles}
                linkedInstruments={linkedInstruments}
                handleRoleChange={handleRoleChange}
                handleTagToggle={handleTagToggle}
                handleLevelChange={handleLevelChange}
                handleDanceLevelChange={handleDanceLevelChange}
                handleAppRightToggle={handleAppRightToggle}
                handleFieldChange={handleFieldChange}
                handleSavePermissions={handleSavePermissions}
                handleValidateNewMember={handleValidateNewMember}
                handleSaveFullModalProfile={handleSaveFullModalProfile}
                handleToggleArchive={handleToggleArchive}
                handleDeleteUser={handleDeleteUser}
              />
            );
          })()}
        </div>
      )}
    </div>
  );
}
