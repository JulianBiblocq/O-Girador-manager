import React, { useState, useEffect } from 'react';
import { useAssociationSettings } from '../hooks/useAssociationSettings';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { useTranslation } from './LanguageContext';
import AssociationSettingsTabRouter from './association-settings/AssociationSettingsTabRouter';
import {
  AssociationSettingsGuideHeader,
  AssociationSettingsSaveChrome
} from './association-settings/AssociationSettingsConfigChrome';
import { canEditVitrine, canAccessTabPermission } from '../utils/permissionUtils';
import { canManageMembersOrTags } from '../utils/memberLifecycleAccessUtils';
import { resolveConfigSaveScope } from '../utils/associationConfigSavePayloadHelper';

const MODE_TO_CONFIG_TAB = {
  'identity-only': 'config-identity',
  'profile-only': 'config-profile',
  'profile-fields-only': 'config-profile',
  'agenda-only': 'config-agenda',
  'badges-only': 'config-badges',
  'security-only': 'config-security',
  'comms-only': 'config-comms',
  'modules-only': 'config-modules'
};

export { DEFAULT_FIELDS_CONFIG, DEFAULT_VARAL_CATEGORIES, DEFAULT_INSTRUMENTS } from '../hooks/useAssociationSettings';

/**
 * Composant principal des paramètres de Configuration et de la Vitrine publique.
 * Route chaque onglet vers sa section scopée (`manageAssociationConfig` ou `manageCommsStudioVitrine`)
 * et monte directement `TagManager` dans l'onglet dédié `config-badges`.
 */
export default function AssociationSettings({
  groupId,
  associationData,
  onBack,
  user = null,
  role,
  isSystemAdmin,
  mode,
  activeTabProp,
  vitrineSubTabProp,
  profileData,
  permissionsMatrice,
  effectiveUserTags = [],
  breakGlassActive = false,
  onReopenOnboarding,
  onNavigateToView
}) {
  const { t } = useTranslation();
  const effectiveProfile = profileData || { role, isSystemAdmin, groupId };
  const hasVitrinePermission = canEditVitrine(
    effectiveProfile,
    permissionsMatrice,
    effectiveUserTags,
    breakGlassActive
  );
  const targetConfigTab = MODE_TO_CONFIG_TAB[mode] || null;
  const canAccessBadges = Boolean(
    targetConfigTab === 'config-badges' &&
      canManageMembersOrTags({
        profileData: effectiveProfile,
        permissionsMatrice,
        tagsDisponibles: associationData?.tagsDisponibles || [],
        effectiveUserTags,
        targetGroupId: groupId,
        breakGlassActive
      })
  );
  const isAuthorized = mode === 'public-theme-only'
    ? hasVitrinePermission
    : Boolean(
        canAccessBadges ||
          canAccessTabPermission(
            targetConfigTab || 'config-identity',
            'config',
            effectiveProfile,
            permissionsMatrice,
            effectiveUserTags,
            breakGlassActive
          )
      );

  const settings = useAssociationSettings(groupId, isAuthorized, onBack, t, associationData, {
    profileData: effectiveProfile,
    permissionsMatrice,
    effectiveUserTags,
    breakGlassActive
  });

  const [activeSettingsTab, setActiveSettingsTab] = useState(activeTabProp || 'identity');
  const [vitrineSubTab, setVitrineSubTab] = useState('general');

  useEffect(() => {
    if (activeTabProp) setActiveSettingsTab(activeTabProp);
  }, [activeTabProp]);

  useEffect(() => {
    if (vitrineSubTabProp) setVitrineSubTab(vitrineSubTabProp);
  }, [vitrineSubTabProp]);

  if (!isAuthorized) {
    return (
      <div className="text-center py-12 select-none">
        <CordelCard variant="default" useExtremeBorder={true} className="p-8">
          <h2 className="text-xl font-bold text-cordel-wood">
            {t('settings.general.associationSettings.accesRefuse')}
          </h2>
          <p className="text-xs opacity-75 mt-3 leading-relaxed">
            {t('settings.general.associationSettings.vousDevezEtreAdministrateurPour')}
          </p>
          <div className="mt-6 flex justify-center">
            <CordelButton variant="default" onClick={onBack} className="text-xs">
              {t('settings.general.associationSettings.retour')}
            </CordelButton>
          </div>
        </CordelCard>
      </div>
    );
  }

  const isBadgesTab = activeSettingsTab === 'badges';
  const saveScope = resolveConfigSaveScope(activeSettingsTab);

  return (
    <div className="flex flex-col gap-4 text-left select-none w-full max-w-none min-w-0">
      <AssociationSettingsGuideHeader mode={mode} t={t} />

      {settings.loading && !isBadgesTab ? (
        <div className="flex justify-center items-center py-12">
          <span className="text-xs uppercase tracking-widest font-black animate-pulse opacity-60">⏳</span>
        </div>
      ) : (
        <div className="flex flex-col gap-3 w-full">
          <AssociationSettingsTabRouter
            activeSettingsTab={activeSettingsTab}
            vitrineSubTab={vitrineSubTab}
            formData={settings.formData}
            associationData={associationData}
            handleChange={settings.handleChange}
            filesState={settings}
            uploadingLogo={settings.uploadingLogo}
            groupId={groupId}
            saving={settings.saving}
            t={t}
            mode={mode}
            user={user}
            role={role}
            isSystemAdmin={isSystemAdmin}
            profileData={effectiveProfile}
            permissionsMatrice={permissionsMatrice}
            effectiveUserTags={effectiveUserTags}
            onBack={onBack}
            onReopenOnboarding={onReopenOnboarding}
            onSyncCombinedSeal={settings.handleSyncCombinedSeal}
            onNavigateToView={onNavigateToView}
          />

          <AssociationSettingsSaveChrome
            showSaveBar={!isBadgesTab}
            saving={settings.saving}
            onSave={() => settings.handleSave(saveScope)}
            toastMessage={settings.toastMessage}
            t={t}
          />
        </div>
      )}
    </div>
  );
}
