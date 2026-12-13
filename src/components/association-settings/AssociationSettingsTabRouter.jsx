import React from 'react';
import TabIdentity from './TabIdentity';
import TabOrganization from './TabOrganization';
import TabSecurity from './TabSecurity';
import TabConfigComms from './TabConfigComms';
import TabModules from './TabModules';
import TabAgenda from './TabAgenda';
import TabPublicContent from './TabPublicContent';
import TabPublicTheme from './TabPublicTheme';
import TagManager from '../TagManager';

/**
 * Routeur interne des onglets de `AssociationSettings` (incluant le montage direct de `TagManager`
 * dans l'onglet dédié `config-badges`). Extrait de `AssociationSettings.jsx` (protocole anti-monolithe).
 */
export default function AssociationSettingsTabRouter({
  activeSettingsTab,
  vitrineSubTab,
  formData,
  associationData,
  handleChange,
  filesState,
  uploadingLogo,
  groupId,
  saving,
  t,
  mode,
  user,
  role,
  isSystemAdmin,
  profileData,
  permissionsMatrice,
  effectiveUserTags,
  onBack,
  onReopenOnboarding,
  onSyncCombinedSeal,
  onNavigateToView
}) {
  switch (activeSettingsTab) {
    case 'identity':
      return (
        <TabIdentity
          formData={formData}
          handleChange={handleChange}
          signaturePresidentFile={filesState.signaturePresidentFile}
          setSignaturePresidentFile={filesState.setSignaturePresidentFile}
          signatureTresorierFile={filesState.signatureTresorierFile}
          setSignatureTresorierFile={filesState.setSignatureTresorierFile}
          groupId={groupId}
          saving={saving}
          t={t}
          onReopenOnboarding={onReopenOnboarding}
          onSyncCombinedSeal={onSyncCombinedSeal}
        />
      );

    case 'organisation':
    case 'profile':
      return (
        <TabOrganization
          formData={formData}
          associationData={associationData || formData}
          handleChange={handleChange}
          saving={saving}
          t={t}
          mode={mode}
        />
      );

    case 'agenda':
      return (
        <TabAgenda
          formData={formData}
          handleChange={handleChange}
          saving={saving}
          groupId={groupId}
          t={t}
        />
      );

    case 'badges':
      return (
        <TagManager
          user={user}
          profileData={profileData}
          permissionsMatrice={permissionsMatrice}
          effectiveCallerTags={effectiveUserTags}
          groupId={groupId}
          role={role}
          isSystemAdmin={isSystemAdmin}
          onBack={onBack}
          embeddedInConfig={true}
        />
      );

    case 'security':
      return (
        <TabSecurity
          formData={formData}
          handleChange={handleChange}
          saving={saving}
          t={t}
          onNavigateToTagManager={() => onNavigateToView && onNavigateToView('config-badges')}
        />
      );

    case 'comms':
      return (
        <TabConfigComms
          formData={formData}
          handleChange={handleChange}
          groupId={groupId}
          saving={saving}
          t={t}
        />
      );

    case 'modules':
      return (
        <TabModules
          formData={formData}
          handleChange={handleChange}
          logoFile={filesState.logoFile}
          setLogoFile={filesState.setLogoFile}
          uploadingLogo={uploadingLogo}
          groupId={groupId}
          saving={saving}
          t={t}
          onNavigateToView={onNavigateToView}
        />
      );

    case 'public-theme':
      return vitrineSubTab === 'apparence' ? (
        <TabPublicTheme formData={formData} handleChange={handleChange} saving={saving} t={t} />
      ) : (
        <TabPublicContent
          formData={formData}
          handleChange={handleChange}
          heroImageFile={filesState.heroImageFile}
          setHeroImageFile={filesState.setHeroImageFile}
          dossierProPdfFile={filesState.dossierProPdfFile}
          setDossierProPdfFile={filesState.setDossierProPdfFile}
          dossierPresentationFile={filesState.dossierPresentationFile}
          setDossierPresentationFile={filesState.setDossierPresentationFile}
          ficheTechniqueFile={filesState.ficheTechniqueFile}
          setFicheTechniqueFile={filesState.setFicheTechniqueFile}
          planSceneFile={filesState.planSceneFile}
          setPlanSceneFile={filesState.setPlanSceneFile}
          kitPresseFile={filesState.kitPresseFile}
          setKitPresseFile={filesState.setKitPresseFile}
          groupId={groupId}
          saving={saving}
          t={t}
          contentSubTab={vitrineSubTab}
        />
      );

    default:
      return null;
  }
}
