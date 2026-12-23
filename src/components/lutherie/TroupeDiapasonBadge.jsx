import React, { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import { ECOSYSTEM_APPS_REGISTRY, getEcosystemUrl } from '../../constants/ecosystemUrls';
import { launchCrossApp } from '../../utils/crossAppAuth';
import { formatDiapasonBadgeLabel, sanitizePitchHz } from '../../utils/pitchHzContract';
import { useTranslation } from '../LanguageContext';

const SHOW_AFINADOR = ECOSYSTEM_APPS_REGISTRY.afinador?.enabled !== false;

/**
 * Timbre Cordel temps réel du diapason Cloud (`batuqueTuning.referencePitchHz`).
 * Respecte strictement la règle « Zéro Bloc Vide » : retourne `null` si aucun document n'existe.
 * @param {{ groupId?: string }} props
 */
export default function TroupeDiapasonBadge({ groupId }) {
  const { locale, t } = useTranslation();
  const cleanGroupId = String(groupId || '').trim().toLowerCase();
  const [pitchHz, setPitchHz] = useState(null);

  useEffect(() => {
    if (!cleanGroupId) {
      setPitchHz(null);
      return undefined;
    }
    const ref = doc(db, 'groups', cleanGroupId, 'config', 'batuqueTuning');
    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          setPitchHz(null);
          return;
        }
        const raw = snap.data()?.referencePitchHz;
        setPitchHz(raw !== undefined && raw !== null && Number.isFinite(Number(raw)) ? sanitizePitchHz(raw) : null);
      },
      () => {
        setPitchHz(null);
      }
    );
    return () => unsubscribe();
  }, [cleanGroupId]);

  if (pitchHz === null) return null;

  const label = formatDiapasonBadgeLabel(pitchHz, locale);
  const badgeTitle = t('inventory.troupeDiapasonBadgeTitle');
  const afinadorUrl = getEcosystemUrl('afinador');

  if (!SHOW_AFINADOR) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-black tracking-wide bg-cordel-bg text-encre-noire border border-encre-noire rounded-[4px_6px_3px_5px] shadow-[1.5px_1.5px_0px_0px_#181716]"
        title={badgeTitle}
      >
        {label}
      </span>
    );
  }

  return (
    <a
      href={afinadorUrl}
      onClick={(e) => {
        e.preventDefault();
        launchCrossApp(afinadorUrl, { appLabel: 'Afinador' });
      }}
      title={`${badgeTitle} — ${t('inventory.openInAfinadorTitle')}`}
      className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-black tracking-wide bg-cordel-bg hover:bg-amber-50 text-encre-noire border border-encre-noire rounded-[4px_6px_3px_5px] shadow-[1.5px_1.5px_0px_0px_#181716] transition-all cursor-pointer"
    >
      <span>{label}</span>
      <span className="text-[9px] text-cordel-wood" aria-hidden="true">↗</span>
    </a>
  );
}
