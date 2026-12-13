/**
 * Pilotage centralisé « Pédagogie > Défis » côté Mestre (< 130 lignes utiles).
 * Organisé en 4 volets 100 % câblés :
 * 1. 🎛️ Cartes & Réglages  |  2. 🔍 Questions & Aperçu  |  3. 🚦 Signaux du Mestre  |  4. 🎭 Banque de leurres
 */
import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';
import { useTerminologyContext } from '../TerminologyContext';
import { useMestreDefisConfigData } from '../../hooks/useMestreDefisConfigData';
import MestreQuizConfigManager from '../pedagogy/MestreQuizConfigManager';
import MestreQuestionsInspector from './MestreQuestionsInspector';
import MestreSignalsManager from '../pedagogy/MestreSignalsManager';
import QuizDistractorManager from '../pedagogy/QuizDistractorManager';
import SoloQuizModal from '../pedagogy/SoloQuizModal';
import AutoEvalQuizContainer from '../student/AutoEvalQuizContainer';
import { canAccessPedagogyOrMestreClient } from '../../utils/mestriaPedagogyAccessUtils';

export default function MestreAutoEvalConfig({
  profileData,
  isEmbedded,
  permissionsMatrice = null,
  effectiveUserTags = [],
  tagsDisponibles = [],
  breakGlassActive = false
}) {
  const { t } = useTranslation();
  const { hasDanceSection } = useTerminologyContext();
  const groupId = profileData?.groupId;
  const isAuthorized = canAccessPedagogyOrMestreClient({
    profileData,
    permissionsMatrice,
    effectiveUserTags,
    tagsDisponibles,
    targetGroupId: groupId,
    tabId: 'mestre-pedagogy-qcm',
    breakGlassActive
  });

  const [activeSection, setActiveSection] = useState('cartes_reglages');
  const [previewTheme, setPreviewTheme] = useState(null);
  const [previewProgress, setPreviewProgress] = useState(null);

  const {
    loading,
    repertoirePieces,
    songs,
    cultureFiches,
    sequencerRhythms,
    dancadorSteps,
    dancadorChoreos,
    mestreSignals,
    enabledModules,
    setEnabledModules,
    quizConfig,
    setQuizConfig,
    qcmGlobalConfig,
    setQcmGlobalConfig,
    quizDistractors,
    patchLocalItem
  } = useMestreDefisConfigData({ groupId, isAuthorized });

  if (!isAuthorized) {
    return <div className="p-8 text-center">{t('mestre.pedagogy.accessDenied')}</div>;
  }

  const sections = [
    { id: 'cartes_reglages', icon: '🎛️', label: t('mestre.pedagogy.tabCardsAndSettings') },
    { id: 'inspecteur', icon: '🔍', label: t('mestre.pedagogy.tabQuestionsInspector') },
    { id: 'signaux', icon: '🚦', label: t('mestre.pedagogy.mestreSignalsTab') },
    { id: 'leurres', icon: '🎭', label: t('mestre.pedagogy.distractorsBankTab') }
  ];

  const previewModalTitle = previewTheme === 'culture'
    ? t('pedagogy.cardCultureQuizTitle')
    : t('pedagogy.cardSongsTitle');

  return (
    <div className="flex flex-col gap-6 w-full max-w-none text-left select-none py-4 force-light-theme relative">
      {!isEmbedded && (
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-2">
          <div>
            <h1 className="text-3xl md:text-4xl font-heading tracking-widest text-cordel-wood uppercase">
              {t('mestre.pedagogy.autoEvalHeading')}
            </h1>
            <p className="text-xs md:text-sm text-cordel-master-dark opacity-80 max-w-2xl mt-2">
              {t('mestre.pedagogy.autoEvalSubtitle')}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <div className="w-full lg:w-1/4 flex flex-col gap-2">
          {sections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id)}
              className={`text-left px-4 py-3 text-xs font-extrabold uppercase tracking-widest rounded transition-all border-2 cursor-pointer ${
                activeSection === sec.id
                  ? 'border-cordel-wood bg-cordel-wood text-white shadow-[2px_2px_0px_0px_#181716] scale-105 z-10'
                  : 'border-transparent text-cordel-master-dark/60 hover:bg-black/5 hover:text-cordel-wood'
              }`}
            >
              <span className="mr-2">{sec.icon}</span>{sec.label}
            </button>
          ))}
        </div>

        <div className="w-full lg:w-3/4 flex flex-col gap-6">
          {loading ? (
            <div className="text-center p-12 opacity-50 animate-pulse font-black uppercase text-xs">
              {t('mestre.pedagogy.loadingConfigs')}
            </div>
          ) : (
            <>
              {activeSection === 'cartes_reglages' && (
                <MestreQuizConfigManager
                  groupId={groupId}
                  enabledModules={enabledModules}
                  quizConfig={quizConfig}
                  qcmGlobalConfig={qcmGlobalConfig}
                  onUpdateEnabledModules={setEnabledModules}
                  onUpdateQuizConfig={setQuizConfig}
                  onUpdateQcmGlobalConfig={setQcmGlobalConfig}
                  onTestQuiz={(theme) => { setPreviewProgress(null); setPreviewTheme(theme); }}
                />
              )}

              {activeSection === 'inspecteur' && (
                <MestreQuestionsInspector
                  groupId={groupId}
                  repertoirePieces={repertoirePieces}
                  songs={songs}
                  cultureFiches={cultureFiches}
                  sequencerRhythms={sequencerRhythms}
                  dancadorSteps={hasDanceSection ? dancadorSteps : []}
                  dancadorChoreos={hasDanceSection ? dancadorChoreos : []}
                  mestreSignals={mestreSignals}
                  qcmGlobalConfig={qcmGlobalConfig}
                  quizConfig={quizConfig}
                  quizDistractors={quizDistractors}
                  onPatchLocalItem={patchLocalItem}
                />
              )}

              {activeSection === 'signaux' && <MestreSignalsManager profileData={profileData} groupId={groupId} />}
              {activeSection === 'leurres' && <QuizDistractorManager profileData={profileData} />}
            </>
          )}
        </div>
      </div>

      <SoloQuizModal
        isOpen={Boolean(previewTheme)}
        onClose={() => { setPreviewTheme(null); setPreviewProgress(null); }}
        icon={previewTheme === 'culture' ? '📖' : '🗣️'}
        title={`${t('mestre.pedagogy.previewModalPrefix')} — ${previewModalTitle}`}
        progress={previewProgress}
      >
        {previewTheme && (
          <AutoEvalQuizContainer
            profileData={profileData}
            allSongs={songs}
            allSheets={cultureFiches}
            initialTheme={previewTheme}
            qcmGlobalConfig={qcmGlobalConfig}
            dancadorSteps={hasDanceSection ? dancadorSteps : []}
            inModal
            isPreviewMode
            onProgressChange={setPreviewProgress}
            onExit={() => { setPreviewTheme(null); setPreviewProgress(null); }}
          />
        )}
      </SoloQuizModal>
    </div>
  );
}
