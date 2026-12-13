import React, { useState, useEffect, useMemo } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { useTranslation } from './LanguageContext';
import { useTerminologie } from '../hooks/useTerminologie';
import { XiloScroll } from './XiloIcons';
import AdminExportModal from './admin/AdminExportModal';
import AdminDirectoryFilterBar from './admin/AdminDirectoryFilterBar';
import AdminDirectoryMemberRow from './admin/AdminDirectoryMemberRow';
import MemberAccessRescueModal from './admin/MemberAccessRescueModal';
import ManualMemberModal from './directory/ManualMemberModal';
import { getPratiquesList } from '../utils/instrumentUtils';
import { buildDirectoryColumnsConfig, exportDirectoryMembersToCsv } from '../utils/adminDirectoryExportUtils';
import { filterDirectoryMembers } from '../utils/adminDirectoryFilterUtils';
import { canUserRescueMemberTarget } from '../services/memberAccessService';
import { resolveEffectiveUserTags } from '../utils/tagUtils';
import { useAssociationMembers } from '../hooks/useAssociationMembers';
import useConfirm from '../hooks/useConfirm';
import { isMemberArchived } from '../utils/memberUtils';
import { archiveMember, unarchiveMember } from '../services/memberArchiveService';
import { canAccessTabPermission } from '../utils/permissionUtils';

