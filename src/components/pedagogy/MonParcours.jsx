/**
 * Écran unique « Défis » de l'Espace Membre (<= 115 lignes utiles).
 * Résout le répertoire vivant une seule fois via useRepertoireCatalog (Sequenciador, Varal, Cantador, Dançador, Signaux)
 * et le transmet directement au plateau de défis solo sans double écoute Firestore.
 */

import React, { useState, useEffect, useMemo } from 'react';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { isBlockedByOnboardingSas } from '../../utils/mestriaPedagogyAccessUtils';
import { XiloCompass } from '../XiloIcons';
import AtelierEntrainement from './AtelierEntrainement';
import RodaQuizStatsBanner from './RodaQuizStatsBanner';
import { useRepertoireCatalog } from '../../hooks/useRepertoireCatalog';
import { useDancadorSteps } from '../../hooks/useDancadorData';
import { isDefisEnLigneEnabled } from '../../utils/gameUtils';
import { useTranslation } from '../LanguageContext';
import { useTerminologyContext } from '../TerminologyContext';

export default function MonParcours({ profileData, sequenceurUrl, enabledModules = {} }) {
  const { t } = useTranslation();
  const { hasDanceSection } = useTerminologyContext();
  const groupId = profileData?.groupId;
  const userId = profileData?.uid || profileData?.id;
  const isSasBlocked = isBlockedByOnboardingSas(profileData);
  const activeGroupId = isSasBlocked ? null : groupId;

  const [qcmGlobalConfig, setQcmGlobalConfig] = useState({});
  const [quizConfig, setQuizConfig] = useState({});
  const [quizDistractors, setQuizDistractors] = useState({});
  const [evaluations, setEvaluations] = useState({});

  // Résolution unique du répertoire vivant (Sequenciador, Varal, Cantador, Dançador, Signes du Mestre)
  const {
    pieces,
    rhythms,
    toadasList,
    cultureDocsList,
    choreographies,
    mestreSignals
  } = useRepertoireCatalog({ groupId: activeGroupId, mode: 'member', onlySeason: false });

  const { steps: dancadorSteps } = useDancadorSteps(activeGroupId);

  const songs = useMemo(
    () => (toadasList || []).filter((d) => !d.isHidden && !d.excludeFromPedagogy),
    [toadasList]
  );

  const educationalSheets = useMemo(
    () => (cultureDocsList || []).filter((d) => !d.isHidden && !d.excludeFromPedagogy),
    [cultureDocsList]
  );

  const rhythmsJsonData = useMemo(() => {
    const map = {};
    (rhythms || []).forEach((r) => {
      if (r.parsedData) map[r.id] = r.parsedData;
    });
    return map;
  }, [rhythms]);

  useEffect(() => {
    const hasAuthUid = Boolean(userId || auth?.currentUser?.uid) || isDemoMode();
    if (!activeGroupId || !hasAuthUid) return undefined;
    let isMounted = true;

    getDoc(doc(db, 'associations', activeGroupId))
      .then((snap) => {
        if (!isMounted || !snap.exists()) return;
        const data = snap.data();
        if (data.qcmGlobalConfig) setQcmGlobalConfig(data.qcmGlobalConfig);
        if (data.quizConfig) setQuizConfig(data.quizConfig);
        if (data.quizDistractors) setQuizDistractors(data.quizDistractors);
      })
      .catch(() => {});

    let unsubEval = null;
    if (userId) {
      const parcoursRef = doc(db, 'users', userId, 'parcours', activeGroupId);
      unsubEval = onSnapshot(parcoursRef, (docSnap) => {
        if (docSnap.exists()) setEvaluations(docSnap.data().evaluations || {});
      }, () => {});
    }

    return () => {
      isMounted = false;
      if (unsubEval) unsubEval();
    };
  }, [activeGroupId, userId]);

  if (isSasBlocked) {
    return (
      <div className="p-8 text-center text-xs font-black uppercase text-cordel-wood">
        {t('mestre.pedagogy.accessDenied')}
      </div>
    );
  }

  const showLiveStatsBanner = isDefisEnLigneEnabled(enabledModules, profileData);

  return (
    <div className="flex flex-col gap-6 text-left select-none w-full max-w-none py-2 md:py-4 force-light-theme">
      <div className="flex flex-col items-center gap-2 mb-1">
        <h1 className="text-3xl md:text-4xl font-heading tracking-widest text-cordel-wood uppercase flex items-center gap-3">
          <XiloCompass size={36} /> {t('pedagogy.myJourneyTitle')}
        </h1>
        <p className="text-xs md:text-sm text-cordel-master-dark opacity-80 text-center max-w-2xl">
          {t('pedagogy.myJourneySubtitle')}
        </p>
      </div>

      {showLiveStatsBanner && (
        <div data-tour="mon-parcours-stats">
          <RodaQuizStatsBanner profileData={profileData} />
        </div>
      )}

      <div data-tour="mon-parcours-content">
        <AtelierEntrainement
          profileData={profileData}
          songs={songs}
          educationalSheets={educationalSheets}
          rhythms={rhythms}
          rhythmsJsonData={rhythmsJsonData}
          repertoire={pieces}
          piecesResolved
          mestreSignals={mestreSignals}
          choreographies={hasDanceSection ? choreographies : []}
          dancadorSteps={hasDanceSection ? dancadorSteps : []}
          evaluations={evaluations}
          sequenceurUrl={sequenceurUrl}
          qcmGlobalConfig={qcmGlobalConfig}
          quizConfig={quizConfig}
          quizDistractors={quizDistractors}
          enabledModules={enabledModules}
        />
      </div>
    </div>
  );
}
