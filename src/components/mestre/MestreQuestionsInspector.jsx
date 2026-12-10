/**
 * Inspecteur vivant des questions générées + surcharges quizOverrides & questions perso (< 145 lignes utiles).
 * Volet 2 de l'onglet « Pédagogie > Défis » côté Mestre.
 */
import React, { useState, useMemo } from 'react';
import { updateDoc, deleteField } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelCard from '../CordelCard';
import QuizQuestionOverrideCard from './QuizQuestionOverrideCard';
import CustomQuizConfigPanel from './CustomQuizConfigPanel';
import { createScopedTranslator } from '../../utils/quizPreviewTranslator';
import { resolveInspectorDocRef, buildInspectorPreviewQuestions } from '../../utils/mestreInspectorHelper';
import { useTranslation } from '../LanguageContext';

export default function MestreQuestionsInspector({
  groupId,
  repertoirePieces = [],
  songs = [],
  cultureFiches = [],
  sequencerRhythms = [],
  dancadorSteps = [],
  dancadorChoreos = [],
  mestreSignals = [],
  qcmGlobalConfig = {},
  quizConfig = {},
  quizDistractors = {},
  onPatchLocalItem
}) {
  const { t, locale } = useTranslation();
  const [sourceType, setSourceType] = useState('repertoire');
  const [selectedId, setSelectedId] = useState('');
  const [previewLang, setPreviewLang] = useState(locale === 'pt' ? 'pt' : 'fr');

  const currentList = sourceType === 'repertoire'
    ? repertoirePieces
    : (sourceType === 'song' ? songs : cultureFiches);

  const selectedItem = useMemo(
    () => currentList.find((it) => it.id === selectedId) || currentList[0] || null,
    [currentList, selectedId]
  );

  const previewT = useMemo(() => createScopedTranslator(previewLang), [previewLang]);

  const generatedQuestions = useMemo(
    () => buildInspectorPreviewQuestions({
      sourceType, selectedItem, quizConfig, sequencerRhythms, songs, cultureFiches,
      mestreSignals, dancadorChoreos, dancadorSteps, quizDistractors, qcmGlobalConfig, previewT
    }),
    [sourceType, selectedItem, quizConfig, sequencerRhythms, songs, cultureFiches, mestreSignals, dancadorChoreos, dancadorSteps, quizDistractors, qcmGlobalConfig, previewT]
  );

  const handleSaveOverride = async (question, overridePayload) => {
    if (!selectedItem || !groupId) return;
    const key = question.deterministicId || question.id;
    await updateDoc(resolveInspectorDocRef(db, groupId, sourceType, selectedItem.id), { [`quizOverrides.${key}`]: overridePayload });
    onPatchLocalItem(sourceType, selectedItem.id, (prev) => ({
      ...prev,
      quizOverrides: { ...(prev.quizOverrides || {}), [key]: overridePayload }
    }));
  };

  const handleResetOverride = async (question) => {
    if (!selectedItem || !groupId) return;
    const key = question.deterministicId || question.id;
    await updateDoc(resolveInspectorDocRef(db, groupId, sourceType, selectedItem.id), { [`quizOverrides.${key}`]: deleteField() });
    onPatchLocalItem(sourceType, selectedItem.id, (prev) => {
      const nextOv = { ...(prev.quizOverrides || {}) };
      delete nextOv[key];
      delete nextOv[question.id];
      return { ...prev, quizOverrides: nextOv };
    });
  };

  const handleUpdateCustomMeta = (itemId, action, payload) => {
    onPatchLocalItem(sourceType, itemId, (prev) => {
      const currentQs = prev.customQuestions || [];
      if (action === 'addQuestion') return { ...prev, customQuestions: [...currentQs, payload] };
      if (action === 'removeQuestion') {
        const nextOv = { ...(prev.quizOverrides || {}) };
        if (payload?.deterministicId) delete nextOv[payload.deterministicId];
        if (payload?.id) delete nextOv[payload.id];
        return { ...prev, customQuestions: currentQs.filter((q) => q.id !== payload.id), quizOverrides: nextOv };
      }
      return prev;
    });
  };

  const sourceTabs = [
    { id: 'repertoire', icon: '🎼', label: t('mestre.pedagogy.inspectorSourceRepertoire'), count: repertoirePieces.length },
    { id: 'song', icon: '🗣️', label: t('mestre.pedagogy.inspectorSourceSongs'), count: songs.length },
    { id: 'fiche', icon: '📖', label: t('mestre.pedagogy.inspectorSourceCulture'), count: cultureFiches.length }
  ];

  return (
    <div className="flex flex-col gap-5">
      <CordelCard variant="default" className="p-4 flex flex-col gap-4 bg-[#fdfaf2]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-dashed border-cordel-wood/30 pb-3">
          <div className="flex flex-wrap gap-2">
            {sourceTabs.map((tab) => (
              <button key={tab.id} type="button" onClick={() => { setSourceType(tab.id); setSelectedId(''); }} className={`px-3 py-1.5 rounded text-xs font-black uppercase tracking-wider border-2 cursor-pointer transition-all ${sourceType === tab.id ? 'bg-cordel-wood text-white border-encre-noire' : 'bg-white text-encre-noire/70 border-encre-noire/20 hover:border-cordel-wood'}`}>
                {tab.icon} {tab.label} ({tab.count})
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 bg-white p-1 rounded border border-encre-noire/20">
            <span className="text-[10px] font-black uppercase text-encre-noire/60 px-1.5">{t('mestre.pedagogy.previewLangLabel')}</span>
            {['fr', 'pt'].map((lng) => (
              <button key={lng} type="button" onClick={() => setPreviewLang(lng)} className={`px-2 py-0.5 rounded text-[10px] font-black uppercase cursor-pointer ${previewLang === lng ? 'bg-cordel-wood text-white' : 'text-encre-noire/70 hover:bg-stone-100'}`}>
                {lng === 'pt' ? 'PT-BR' : 'FR'}
              </button>
            ))}
          </div>
        </div>

        {currentList.length === 0 ? (
          <p className="text-xs font-bold text-encre-noire/60 py-4 text-center">{t('mestre.pedagogy.inspectorEmptySource')}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black uppercase tracking-widest text-cordel-wood">{t('mestre.pedagogy.inspectorSelectItemLabel')}</label>
            <select value={selectedItem?.id || ''} onChange={(e) => setSelectedId(e.target.value)} className="w-full p-2.5 bg-white border-2 border-encre-noire/30 rounded text-xs font-bold cursor-pointer">
              {currentList.map((item) => <option key={item.id} value={item.id}>{item.titre || item.name || item.id}</option>)}
            </select>
          </div>
        )}
      </CordelCard>

      {selectedItem && (
        <>
          <CordelCard variant="default" className="p-4 flex flex-col gap-3 bg-[#fdfaf2]">
            <h3 className="text-xs font-black uppercase tracking-widest text-cordel-wood border-b border-dashed border-cordel-wood/30 pb-2">
              🔍 {t('mestre.pedagogy.inspectorGeneratedTitle', { count: generatedQuestions.length })}
            </h3>
            {generatedQuestions.length === 0 ? (
              <p className="text-xs text-encre-noire/60 italic py-2">{t('mestre.pedagogy.inspectorNoAutoQuestions')}</p>
            ) : (
              <div className="flex flex-col gap-3">
                {generatedQuestions.map((q) => {
                  const ovMap = selectedItem.quizOverrides || {};
                  const isOv = Boolean(ovMap[q.deterministicId] || ovMap[q.id]);
                  return (
                    <QuizQuestionOverrideCard key={`${selectedItem.id}_${previewLang}_${q.deterministicId || q.id}`} question={q} isOverridden={isOv} onSaveOverride={handleSaveOverride} onResetOverride={handleResetOverride} />
                  );
                })}
              </div>
            )}
          </CordelCard>
          <CustomQuizConfigPanel groupId={groupId} selectedItem={selectedItem} itemType={sourceType} customQuestions={selectedItem.customQuestions || []} onUpdateMetadata={handleUpdateCustomMeta} />
        </>
      )}
    </div>
  );
}
