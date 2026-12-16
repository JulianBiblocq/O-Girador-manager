import React, { useState, useEffect } from 'react';
import CordelCard from '../CordelCard';
import PermissionsGuideBox from '../PermissionsGuideBox';
import { formatTagGender, getTagId } from '../../utils/tagUtils';
import { useTranslation } from '../LanguageContext';
import SecurityPoleAccordionCard from '../admin/security/SecurityPoleAccordionCard';
import {
  PERMISSION_POLES,
  buildInitialOpenPolesMap,
  resolveDefaultGovernanceTagIds
} from '../admin/security/securityPermissionPolesConfig';

/**
 * Matrice des permissions RBAC par pôle, onglet et action métier (`TabSecurity`).
 */
export default function TabSecurity({
  formData,
  handleChange,
  saving,
  t,
  onNavigateToTagManager
}) {
  const { t: translate } = useTranslation();
  const tFunc = t || translate;
  const { permissionsMatrice = {}, tagsDisponibles = [] } = formData;

  // État local des accordéons de pôles : tous fermés par défaut à l'ouverture
  const [openPoles, setOpenPoles] = useState(() => buildInitialOpenPolesMap(false));

  // Initialisation par défaut des permissions du Pôle Gouvernance si non encore configurées
  useEffect(() => {
    if (!tagsDisponibles || tagsDisponibles.length === 0) return;
    const governanceTabs = ['ca-reunions', 'ca-reports', 'ca-documents', 'ca-finances', 'ca-prestations'];
    const hasAnyGovConfig =
      governanceTabs.some((tabId) => permissionsMatrice[tabId] !== undefined) ||
      permissionsMatrice.gouvernance !== undefined;

    if (!hasAnyGovConfig) {
      const defaultGovTagIds = resolveDefaultGovernanceTagIds(tagsDisponibles, getTagId);
      if (defaultGovTagIds.length > 0) {
        handleChange('permissionsMatrice', {
          ...permissionsMatrice,
          gouvernance: defaultGovTagIds
        });
      }
    }
  }, [tagsDisponibles]);

  const togglePoleAccordion = (poleId) => {
    setOpenPoles((prev) => ({
      ...prev,
      [poleId]: !prev[poleId]
    }));
  };

  const expandAll = () => setOpenPoles(buildInitialOpenPolesMap(true));
  const collapseAll = () => setOpenPoles(buildInitialOpenPolesMap(false));

  // Basculer une permission (ajouter ou retirer une étiquette sur une cible donnée)
  const handleTogglePermission = (targetId, tagId, checked) => {
    const currentTags = permissionsMatrice[targetId] || [];
    const updatedTags = checked
      ? [...new Set([...currentTags, tagId])]
      : currentTags.filter((id) => id !== tagId);

    handleChange('permissionsMatrice', {
      ...permissionsMatrice,
      [targetId]: updatedTags
    });
  };

  // Basculer tous les badges pour une cible donnée
  const handleToggleAllTabBadges = (tabId, selectAll) => {
    const allTagIds = tagsDisponibles.map((tag) => getTagId(tag));
    handleChange('permissionsMatrice', {
      ...permissionsMatrice,
      [tabId]: selectAll ? allTagIds : []
    });
  };

  // Affiche les cases à cocher de badges pour une cible (tabId ou poleId)
  const renderTagCheckboxes = (targetId, parentPoleId = null) => {
    const assignedTags = permissionsMatrice[targetId] || [];
    const poleLevelTags = parentPoleId ? (permissionsMatrice[parentPoleId] || []) : [];

    return tagsDisponibles.map((tag) => {
      const tagId = getTagId(tag);
      const isChecked = assignedTags.includes(tagId) || (typeof tag === 'string' && assignedTags.includes(tag));
      const isInheritedFromPole = Boolean(
        parentPoleId && (poleLevelTags.includes(tagId) || (typeof tag === 'string' && poleLevelTags.includes(tag)))
      );
      const formattedLabel = formatTagGender(tag, null, formData?.majoriteFeminine, tagsDisponibles);

      return (
        <label key={tagId} className="flex items-center gap-1.5 cursor-pointer text-[10px] font-bold select-none hover:opacity-85">
          <input
            type="checkbox"
            checked={isChecked || isInheritedFromPole}
            disabled={saving || isInheritedFromPole}
            onChange={(e) => handleTogglePermission(targetId, tagId, e.target.checked)}
            className="rounded cursor-pointer w-3.5 h-3.5 accent-[var(--cordel-wood)] disabled:opacity-60"
          />
          <span
            className={`theme-stamp-badge text-[8.5px] py-0.5 normal-case tracking-normal transition-all ${
              isInheritedFromPole
                ? 'bg-[var(--color-cordel-vert,#2d6a4f)] text-white border-encre-noire shadow-2xs font-extrabold'
                : isChecked
                  ? 'theme-stamp-badge-wood bg-cordel-wood text-white border-encre-noire'
                  : 'theme-stamp-badge-wood opacity-70'
            }`}
            title={isInheritedFromPole ? (tFunc('tabSecurity.inheritedTooltip') || "Ce badge bénéficie déjà d'un accès illimité via l'attribution globale au Pôle entier") : undefined}
          >
            {formattedLabel} {isInheritedFromPole && (tFunc('tabSecurity.inheritedSuffix') || '✓ (Pôle)')}
          </span>
        </label>
      );
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div data-tour="config-security-guide">
        <PermissionsGuideBox
          defaultOpen={false}
          onOpenBadges={onNavigateToTagManager}
          onNavigateToTagManager={onNavigateToTagManager}
        />
      </div>

      <div data-tour="config-security-matrix">
        <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood text-left flex items-center gap-2">
              <span>🪢</span> {tFunc('settings.security.tabSecurity.matriceDesPermissionsParPole') || tFunc('tabSecurity.matrixTitle') || "Matrice des Permissions (Par Pôle & Par Onglet)"}
            </h3>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={expandAll}
                className="text-[9px] font-bold uppercase tracking-wider text-cordel-wood hover:underline cursor-pointer select-none"
              >
                📂 {tFunc('settings.security.tabSecurity.toutOuvrir') || tFunc('tabSecurity.expandAll') || "Tout ouvrir"}
              </button>
              <span className="text-[9px] opacity-40">|</span>
              <button
                type="button"
                onClick={collapseAll}
                className="text-[9px] font-bold uppercase tracking-wider text-cordel-wood hover:underline cursor-pointer select-none"
              >
                📁 {tFunc('settings.security.tabSecurity.toutFermer') || tFunc('tabSecurity.collapseAll') || "Tout fermer"}
              </button>
            </div>
          </div>

          <p className="text-[10px] text-cordel-master-dark/70 font-semibold leading-relaxed mb-4 text-left">
            {tFunc('settings.security.tabSecurity.attribuezLAccesGlobalA') || tFunc('tabSecurity.matrixDesc') || "Attribuez l'accès global à un pôle entier (recommandé pour une gestion rapide) ou affinez les autorisations onglet par onglet pour chaque étiquette/rôle."}
          </p>

          {tagsDisponibles.length === 0 ? (
            <div className="text-[10px] italic text-red-700 bg-red-100/20 p-3 border border-dashed border-red-700/20 rounded text-left">
              ⚠️ {tFunc('settings.security.tabSecurity.aucuneEtiquetteBadgeNEst') || tFunc('tabSecurity.noTagsWarning') || "Aucune étiquette/badge n'est configuré pour cette association. Veuillez d'abord créer des badges dans le Gestionnaire de Badges."}
            </div>
          ) : (
            <div className="flex flex-col gap-3 text-left">
              {PERMISSION_POLES.map((pole) => (
                <SecurityPoleAccordionCard
                  key={pole.id}
                  pole={pole}
                  isOpen={!!openPoles[pole.id]}
                  permissionsMatrice={permissionsMatrice}
                  saving={saving}
                  tFunc={tFunc}
                  onToggleAccordion={togglePoleAccordion}
                  onToggleAllTabBadges={handleToggleAllTabBadges}
                  renderTagCheckboxes={renderTagCheckboxes}
                />
              ))}
            </div>
          )}
        </CordelCard>
      </div>
    </div>
  );
}
