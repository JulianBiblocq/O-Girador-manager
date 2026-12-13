import React, { useState, useEffect, useMemo } from 'react';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { useTranslation } from './LanguageContext';
import { useTreasury } from '../hooks/useTreasury';
import TreasuryDashboard from './treasury/TreasuryDashboard';
import TreasuryCotisations from './treasury/TreasuryCotisations';
import TreasuryEvents from './treasury/TreasuryEvents';
import TreasuryOperations from './treasury/TreasuryOperations';
import TreasuryFraisTab from './treasury/TreasuryFraisTab';
import TreasuryAccessDeniedCard from './treasury/TreasuryAccessDeniedCard';
import ReportsExports from './ReportsExports';
import { resolveAllowedTreasuryTabs, resolveEffectiveTreasuryTab } from '../utils/treasuryAccessUtils';

export default function TreasuryManager({
  groupId,
  onBack,
  role,
  isSystemAdmin,
  hasAccessTresorerie,
  checkTabAccess = null,
  allowedTreasuryTabs = null,
  readOnly = false,
  profileData,
  initialTab
}) {
  const { t } = useTranslation();

  const isReadOnly = Boolean(readOnly);
  const allowedTabs = useMemo(
    () => resolveAllowedTreasuryTabs({ readOnly: isReadOnly, allowedTreasuryTabs, checkTabAccess, hasAccessTresorerie, role }),
    [isReadOnly, allowedTreasuryTabs, checkTabAccess, hasAccessTresorerie, role]
  );
  const canWriteTreasury = !isReadOnly && allowedTabs.length > 0;
  const canAccessReports = !isReadOnly && allowedTabs.includes('reports-exports');
  const isAuthorized = canWriteTreasury || isReadOnly;

  const [activeTab, setActiveTab] = useState(() =>
    resolveEffectiveTreasuryTab({ requestedTab: initialTab, allowedTabs, readOnly: isReadOnly })
  );

  // Synchroniser activeTab avec les permissions intra-pôle effectives (bascule auto si onglet refusé)
  useEffect(() => {
    const nextTab = resolveEffectiveTreasuryTab({ requestedTab: initialTab, allowedTabs, readOnly: isReadOnly });
    if (nextTab) setActiveTab(nextTab);
  }, [initialTab, allowedTabs, isReadOnly]);

  // En mode consultatif readOnly (ca-finances), ne charge ni users, ni inventory, ni credentials
  const treasury = useTreasury(groupId, { readOnly: isReadOnly });

  if (!isAuthorized) {
    return <TreasuryAccessDeniedCard onBack={onBack} t={t} />;
  }

  const handleSelectAuthorizedTab = canWriteTreasury
    ? (tab) => {
        if (allowedTabs.includes(tab)) setActiveTab(tab);
      }
    : undefined;

  const renderActiveTab = () => {
    const effectiveTab = resolveEffectiveTreasuryTab({ requestedTab: activeTab, allowedTabs, readOnly: isReadOnly });
    switch (effectiveTab) {
      case 'dashboard-finance':
        return (
          <TreasuryDashboard 
            calculateGlobalBalance={treasury.calculateGlobalBalance}
            associationSettings={treasury.associationSettings}
            handleSaveAssociationSettings={canWriteTreasury ? treasury.handleSaveAssociationSettings : undefined}
            groupId={groupId}
            readOnly={isReadOnly}
            canAccessReports={canAccessReports}
            onSelectTab={handleSelectAuthorizedTab}
          />
        );
      case 'cotisations':
        return (
          <TreasuryCotisations
            members={treasury.members}
            associationSettings={treasury.associationSettings}
            helloAssoSignatureKey={treasury.helloAssoSignatureKey}
            savingSettings={treasury.savingSettings}
            handleSaveAssociationSettings={treasury.handleSaveAssociationSettings}
            groupId={groupId}
            cautionsByMember={treasury.cautionsByMember}
            handleUpdateCaution={treasury.handleUpdateCaution}
          />
        );
      case 'events-finances':
        return (
          <TreasuryEvents
            events={treasury.events}
            groupId={groupId}
            updatingEventId={treasury.updatingEventId}
            handleUpdateEventFinances={treasury.handleUpdateEventFinances}
            lieuxImportants={treasury.associationSettings?.lieuxImportants || []}
            associationSettings={treasury.associationSettings}
          />
        );
      case 'operations-diverses':
        return (
          <TreasuryOperations
            transactions={treasury.transactions}
            savingTx={treasury.savingTx}
            handleAddTx={treasury.handleAddTx}
            handleDeleteTx={treasury.handleDeleteTx}
            associationSettings={treasury.associationSettings}
            handleSaveAssociationSettings={treasury.handleSaveAssociationSettings}
          />
        );
      case 'frais-km':
        return (
          <TreasuryFraisTab 
            groupId={groupId}
            role={role}
            isSystemAdmin={isSystemAdmin}
            hasAccessTresorerie={hasAccessTresorerie}
            onBack={onBack}
            associationSettings={treasury.associationSettings}
          />
        );
      case 'reports-exports':
        return (
          <ReportsExports 
            groupId={groupId}
            role={role}
            isSystemAdmin={isSystemAdmin}
            hasAccessTresorerie={hasAccessTresorerie}
            profileData={profileData}
            isEmbedded={true}
            onBack={onBack}
            associationSettings={treasury.associationSettings}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-6 text-left select-none w-full max-w-none">
      {treasury.loading ? (
        <div className="flex justify-center items-center py-12">
          <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">⏳ Chargement de la Trésorerie...</span>
        </div>
      ) : treasury.error ? (
        <CordelCard variant="default" useExtremeBorder={true} className="text-center py-8">
          <p className="text-sm font-bold text-cordel-wood mb-4">{treasury.error}</p>
          <CordelButton variant="ocre" onClick={onBack}>{t('common.back')}</CordelButton>
        </CordelCard>
      ) : (
        renderActiveTab()
      )}
    </div>
  );
}
