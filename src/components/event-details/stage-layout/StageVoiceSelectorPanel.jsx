import React from 'react';
import { useTranslation } from '../../LanguageContext';
import { resolveStageVoicePolicy } from './stageVoicePolicyUtils';

/**
 * Panneau dynamique de sélection du sous-rôle pour le participant actif sur le Plan de scène.
 * Applique le verrouillage selon la fiche membre (adhérents), le déverrouillage intégral
 * pour les invités et l'option neutre lorsqu'elle est autorisée par le pupitre.
 *
 * @param {Object} props
 * @param {Object|null} props.selectedParticipant Participant sélectionné
 * @param {boolean} props.isAlreadyPlaced Indique si le participant est déjà posé sur la grille
 * @param {Object|null} props.memberDoc Fiche complète du membre (`/users/{uid}`)
 * @param {Record<string, Object>} props.specialtiesMap Carte des spécialités par pupitre
 * @param {string|null} props.currentVoice Sous-rôle actuellement choisi (`null` = neutre)
 * @param {Function} props.onSelectVoice Callback `(voiceIdOrNull) => void`
 * @param {Function} props.onDeselect Callback de désélection
 */
export default function StageVoiceSelectorPanel({
  selectedParticipant,
  isAlreadyPlaced,
  memberDoc,
  specialtiesMap,
  currentVoice,
  onSelectVoice,
  onDeselect
}) {
  const { t } = useTranslation();

  if (!selectedParticipant) return null;

  const policy = resolveStageVoicePolicy({
    participant: selectedParticipant,
    memberDoc,
    specialtiesMap,
    existingVoice: currentVoice
  });

  const hasLockedOptions = policy.enabled && policy.options.some((opt) => opt.disabled);

  return (
    <div className="flex flex-col gap-2 w-full">
      <div className="bg-amber-100 border border-amber-400 text-amber-950 font-extrabold px-3 py-1.5 rounded flex items-center justify-between text-[11px] shadow-sm">
        <span className="flex items-center gap-1.5 min-w-0">
          <span>🎯</span>
          <span className="truncate">
            {isAlreadyPlaced
              ? t('mestre.stageLayout.selectedMemberColon')
              : t('mestre.stageLayout.placingMemberColon')}{' '}
            <strong>{selectedParticipant.name}</strong>
          </span>
        </span>
        <button
          type="button"
          onClick={onDeselect}
          className="text-red-700 hover:text-red-900 font-bold ml-3 px-2 py-0.5 rounded bg-red-100/60 hover:bg-red-200 border border-red-300 transition-colors cursor-pointer text-[10px] uppercase tracking-wider shrink-0"
          title={t('mestre.stageLayout.deselectTitle')}
        >
          {t('mestre.stageLayout.deselectBtn')}
        </button>
      </div>

      {policy.enabled && (
        <div className="flex flex-col gap-1.5 bg-white/60 dark:bg-black/40 p-2.5 rounded border border-dashed border-cordel-master-dark/20 mt-0.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase text-cordel-master-dark">
              {t('mestre.stageLayout.subRoleForStageColon', { pupitre: policy.pupitreName })}
            </span>
            {policy.isGuest && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-400">
                {t('mestre.stageLayout.guestAllRolesUnlocked')}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {policy.options.map((opt) => {
              const isSelected = opt.isNeutral
                ? currentVoice === null || currentVoice === undefined || currentVoice === ''
                : currentVoice === opt.value;
              const optionKey = opt.isNeutral ? '__neutral__' : opt.value;

              return (
                <label
                  key={optionKey}
                  title={opt.disabled ? t('mestre.stageLayout.roleLockedHint') : undefined}
                  className={`flex items-center gap-1.5 text-[11px] font-bold text-cordel-master-dark ${
                    opt.disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <input
                    type="radio"
                    name={`stage-voice-${selectedParticipant.id}`}
                    checked={isSelected}
                    disabled={opt.disabled}
                    onChange={() => {
                      if (!opt.disabled) onSelectVoice(opt.value);
                    }}
                    className="w-3.5 h-3.5 accent-cordel-wood cursor-pointer disabled:cursor-not-allowed"
                  />
                  <span>
                    {opt.label}
                    {opt.isNeutral && (
                      <span className="text-[9px] opacity-65 ml-1">
                        {t('mestre.stageLayout.neutralOptionSuffix')}
                      </span>
                    )}
                    {opt.disabled && (
                      <span className="text-[9px] opacity-75 ml-1" aria-hidden="true">
                        🔒
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>

          {hasLockedOptions && (
            <span className="text-[9.5px] italic text-cordel-master-dark/70">
              🔒 {t('mestre.stageLayout.roleLockedHint')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
