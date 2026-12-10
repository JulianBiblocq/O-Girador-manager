import React, { useEffect, useRef, useMemo } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { formatThemeTitle } from '../../utils/gameUtils';
import {
  buildGameStatsSessionKey,
  persistMatchGameStats
} from '../../utils/gameStatsPersistence';
import { useTranslation } from '../LanguageContext';

const MEDALS = ['🥇', '🥈', '🥉', '🏅'];

function getCoopHarmonyLevel(ratio, t) {
  if (ratio >= 0.9) return { label: t('rodaQuiz.harmonyGold'), icon: '🥇', desc: t('rodaQuiz.harmonyGoldDesc') };
  if (ratio >= 0.7) return { label: t('rodaQuiz.harmonySilver'), icon: '🥈', desc: t('rodaQuiz.harmonySilverDesc') };
  if (ratio >= 0.5) return { label: t('rodaQuiz.harmonyBronze'), icon: '🥉', desc: t('rodaQuiz.harmonyBronzeDesc') };
  return { label: t('rodaQuiz.harmonyLearning'), icon: '🥁', desc: t('rodaQuiz.harmonyLearningDesc') };
}

/**
 * Vue de Célébration Finale (Podium Roda Quiz ou Harmonie Collective Cadavre Exquis).
 * Persiste les statistiques dans 'users/{uid}/parcours/{groupId}.gameStats'.
 */
export default function GamePodiumView({
  roomData,
  currentUserId,
  isHost,
  profileData,
  onClose,
  onRestartLobby
}) {
  const { t } = useTranslation();
  const savedStatsKeyRef = useRef(null);
  const groupId = profileData?.groupId || roomData?.groupId;
  const theme = roomData?.theme;
  const isCoop = theme === 'cadavre_exquis';

  const players = useMemo(() => roomData?.players || {}, [roomData?.players]);
  const teamScore = Number(roomData?.teamScore) || 0;
  const totalRounds = Number(roomData?.totalRounds) || 1;
  const maxAxé = totalRounds * 1000;
  const coopRatio = maxAxé > 0 ? (teamScore / maxAxé) : 0;
  const harmony = getCoopHarmonyLevel(coopRatio, t);

  const rankedPlayers = useMemo(() => {
    return Object.entries(players)
      .map(([uid, p]) => ({ uid, ...p, score: Number(p.score) || 0 }))
      .sort((a, b) => b.score - a.score);
  }, [players]);

  // Sauvegarde idempotente des statistiques dans Mon Parcours (objet imbriqué gameStats)
  useEffect(() => {
    if (!currentUserId || !groupId || !roomData?.id) return;
    if (!isCoop && rankedPlayers.length === 0) return;
    const statsSessionKey = buildGameStatsSessionKey(roomData);
    if (savedStatsKeyRef.current === statsSessionKey) return;
    savedStatsKeyRef.current = statsSessionKey;

    persistMatchGameStats({
      currentUserId,
      groupId,
      roomData,
      isCoop,
      coopRatio,
      rankedPlayers
    });
  }, [currentUserId, groupId, roomData, isCoop, coopRatio, rankedPlayers]);

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-xs select-none animate-fade-in">
      <div className="relative w-full max-w-md z-10 max-h-[92vh] flex flex-col">
        <CordelCard variant="default" useExtremeBorder={true} className="p-5 text-center flex flex-col overflow-y-auto scrollbar-thin">
          {/* Célébration Collective Coopérative */}
          {isCoop ? (
            <div className="flex flex-col gap-3">
              <span className="text-4xl block animate-bounce">{harmony.icon}</span>
              <div>
                <h3 className="text-base font-black uppercase tracking-wider text-cordel-wood">
                  {harmony.label}
                </h3>
                <p className="text-xs text-cordel-master-dark/75 font-semibold mt-0.5">
                  {harmony.desc}
                </p>
              </div>

              {/* Jauge d'Axé collective */}
              <div className="p-3 bg-cordel-vert/10 border-2 border-cordel-vert rounded-[6px_9px_7px_8px] text-center my-1">
                <span className="text-[10px] font-mono font-bold text-cordel-master-dark uppercase block">
                  Harmonie de la Troupe
                </span>
                <span className="text-xl font-black font-mono text-cordel-vert block mt-0.5">
                  {teamScore} / {maxAxé} pts d'Axé ({Math.round(coopRatio * 100)}%)
                </span>
                <div className="w-full bg-cordel-vert/20 h-2 rounded-full overflow-hidden mt-2">
                  <div className="bg-cordel-vert h-full transition-all duration-700" style={{ width: `${Math.min(100, Math.round(coopRatio * 100))}%` }} />
                </div>
              </div>

              {/* Liste solidaire des camarades */}
              <div className="flex flex-wrap justify-center gap-2 my-1">
                {Object.entries(players).map(([uid, p]) => (
                  <div key={uid} className="flex items-center gap-1.5 px-2.5 py-1 bg-white border border-cordel-master-dark/30 rounded-full shadow-xs">
                    <span className="text-xs">🥁</span>
                    <span className="text-xs font-bold text-encre-noire">{p.name || 'Camarade'}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Podium Compétitif Roda Quiz */
            <div className="flex flex-col gap-2">
              <span className="text-4xl block mb-1">🏆</span>
              <h3 className="text-base font-black uppercase tracking-wider text-cordel-wood">
                Podium {formatThemeTitle(theme)}
              </h3>
              <div className="flex flex-col gap-2 my-2">
                {rankedPlayers.map((player, index) => (
                  <div
                    key={player.uid}
                    className={`p-2.5 rounded-[6px_9px_7px_8px] border-2 flex items-center justify-between ${
                      index === 0 ? 'border-amber-400 bg-amber-50' : player.uid === currentUserId ? 'border-cordel-wood bg-cordel-wood/10' : 'border-encre-noire/30 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{MEDALS[index] || '🏅'}</span>
                      <span className="text-xs font-black text-encre-noire truncate max-w-[140px]">{player.name}</span>
                    </div>
                    <span className="font-mono text-xs font-black text-encre-noire">{player.score} pts</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Boutons d'actions */}
          <div className="mt-4 pt-3 border-t border-dashed border-cordel-master-dark/20 flex gap-2 justify-between">
            <CordelButton variant="ocre" onClick={onClose} className="flex-1 py-1.5 text-xs font-bold uppercase">
              🚪 Quitter
            </CordelButton>
            {isHost && (
              <CordelButton variant="primary" onClick={onRestartLobby} className="flex-1 py-1.5 text-xs font-black uppercase !bg-[var(--color-cordel-vert)] !text-white">
                🔄 Revanche
              </CordelButton>
            )}
          </div>
        </CordelCard>
      </div>
    </div>
  );
}
