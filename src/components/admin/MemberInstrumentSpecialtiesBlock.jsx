import React, { useMemo } from 'react';
import { useTranslation } from '../LanguageContext';
import {
  normalizePupitreKey,
  resolvePupitreSpecialtiesMap
} from '../../utils/pupitreSpecialtiesUtils';

/**
 * Groupe de cases à cocher indépendantes piloté par la configuration des sous-rôles
 * d'un pupitre donné (principal ou secondaire/renfort).
 */
function PupitreRolesChecklist({
  pupitreName,
  specConfig,
  selectedRoles,
  onChangeRoles,
  isSecondary = false,
  disabled = false,
  t
}) {
  const activeRoles = Array.isArray(selectedRoles) ? selectedRoles : [];

  const handleToggle = (roleId, isChecked) => {
    if (!onChangeRoles) return;
    const nextRoles = isChecked
      ? (activeRoles.includes(roleId) ? activeRoles : [...activeRoles, roleId])
      : activeRoles.filter((id) => id !== roleId);
    onChangeRoles(nextRoles);
  };

  const titleKey = isSecondary
    ? 'systemAdmin.pupitreRoles.secondarySubRolesForPupitre'
    : 'systemAdmin.pupitreRoles.subRolesForPupitre';

  return (
    <div
      className={`mt-1.5 p-2 rounded border border-dashed border-cordel-master-dark/20 ${
        isSecondary ? 'bg-cordel-bg-light/40' : 'bg-cordel-bg-light/70'
      }`}
    >
      <span className="block text-[9px] font-black uppercase text-cordel-master-dark mb-1.5">
        {t(titleKey, { pupitre: pupitreName })}
      </span>

      <div className="flex flex-wrap gap-2">
        {specConfig.roles.map((role) => {
          const isChecked = activeRoles.includes(role.id);
          return (
            <label
              key={`${isSecondary ? 'sec' : 'prim'}-${role.id}`}
              className={`flex items-center gap-1.5 text-[10.5px] font-bold px-2 py-0.5 rounded border transition-colors select-none ${
                disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
              } ${
                isChecked
                  ? 'bg-cordel-wood/15 border-cordel-wood text-cordel-wood'
                  : 'bg-white/70 dark:bg-black/20 border-cordel-master-dark/20 text-cordel-master-dark/80'
              }`}
            >
              <input
                type="checkbox"
                checked={isChecked}
                disabled={disabled}
                onChange={(e) => handleToggle(role.id, e.target.checked)}
                className="w-3 h-3 rounded accent-cordel-wood cursor-pointer"
              />
              <span>{role.label}</span>
            </label>
          );
        })}
      </div>

      {activeRoles.length === 0 && (
        <p
          className={`mt-1.5 text-[9.5px] font-semibold italic ${
            specConfig.allowNeutralOnStage
              ? 'text-cordel-master-dark/70'
              : 'text-[var(--color-cordel-ocre)]'
          }`}
        >
          {specConfig.allowNeutralOnStage
            ? t('systemAdmin.pupitreRoles.neutralGlobalState')
            : t('systemAdmin.pupitreRoles.noRoleSelectedHint')}
        </p>
      )}
    </div>
  );
}

/**
 * Bloc unifié de gestion des sous-rôles par pupitre (cases à cocher indépendantes),
 * entièrement piloté par resolvePupitreSpecialtiesMap(associationSettings).
 * Utilisé dans MemberProfileEditModal et CastingAssignmentModal.
 */
export default function MemberInstrumentSpecialtiesBlock({
  primaryPupitre = '',
  secondaryPupitre = '',
  specialtiesMap = null,
  associationSettings = null,
  primaryRoles = [],
  secondaryRoles = [],
  onChangePrimaryRoles,
  onChangeSecondaryRoles,
  disabled = false
}) {
  const { t } = useTranslation();

  const resolvedMap = useMemo(() => {
    if (specialtiesMap && Object.keys(specialtiesMap).length > 0) {
      return specialtiesMap;
    }
    return resolvePupitreSpecialtiesMap(associationSettings || {});
  }, [specialtiesMap, associationSettings]);

  const primaryKey = normalizePupitreKey(primaryPupitre);
  const secondaryKey = normalizePupitreKey(secondaryPupitre);
  const primaryConfig = primaryKey ? resolvedMap?.[primaryKey] : null;
  const secondaryConfig = (secondaryKey && secondaryKey !== primaryKey)
    ? resolvedMap?.[secondaryKey]
    : null;

  const showPrimary = Boolean(primaryConfig?.enabled && primaryConfig.roles?.length > 0);
  const showSecondary = Boolean(
    onChangeSecondaryRoles
    && secondaryConfig?.enabled
    && secondaryConfig.roles?.length > 0
  );

  if (!showPrimary && !showSecondary) return null;

  return (
    <div className="flex flex-col gap-1">
      {showPrimary && (
        <PupitreRolesChecklist
          pupitreName={primaryPupitre}
          specConfig={primaryConfig}
          selectedRoles={primaryRoles}
          onChangeRoles={onChangePrimaryRoles}
          isSecondary={false}
          disabled={disabled}
          t={t}
        />
      )}
      {showSecondary && (
        <PupitreRolesChecklist
          pupitreName={secondaryPupitre}
          specConfig={secondaryConfig}
          selectedRoles={secondaryRoles}
          onChangeRoles={onChangeSecondaryRoles}
          isSecondary={true}
          disabled={disabled}
          t={t}
        />
      )}
    </div>
  );
}