export default function AdminExport({ user: _user, profileData, groupId: propGroupId, onBack }) {
  const { t } = useTranslation();
  const { tRole } = useTerminologie();
  const { confirm } = useConfirm();

  const { currentGroupId, members, loading } = useAssociationMembers({
    groupId: propGroupId,
    profileData
  });
  const [associationSettings, setAssociationSettings] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active');
  const [pushFilter, setPushFilter] = useState('all');
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [rescueMember, setRescueMember] = useState(null);
  const [memberNotice, setMemberNotice] = useState(null);
  const [includeHealthData, setIncludeHealthData] = useState(false);

  const columnsConfig = useMemo(() => buildDirectoryColumnsConfig(t), [t]);
  const effectiveCallerTags = useMemo(
    () => resolveEffectiveUserTags(profileData?.tags || [], associationSettings?.tagsDisponibles || []),
    [profileData?.tags, associationSettings?.tagsDisponibles]
  );

  // Droits d'écriture alignés sur l'onglet Secrétariat (élimine le faux positif .includes('ca'))
  const canCreateMember = useMemo(
    () => canAccessTabPermission('export-annu', 'secretariat', profileData, associationSettings?.permissionsMatrice, effectiveCallerTags),
    [profileData, associationSettings?.permissionsMatrice, effectiveCallerTags]
  );

  const [checkedFields, setCheckedFields] = useState(() => {
    const initial = {};
    Object.values(buildDirectoryColumnsConfig(t)).forEach((cat) => {
      cat.fields.forEach((field) => { initial[field.key] = field.defaultSelected; });
    });
    return initial;
  });

  useEffect(() => {
    if (!currentGroupId) {
      setAssociationSettings(null);
      return;
    }
    let cancelled = false;
    getDoc(doc(db, 'associations', currentGroupId)).then((snap) => {
      if (cancelled) return;
      if (snap.exists()) {
        setAssociationSettings(snap.data());
      } else if (currentGroupId.toLowerCase() !== currentGroupId) {
        getDoc(doc(db, 'associations', currentGroupId.toLowerCase())).then((fallbackSnap) => {
          if (!cancelled && fallbackSnap.exists()) setAssociationSettings(fallbackSnap.data());
        }).catch(() => {});
      }
    }).catch((err) => {
      if (!cancelled) console.error('AdminExport - Erreur chargement configuration association :', err);
    });
    return () => { cancelled = true; };
  }, [currentGroupId]);

  const activeCount = useMemo(() => members.filter((m) => !isMemberArchived(m)).length, [members]);
  const archivedCount = useMemo(() => members.filter((m) => isMemberArchived(m)).length, [members]);
  const reachableActiveCount = useMemo(
    () => members.filter((m) => !isMemberArchived(m) && Array.isArray(m.fcmTokens) && m.fcmTokens.length > 0).length,
    [members]
  );

  const handleToggleArchiveMember = async (targetMember) => {
    if (!targetMember?.id) return;
    const isArchived = isMemberArchived(targetMember);
    const memberName = `${targetMember.prenom || ''} ${targetMember.nom || ''}`.trim() || t('lot2.reportVote.memberFallback');

    if (isArchived) {
      const confirmed = await confirm({
        title: t('lot2.secretariatUi.btnUnarchive'),
        message: `${t('lot2.secretariatUi.titleUnarchive')} (${memberName}) ?`,
        confirmText: t('lot2.secretariatUi.btnUnarchive'),
        cancelText: t('lot2.manualMember.cancel'),
        variant: 'warning'
      });
      if (!confirmed) return;

      setActionLoadingId(targetMember.id);
      try {
        await unarchiveMember(targetMember.id, true, currentGroupId);
        setMemberNotice({ type: 'success', text: t('lot2.secretariatUi.memberReactivated', { name: memberName }) });
      } catch (err) {
        console.error('Erreur lors de la réactivation :', err);
        setMemberNotice({ type: 'error', text: t('lot2.secretariatUi.memberReactivateError') });
      } finally {
        setActionLoadingId(null);
      }
    } else {
      const confirmed = await confirm({
        title: t('lot2.secretariatUi.btnArchive'),
        message: `${t('lot2.secretariatUi.titleArchive')} (${memberName}) ?`,
        confirmText: t('lot2.secretariatUi.btnArchive'),
        cancelText: t('lot2.manualMember.cancel'),
        variant: 'danger'
      });
      if (!confirmed) return;

      setActionLoadingId(targetMember.id);
      try {
        const result = await archiveMember(targetMember.id, currentGroupId);
        const successMsg = result.modifiedEventsCount > 0
          ? t('lot2.secretariatUi.memberArchivedEvents', { name: memberName, count: result.modifiedEventsCount })
          : t('lot2.secretariatUi.memberArchivedOk', { name: memberName });
        setMemberNotice({ type: 'success', text: successMsg });
      } catch (err) {
        console.error("Erreur lors de l'archivage :", err);
        setMemberNotice({ type: 'error', text: t('lot2.secretariatUi.memberArchiveError') });
      } finally {
        setActionLoadingId(null);
      }
    }
  };

  const handleCheckboxChange = (fieldKey) => {
    setCheckedFields((prev) => ({ ...prev, [fieldKey]: !prev[fieldKey] }));
  };

  const handleToggleCategory = (catKey, allChecked) => {
    const category = columnsConfig[catKey];
    setCheckedFields((prev) => {
      const updated = { ...prev };
      category.fields.forEach((field) => { updated[field.key] = !allChecked; });
      return updated;
    });
  };

  const filteredMembers = useMemo(
    () => filterDirectoryMembers(members, { statusFilter, pushFilter, roleFilter, searchQuery }),
    [members, statusFilter, pushFilter, roleFilter, searchQuery]
  );

  const exportToCSV = () => {
    exportDirectoryMembersToCsv({
      columnsConfig,
      checkedFields,
      filteredMembers,
      associationSettings,
      includeHealthData,
      t,
      tRole,
      onError: (msg) => setMemberNotice({ type: 'error', text: msg })
    });
  };

  return (
    <div className="flex flex-col gap-6 text-left">
      <div className="flex justify-between items-center border-b-2 border-dashed border-cordel-master-dark/30 pb-3 select-none">
        <CordelButton variant="default" onClick={onBack} className="px-4 py-1.5 text-xs">
          ← {t('common.back')}
        </CordelButton>
        <span className="panel-title text-base font-extrabold tracking-wider text-cordel-wood uppercase flex items-center gap-2">
          <XiloScroll size={18} /> {t('menu.exportAnnu')}
        </span>
        <div className="w-16" />
      </div>

      {memberNotice?.text && (
        <div
          className={`p-2.5 rounded border text-xs font-bold flex items-center justify-between gap-2 ${
            memberNotice.type === 'error'
              ? 'border-[var(--color-cordel-rouge)] bg-red-50 text-[var(--color-cordel-rouge)]'
              : 'border-[var(--color-cordel-vert)] bg-emerald-50 text-[var(--color-cordel-vert)]'
          }`}
        >
          <span>{memberNotice.type === 'error' ? '⚠️' : '✅'} {memberNotice.text}</span>
          <button type="button" onClick={() => setMemberNotice(null)} className="text-xs font-black px-1 cursor-pointer">✕</button>
        </div>
      )}

      <CordelCard variant="default" useExtremeBorder={false} className="p-5 flex flex-col gap-4">
        <AdminDirectoryFilterBar
          filteredCount={filteredMembers.length}
          reachableActiveCount={reachableActiveCount}
          activeCount={activeCount}
          archivedCount={archivedCount}
          totalCount={members.length}
          canCreateMember={canCreateMember}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          pushFilter={pushFilter}
          setPushFilter={setPushFilter}
          roleFilter={roleFilter}
          setRoleFilter={setRoleFilter}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onOpenExportModal={() => setIsExportModalOpen(true)}
          onOpenManualModal={() => setIsManualModalOpen(true)}
          t={t}
        />

        {loading ? (
          <div className="text-center py-12">
            <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">⏳ {t('common.loading')}</span>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-cordel-master-dark/15 rounded-[4px_6px_3px_5px] bg-cordel-bg/30">
            <span className="text-xs font-bold opacity-60">{t('secretariat.noMatchingMember') || t('common.noData')}</span>
          </div>
        ) : (
          <div className="w-full max-w-full overflow-x-auto border border-dashed border-cordel-master-dark/20 rounded-[4px_6px_3px_5px]">
            <table className="min-w-full divide-y divide-cordel-master-dark/10 bg-cordel-bg/25">
              <thead>
                <tr className="bg-cordel-master-dark/5 text-[9px] font-black uppercase tracking-wider text-cordel-master-dark">
                  <th className="px-2 py-2 md:px-4 md:py-2.5 text-left">{t('secretariat.thFullName')}</th>
                  <th className="px-2 py-2 md:px-4 md:py-2.5 text-left">{t('secretariat.thEmail')}</th>
                  <th className="px-2 py-2 md:px-4 md:py-2.5 text-left">{t('secretariat.thPhone')}</th>
                  <th className="px-2 py-2 md:px-4 md:py-2.5 text-left">{t('secretariat.thRole')}</th>
                  <th className="px-2 py-2 md:px-4 md:py-2.5 text-left">{t('secretariat.thInstruments')}</th>
                  <th className="px-2 py-2 md:px-4 md:py-2.5 text-right">{t('common.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cordel-master-dark/5 text-xs font-semibold text-encre-noire">
                {filteredMembers.map((member) => (
                  <AdminDirectoryMemberRow
                    key={member.id}
                    member={member}
                    getPratiquesList={getPratiquesList}
                    tRole={tRole}
                    t={t}
                    actionLoadingId={actionLoadingId}
                    canCreateMember={canCreateMember}
                    canRescueMember={canUserRescueMemberTarget(
                      profileData,
                      member,
                      associationSettings?.permissionsMatrice,
                      effectiveCallerTags
                    )}
                    onToggleArchive={handleToggleArchiveMember}
                    onOpenAccessRescue={setRescueMember}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CordelCard>

      <AdminExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        columnsConfig={columnsConfig}
        checkedFields={checkedFields}
        handleCheckboxChange={handleCheckboxChange}
        handleToggleCategory={handleToggleCategory}
        includeHealthData={includeHealthData}
        onToggleHealthData={setIncludeHealthData}
        onExport={exportToCSV}
        membersCount={filteredMembers.length}
      />

      <ManualMemberModal
        isOpen={isManualModalOpen}
        onClose={() => setIsManualModalOpen(false)}
        groupId={currentGroupId}
        profileData={profileData}
        onMemberCreated={(newMember) => {
          setIsManualModalOpen(false);
          if (newMember) {
            const fullName = `${newMember.prenom || ''} ${newMember.nom || ''}`.trim();
            setMemberNotice({
              type: 'success',
              text: t('lot2.secretariatUi.memberReactivated', { name: fullName || t('lot2.reportVote.memberFallback') })
            });
          }
        }}
      />

      {rescueMember && (
        <MemberAccessRescueModal member={rescueMember} onClose={() => setRescueMember(null)} />
      )}
    </div>
  );
}
