import React, { useState } from 'react';
import { useTranslation } from '../../LanguageContext';
import PupitreSpecialtyRolesEditor from './PupitreSpecialtyRolesEditor';

/**
 * Tiroir repliable de configuration des sous-rôles / spécialités d'un pupitre
 * (gérés par le Mestre). Préserve l'identifiant stable des rôles existants.
 */
export default function PupitreSpecialtyDrawer({
  pupitreName,
  config,
  onChangeConfig,
  saving = false
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  const roles = Array.isArray(config?.roles) ? config.roles : [];
  const enabled = Boolean(config?.enabled);
  const allowNeutralOnStage = config?.allowNeutralOnStage !== false;
  const defaultOnValidate = config?.defaultOnValidate || '';
  const defaultRole = roles.find((role) => role.id === defaultOnValidate);

  const badgeText = !enabled || roles.length === 0
    ? t('settings.organization.pupitreSpecialties.noSubRoles')
    : (defaultRole
      ? t('settings.organization.pupitreSpecialties.activeWithDefault', { count: roles.length, role: defaultRole.label })
      : t('settings.organization.pupitreSpecialties.activeCount', { count: roles.length }));

  const updateConfig = (partial) => {
    onChangeConfig({
      enabled,
      allowNeutralOnStage,
      defaultOnValidate: defaultOnValidate || null,
      roles,
      ...partial
    });
  };

  const handleRemoveRole = (roleId) => {
    const updatedRoles = roles.filter((role) => role.id !== roleId);
    const nextDefault = defaultOnValidate === roleId ? null : (defaultOnValidate || null);
    updateConfig({ roles: updatedRoles, defaultOnValidate: nextDefault });
  };

  return (
    <div className="border border-dashed border-[var(--cordel-border)]/25 rounded bg-[var(--theme-card-bg)]/50">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--theme-hover-bg)]/60 transition-colors"
      >
        <span className="font-extrabold text-xs text-[var(--theme-text)]">{pupitreName}</span>
        <span className="flex items-center gap-2">
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
              enabled && roles.length > 0
                ? 'text-[var(--color-cordel-vert)] border-[var(--color-cordel-vert)]'
                : 'text-[var(--theme-text)]/70 border-[var(--cordel-border)]/40'
            }`}
          >
            {badgeText}
          </span>
          <span className="text-[10px] font-black text-[var(--cordel-wood)]">{isOpen ? '▲' : '▾'}</span>
        </span>
      </button>

      {isOpen && (
        <div className="px-3 pb-3 pt-2 border-t border-dashed border-[var(--cordel-border)]/20 flex flex-col gap-3 text-left">
          <p className="text-[10px] font-black uppercase tracking-wider text-[var(--cordel-wood)]">
            {t('settings.organization.pupitreSpecialties.drawerTitle')}
          </p>

          <label className="flex items-center gap-2 text-xs font-bold text-[var(--theme-text)] cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              disabled={saving}
              onChange={(e) => updateConfig({ enabled: e.target.checked })}
              className="w-3.5 h-3.5 accent-[var(--color-cordel-vert)] cursor-pointer"
            />
            <span>{t('settings.organization.pupitreSpecialties.enableToggle')}</span>
          </label>

          {enabled && (
            <div className="flex flex-col gap-3 pl-1">
              <PupitreSpecialtyRolesEditor
                roles={roles}
                onChangeRoles={(updatedRoles) => updateConfig({ roles: updatedRoles })}
                onRemoveRole={handleRemoveRole}
                saving={saving}
              />

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--theme-text)]/80">
                  {t('settings.organization.pupitreSpecialties.defaultOnValidateLabel')}
                </label>
                <select
                  value={defaultOnValidate}
                  disabled={saving}
                  onChange={(e) => updateConfig({ defaultOnValidate: e.target.value || null })}
                  className="theme-input text-xs font-bold py-1.5 px-2 bg-[var(--theme-input-bg)]"
                >
                  <option value="">{t('settings.organization.pupitreSpecialties.defaultNoneOption')}</option>
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>{role.label}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-0.5">
                <label className="flex items-center gap-2 text-xs font-bold text-[var(--theme-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowNeutralOnStage}
                    disabled={saving}
                    onChange={(e) => updateConfig({ allowNeutralOnStage: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[var(--color-cordel-ocre)] cursor-pointer"
                  />
                  <span>{t('settings.organization.pupitreSpecialties.allowNeutralLabel')}</span>
                </label>
                <p className="text-[10px] italic text-[var(--theme-text)]/70 pl-5">
                  {t('settings.organization.pupitreSpecialties.allowNeutralHelp', { pupitre: pupitreName })}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
