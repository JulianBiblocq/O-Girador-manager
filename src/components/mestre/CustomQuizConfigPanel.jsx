/**
 * Panneau Mestre d'ajout / suppression de questions libres (customQuestions) (< 105 lignes utiles).
 * Supporte les 3 collections vivantes (repertoire, song, fiche) et nettoie quizOverrides via deleteField().
 */
import React from 'react';
import { doc, updateDoc, arrayUnion, arrayRemove, deleteField } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelCard from '../CordelCard';
import CustomQuizQuestionForm from './CustomQuizQuestionForm';
import { useTranslation } from '../LanguageContext';
import { buildDeterministicQuizQuestionId } from '../../utils/quizOverrideKeyHelper';

export default function CustomQuizConfigPanel({
  groupId,
  selectedItem,
  itemType,
  customQuestions = [],
  onUpdateMetadata
}) {
  const { t } = useTranslation();

  if (!selectedItem) {
    return (
      <div className="text-center p-8 bg-[#fdfaf2] border-2 border-dashed border-encre-noire/20 rounded opacity-60">
        <p className="text-sm font-bold">{t('mestre.pedagogy.selectItemToConfigureNotice')}</p>
      </div>
    );
  }

  const getTargetDocRef = () => (
    itemType === 'repertoire'
      ? doc(db, 'associations', groupId, 'repertoire', selectedItem.id)
      : doc(db, 'documents', selectedItem.id)
  );

  const handleAddQuestion = async (newQ, detId) => {
    const category = itemType === 'song' ? 'toada' : (itemType === 'fiche' ? 'culture' : 'repertoire');
    const resolvedId = detId || buildDeterministicQuizQuestionId({
      sourceId: selectedItem.id,
      category,
      targetField: newQ.targetField || 'custom'
    });
    const isFieldOverride = newQ.targetField && newQ.targetField !== 'custom';
    try {
      const updates = { customQuestions: arrayUnion(newQ) };
      if (isFieldOverride) updates[`quizOverrides.${resolvedId}`] = newQ;
      await updateDoc(getTargetDocRef(), updates);
      onUpdateMetadata(selectedItem.id, 'addQuestion', newQ);
    } catch (err) {
      console.error('[CustomQuizConfigPanel] Erreur ajout question :', err);
    }
  };

  const handleRemoveQuestion = async (question) => {
    try {
      const updates = { customQuestions: arrayRemove(question) };
      const overrideKey = question?.deterministicId || question?.id;
      if (overrideKey) updates[`quizOverrides.${overrideKey}`] = deleteField();
      await updateDoc(getTargetDocRef(), updates);
      onUpdateMetadata(selectedItem.id, 'removeQuestion', question);
    } catch (err) {
      console.error('[CustomQuizConfigPanel] Erreur suppression question :', err);
    }
  };

  return (
    <CordelCard variant="default" className="p-5 flex flex-col gap-5 w-full bg-[#fdfaf2]">
      <div className="flex flex-col gap-3">
        <span className="text-[10px] font-black uppercase tracking-widest text-cordel-master-dark/70">
          {t('mestre.pedagogy.activeQuestionsForColon')} {selectedItem.titre || selectedItem.name || selectedItem.id}
        </span>

        {!(customQuestions?.length > 0) ? (
          <div className="text-center p-5 bg-white border border-dashed border-encre-noire/20 rounded">
            <p className="text-xs font-medium opacity-60">{t('mestre.pedagogy.noCustomQuestionsNotice')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {customQuestions.map((q) => (
              <div key={q.id} className="flex flex-col p-3 bg-white border-2 border-encre-noire/15 rounded shadow-sm relative">
                <span className="text-xs font-bold text-encre-noire mb-1 pr-6">{q.texte}</span>
                <span className="text-[10px] text-[var(--color-cordel-vert)] font-bold">✓ {q.bonneReponse}</span>
                <div className="flex flex-wrap gap-1 mt-1">
                  {q.mauvaisesReponses?.map((mr, i) => (
                    <span key={i} className="text-[9px] bg-neutral-100 text-encre-noire/60 px-1.5 py-0.5 rounded line-through">
                      {mr}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => handleRemoveQuestion(q)}
                  className="absolute top-2 right-2 text-cordel-master-dark/40 hover:text-cordel-rouge font-black px-2 cursor-pointer"
                  title={t('mestre.pedagogy.deleteQuestionTitle')}
                  type="button"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <CustomQuizQuestionForm
        selectedItem={selectedItem}
        itemType={itemType}
        onSubmitQuestion={handleAddQuestion}
      />
    </CordelCard>
  );
}
