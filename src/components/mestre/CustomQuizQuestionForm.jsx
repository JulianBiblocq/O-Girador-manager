/**
 * Formulaire d'ajout de question personnalisée ou surcharge ciblée pour le Mestre (< 90 lignes utiles).
 * 100 % bilingue FR / PT-BR, sans générateur statique trompeur.
 */
import React, { useState } from 'react';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';
import { buildDeterministicQuizQuestionId } from '../../utils/quizOverrideKeyHelper';

export default function CustomQuizQuestionForm({ selectedItem, itemType, onSubmitQuestion }) {
  const { t } = useTranslation();
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionCorrect, setNewQuestionCorrect] = useState('');
  const [newQuestionBad1, setNewQuestionBad1] = useState('');
  const [newQuestionBad2, setNewQuestionBad2] = useState('');
  const [newQuestionBad3, setNewQuestionBad3] = useState('');
  const [targetField, setTargetField] = useState('custom');
  const [showValidation, setShowValidation] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newQuestionText.trim() || !newQuestionCorrect.trim() || !newQuestionBad1.trim()) return;
    const category = itemType === 'song' ? 'toada' : (itemType === 'fiche' ? 'culture' : 'repertoire');
    const detId = buildDeterministicQuizQuestionId({
      sourceId: selectedItem?.id,
      category,
      questionType: targetField,
      targetField: targetField === 'custom' ? `custom_${Date.now()}` : targetField
    });
    const newQ = {
      id: detId,
      deterministicId: detId,
      targetField,
      texte: newQuestionText.trim(),
      questionText: newQuestionText.trim(),
      bonneReponse: newQuestionCorrect.trim(),
      mauvaisesReponses: [newQuestionBad1.trim(), newQuestionBad2.trim(), newQuestionBad3.trim()].filter(Boolean)
    };
    await onSubmitQuestion(newQ, detId);
    setNewQuestionText('');
    setNewQuestionCorrect('');
    setNewQuestionBad1('');
    setNewQuestionBad2('');
    setNewQuestionBad3('');
    setShowValidation(true);
    setTimeout(() => setShowValidation(false), 3000);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 bg-white p-4 rounded border-2 border-encre-noire/10 relative">
      {showValidation && (
        <div className="absolute -top-3 right-4 bg-[var(--color-cordel-vert)] text-white text-[10px] font-bold px-3 py-1 rounded shadow-md animate-fadeIn z-10">
          {t('mestre.pedagogy.questionAddedToast')}
        </div>
      )}
      <div className="flex justify-between items-center mb-1 gap-2 flex-wrap">
        <span className="text-[10px] font-black uppercase tracking-widest text-cordel-wood">
          {t('mestre.pedagogy.newQuestionHeading')}
        </span>
        <select
          value={targetField}
          onChange={(e) => setTargetField(e.target.value)}
          className="p-1 border border-encre-noire/25 rounded text-[10px] font-bold bg-[#fdfaf2]"
        >
          <option value="custom">{t('mestre.pedagogy.targetFieldCustom')}</option>
          <option value="sticks">{t('mestre.pedagogy.targetFieldSticks')}</option>
          <option value="refrain">{t('mestre.pedagogy.targetFieldRefrain')}</option>
          <option value="rythme">{t('mestre.pedagogy.targetFieldRythme')}</option>
          <option value="nacao">{t('mestre.pedagogy.targetFieldNacao')}</option>
          <option value="orixa">{t('mestre.pedagogy.targetFieldOrixa')}</option>
        </select>
      </div>

      <input type="text" value={newQuestionText} onChange={(e) => setNewQuestionText(e.target.value)} placeholder={t('mestre.pedagogy.questionPlaceholder')} className="p-2 border-2 border-encre-noire/30 rounded text-xs font-bold" required />
      <input type="text" value={newQuestionCorrect} onChange={(e) => setNewQuestionCorrect(e.target.value)} placeholder={t('mestre.pedagogy.correctAnswerPlaceholder')} className="p-2 border-2 border-[#2d6a4f]/50 bg-[var(--color-cordel-vert)]/5 rounded text-xs font-bold text-[var(--color-cordel-vert)]" required />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input type="text" value={newQuestionBad1} onChange={(e) => setNewQuestionBad1(e.target.value)} placeholder={t('mestre.pedagogy.distractor1Placeholder')} className="p-2 border-2 border-encre-noire/20 rounded text-xs font-medium" required />
        <input type="text" value={newQuestionBad2} onChange={(e) => setNewQuestionBad2(e.target.value)} placeholder={t('mestre.pedagogy.distractor2Placeholder')} className="p-2 border-2 border-encre-noire/20 rounded text-xs font-medium" />
        <input type="text" value={newQuestionBad3} onChange={(e) => setNewQuestionBad3(e.target.value)} placeholder={t('mestre.pedagogy.distractor3Placeholder')} className="p-2 border-2 border-encre-noire/20 rounded text-xs font-medium" />
      </div>
      <CordelButton variant="primary" type="submit" disabled={!newQuestionText.trim() || !newQuestionCorrect.trim() || !newQuestionBad1.trim()} className="text-[10px] self-end mt-1">
        {t('mestre.pedagogy.addToQuizBtn')}
      </CordelButton>
    </form>
  );
}
