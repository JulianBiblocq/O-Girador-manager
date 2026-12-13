import React from 'react';
import { useTranslation } from '../LanguageContext';
import {
  normalizePupitreKey,
  readMemberPupitreRoles
} from '../../utils/pupitreSpecialtiesUtils';

/**
 * Sélecteur compact de sous-rôles (cases à cocher indépendantes) dans le tableau
 * d'orientation & casting du Mestre. Entièrement piloté par specialtiesMap.
 */
export default function CastingPupitreRolesInline({
  member,
  pupitreName,
  specialtiesMap = {},
  onToggleRole,
  disabled = false,
  contextKey = 'main'
}) {
  const { t } = useTranslation();
  const pupitreKey = normalizePupitreKey(pupitreName);
  const specConfig = pupitreKey ? specialtiesMap?.[pupitreKey] : null;

  if (!pupitreKey || !specConfig?.enabled || !Array.isArray(specConfig.roles) || specConfig.roles.length === 0) {
    return null;
  }

  const selectedRoles = readMemberPupitreRoles(member, pupitreName, specialtiesMap);

  const handleCheckboxChange = (roleId, isChecked) => {
    if (!onToggleRole) return;
    const nextRoles = isChecked
      ? (selectedRoles.includes(roleId) ? selectedRoles : [...selectedRoles, roleId])
      : selectedRoles.filter((id) => id !== roleId);
    onToggleRole(member, pupitreName, nextRoles);
  };

  return (
    <div className="flex flex-col gap-1 mt-1 bg-black/5 dark:bg-white/5 p-1.5 rounded border border-dashed border-cordel-master-dark/15 w-max max-w-full">
      <span className="text-[8px] font-black uppercase text-cordel-master-dark opacity-80">
        {t('systemAdmin.pupitreRoles.subRolesForPupitre', { pupitre: pupitreName })}
      </span>

      <div className="flex flex-wrap gap-2">
        {specConfig.roles.map((role) => {
          const isActive = selectedRoles.includes(role.id);
          return (
            <label
              key={`inline-role-${contextKey}-${pupitreKey}-${role.id}-${member?.id || 'row'}`}
              className="flex items-center gap-1 cursor-pointer select-none"
            >
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => handleCheckboxChange(role.id, e.target.checked)}
                disabled={disabled}
                className="w-2.5 h-2.5 accent-cordel-wood cursor-pointer"
              />
              <span
                className={`text-[9px] uppercase font-bold ${
                  isActive ? 'text-cordel-wood' : 'text-cordel-master-dark/60'
                }`}
              >
                {role.label}
              </span>
            </label>
          );
        })}
      </div>

      {selectedRoles.length === 0 && specConfig.allowNeutralOnStage && (
        <span className="text-[8px] font-semibold italic text-cordel-master-dark/65">
          {t('systemAdmin.pupitreRoles.neutralGlobalShort')}
        </span>
      )}
    </div>
  );
}
