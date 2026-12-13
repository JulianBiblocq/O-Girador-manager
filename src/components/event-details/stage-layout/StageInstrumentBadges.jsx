import React from 'react';
import { useTranslation } from '../../LanguageContext';
import { useInstrumentColor } from '../../../hooks/useInstrumentColor';
import { resolveSectionBadgeIcon } from '../../../utils/associationSectionsHelper';
import { computeDynamicStagePupitreStats } from './stageSpecialtyStatsUtils';

/**
 * En-tête dynamique des compteurs d'équilibre par pupitre sur le Plan de scène.
 * Compte automatiquement tous les pupitres réellement placés (multi-univers),
 * avec détail compact des abréviations de sous-rôles si attribués et couleurs configurées.
 *
 * @param {object} props
 * @param {object} props.activePlacements Placements actifs sur la scène
 * @param {Array} props.presentMembers Membres et invités présents
 * @param {Record<string, object>} [props.specialtiesMap={}] Carte des spécialités par pupitre
 * @param {string[]} [props.associationPupitres=[]] Ordre configuré des pupitres de l'association
 * @param {string} [props.groupId] Identifiant du groupe pour la palette de couleurs
 * @param {Function} [props.getColorForInstrument] Fonction couleur déjà résolue par le parent
 */
export default function StageInstrumentBadges({
  activePlacements,
  presentMembers,
  specialtiesMap = {},
  associationPupitres = [],
  groupId,
  getColorForInstrument: externalGetColor
}) {
  const { t } = useTranslation();
  const { getColorForInstrument: hookGetColor } = useInstrumentColor(externalGetColor ? null : groupId);
  const getColor = externalGetColor || hookGetColor;

  const stats = computeDynamicStagePupitreStats({
    activePlacements,
    presentMembers,
    specialtiesMap,
    associationPupitres
  });

  if (stats.pupitres.length === 0 && stats.danceCount === 0) {
    return null;
  }

  return (
    <div className="w-full flex flex-wrap justify-center items-center gap-1.5 mb-2.5 select-none">
      {stats.pupitres.map((item) => {
        const solidColor = getColor(item.pupitreName, 'solid');
        const pastelColor = getColor(item.pupitreName, 'pastel');
        const icon = resolveSectionBadgeIcon(item.pupitreName);

        return (
          <div
            key={item.pupitreKey}
            title={t('mestre.stageLayout.pupitreBadgeTooltip', {
              pupitre: item.pupitreName,
              count: item.total
            })}
            className="text-[9px] sm:text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider shadow-sm flex items-center gap-1.5 border"
            style={{
              backgroundColor: pastelColor,
              borderColor: solidColor,
              color: solidColor
            }}
          >
            <span aria-hidden="true">{icon}</span>
            <span className="font-extrabold">{item.compactLabel}</span>
          </div>
        );
      })}

      {stats.danceCount > 0 && (
        <div
          title={t('mestre.stageLayout.danceBadgeTooltip', { count: stats.danceCount })}
          className="text-[9px] sm:text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider shadow-sm flex items-center gap-1.5 border"
          style={{
            backgroundColor: getColor(t('mestre.stageLayout.danceLabel'), 'pastel'),
            borderColor: getColor(t('mestre.stageLayout.danceLabel'), 'solid'),
            color: getColor(t('mestre.stageLayout.danceLabel'), 'solid')
          }}
        >
          <span aria-hidden="true">{resolveSectionBadgeIcon('Danse')}</span>
          <span className="font-extrabold">
            {t('mestre.stageLayout.danceBadgeLabel', { count: stats.danceCount })}
          </span>
        </div>
      )}
    </div>
  );
}
