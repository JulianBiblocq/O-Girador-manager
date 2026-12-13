import React, { useState } from 'react';
import { useTranslation } from '../../LanguageContext';
import { buildRoleAbbr, slugifyRoleId } from '../../../utils/pupitreSpecialtiesUtils';

/**
 * Éditeur de la liste des sous-rôles d'un pupitre (ajout, édition du libellé
 * et de l'abréviation courte, suppression) tout en préservant l'id stable existant.
 */
export default function PupitreSpecialtyRolesEditor({
  roles = [],
  onChangeRoles,
  onRemoveRole,
  saving = false
}) {
  const { t } = useTranslation();
  const [newLabel, setNewLabel] = useState('');
  const [newAbbr, setNewAbbr] = useState('');

  const handleFieldChange = (roleId, field, value) => {
    const updated = roles.map((role) => (
      role.id === roleId ? { ...role, [field]: value } : role
    ));
    onChangeRoles(updated);
  };

  const handleAbbrBlur = (roleId) => {
    const updated = roles.map((role) => {
      if (role.id !== roleId) return role;
      const cleanAbbr = String(role.abbr || '').trim();
      return {
        ...role,
        abbr: cleanAbbr || buildRoleAbbr(role.label)
      };
    });
    onChangeRoles(updated);
  };

  const handleAddRole = () => {
    const cleanLabel = newLabel.trim();
    if (!cleanLabel) return;
    const id = slugifyRoleId(cleanLabel, roles.map((role) => role.id));
    const abbr = newAbbr.trim() || buildRoleAbbr(cleanLabel);
    onChangeRoles([...roles, { id, label: cleanLabel, abbr }]);
    setNewLabel('');
    setNewAbbr('');
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--theme-text)]/80">
        {t('settings.organization.pupitreSpecialties.rolesListLabel')}
      </span>

      {roles.map((role) => (
        <div key={role.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <input
            type="text"
            value={role.label}
            disabled={saving}
            onChange={(e) => handleFieldChange(role.id, 'label', e.target.value)}
            placeholder={t('settings.organization.pupitreSpecialties.labelPlaceholder')}
            className="theme-input text-xs font-bold py-1 px-2 flex-1 min-w-[120px] bg-[var(--theme-input-bg)]"
          />
          <input
            type="text"
            value={role.abbr}
            disabled={saving}
            onChange={(e) => handleFieldChange(role.id, 'abbr', e.target.value)}
            onBlur={() => handleAbbrBlur(role.id)}
            placeholder={t('settings.organization.pupitreSpecialties.abbrPlaceholder')}
            className="theme-input text-xs font-bold py-1 px-2 w-24 bg-[var(--theme-input-bg)]"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => onRemoveRole(role.id)}
            title={t('settings.organization.pupitreSpecialties.deleteRole')}
            className="px-2 py-1 text-[10px] font-black rounded border cursor-pointer text-[var(--color-cordel-rouge)] border-[var(--color-cordel-rouge)]"
          >
            ✕
          </button>
        </div>
      ))}

      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1">
        <input
          type="text"
          value={newLabel}
          disabled={saving}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder={t('settings.organization.pupitreSpecialties.newRolePlaceholder')}
          className="theme-input text-xs py-1 px-2 flex-1 min-w-[120px] bg-[var(--theme-input-bg)]"
        />
        <input
          type="text"
          value={newAbbr}
          disabled={saving}
          onChange={(e) => setNewAbbr(e.target.value)}
          placeholder={t('settings.organization.pupitreSpecialties.newAbbrPlaceholder')}
          className="theme-input text-xs py-1 px-2 w-24 bg-[var(--theme-input-bg)]"
        />
        <button
          type="button"
          disabled={saving || !newLabel.trim()}
          onClick={handleAddRole}
          className="px-2.5 py-1 text-[10px] font-black uppercase rounded text-white bg-[var(--color-cordel-vert)] cursor-pointer disabled:opacity-50"
        >
          + {t('settings.organization.pupitreSpecialties.addRole')}
        </button>
      </div>
    </div>
  );
}
