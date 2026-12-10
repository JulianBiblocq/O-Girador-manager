import React, { useState, useEffect } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import { useTranslation } from '../LanguageContext';

/**
 * Tableau de bord compact des résultats du membre aux défis Roda Quiz (< 115 lignes).
 * Données lues en temps réel depuis 'users/{userId}/parcours/{groupId}.gameStats'.
 * Rappelle discrètement que les salons multijoueurs se lancent depuis le bouton vert « En ligne ».
 */
export default function RodaQuizStatsBanner({ profileData }) {
  const { t } = useTranslation();
  const userId = profileData?.uid || profileData?.id;
  const groupId = profileData?.groupId;

  const [stats, setStats] = useState({ played: 0, wins: 0, podiums: 0 });
  const [loadedKey, setLoadedKey] = useState(null);
  const currentKey = userId && groupId ? `${userId}::${groupId}` : null;
  const loading = Boolean(currentKey && loadedKey !== currentKey);

  useEffect(() => {
    if (!currentKey) return undefined;

    const parcoursRef = doc(db, 'users', userId, 'parcours', groupId);
    const unsubscribe = onSnapshot(parcoursRef, (snapshot) => {
      setLoadedKey(currentKey);
      if (snapshot.exists()) {
        const gs = snapshot.data()?.gameStats || {};
        setStats({
          played: Number(gs.played) || 0,
          wins: Number(gs.wins) || 0,
          podiums: Number(gs.podiums) || 0
        });
      } else {
        setStats({ played: 0, wins: 0, podiums: 0 });
      }
    }, (err) => {
      console.warn('[RodaQuizStatsBanner] Erreur de lecture des stats :', err);
      setLoadedKey(currentKey);
    });

    return () => unsubscribe();
  }, [currentKey, userId, groupId]);

  const played = stats.played;
  const wins = stats.wins;
  const podiumPct = played > 0 ? Math.round((stats.podiums / played) * 100) : 0;

  return (
    <div className="w-full p-3 px-4 bg-[#fdfaf2] border-2 border-encre-noire rounded-[8px_12px_6px_10px] shadow-[2px_3px_0px_0px_#181716] flex flex-col gap-2 text-encre-noire select-none">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xl">🏆</span>
          <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-cordel-wood">
            {t('pedagogyQuiz.rodaQuizStatsTitle') || t('pedagogy.progress.resultatsRodaQuizDefis')}
          </h3>
        </div>

        {loading ? (
          <span className="text-xs font-bold text-cordel-master-dark/60 italic animate-pulse">
            {t('pedagogy.progress.chargementDeTesResultats')}
          </span>
        ) : played === 0 ? (
          <p className="text-xs font-bold text-cordel-master-dark/80 italic">
            {t('pedagogyQuiz.rodaQuizNoGamesYet') || t('pedagogy.progress.aucunePartieDisputeePourL')}
          </p>
        ) : (
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 px-3 py-1 bg-white border border-encre-noire/40 rounded-[5px_7px_5px_6px] shadow-2xs">
              <span className="text-xs">🎮</span>
              <span className="text-xs font-bold text-cordel-master-dark/80">
                {t('pedagogyQuiz.rodaQuizGamesPlayed') || t('pedagogy.progress.partiesJouees')} :
              </span>
              <span className="text-xs font-black text-encre-noire">{played}</span>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1 bg-white border border-encre-noire/40 rounded-[5px_7px_5px_6px] shadow-2xs">
              <span className="text-xs">🥇</span>
              <span className="text-xs font-bold text-cordel-master-dark/80">
                {t('pedagogyQuiz.rodaQuizWins') || t('pedagogy.progress.victoires')} :
              </span>
              <span className="text-xs font-black text-[var(--color-cordel-vert)]">{wins}</span>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1 bg-white border border-encre-noire/40 rounded-[5px_7px_5px_6px] shadow-2xs">
              <span className="text-xs">⚡</span>
              <span className="text-xs font-bold text-cordel-master-dark/80">
                {t('pedagogyQuiz.rodaQuizPodiumPresence') || t('pedagogy.progress.presenceSurLePodium')} :
              </span>
              <span className="text-xs font-black text-[var(--color-cordel-ocre)]">{podiumPct} %</span>
            </div>
          </div>
        )}
      </div>

      {!loading && played > 0 && (
        <p className="text-[11px] font-bold text-cordel-master-dark/75 border-t border-dashed border-encre-noire/15 pt-1.5">
          🟢 {t('pedagogy.rodaQuizLiveOnlineHint')}
        </p>
      )}
    </div>
  );
}
