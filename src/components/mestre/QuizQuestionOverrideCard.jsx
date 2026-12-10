/**
 * Carte d'inspection et de surcharge inline d'une question générée (< 130 lignes utiles).
 * Affiche l'énoncé (avec rendu des balises <strong>), blason ou motif éventuel, bonne réponse, leurres,
 * et permet de personnaliser (quizOverrides) ou rétablir l'original (deleteField).
 */
import React, { useState } from 'react';
import SeloAxeStamp from '../SeloAxeStamp';
import PatternVisualizer from '../pedagogy/PatternVisualizer';
import { useTranslation } from '../LanguageContext';

export default function QuizQuestionOverrideCard({
  question,
  isOverridden = false,
  onSaveOverride,
  onResetOverride
}) {
  const { t } = useTranslation();
  const choices = Array.isArray(question.choices) ? question.choices : [];
  const correctChoice = choices.find((c) => c.isCorrect);
  const wrongChoices = choices.filter((c) => !c.isCorrect);
  const initialText = question.questionText || question.prompt || '';
  const initialCorrect = correctChoice?.text || question.correctAnswer || '';

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [questionText, setQuestionText] = useState(initialText);
  const [bonneReponse, setBonneReponse] = useState(initialCorrect);
  const [bad1, setBad1] = useState(wrongChoices[0]?.text || '');
  const [bad2, setBad2] = useState(wrongChoices[1]?.text || '');
  const [bad3, setBad3] = useState(wrongChoices[2]?.text || '');

  const handleOpenEdit = () => {
    setQuestionText(initialText);
    setBonneReponse(initialCorrect);
    setBad1(wrongChoices[0]?.text || '');
    setBad2(wrongChoices[1]?.text || '');
    setBad3(wrongChoices[2]?.text || '');
    setEditing(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!questionText.trim() || !bonneReponse.trim() || !bad1.trim()) return;
    setSaving(true);
    try {
      await onSaveOverride(question, {
        questionText: questionText.trim(),
        texte: questionText.trim(),
        bonneReponse: bonneReponse.trim(),
        mauvaisesReponses: [bad1.trim(), bad2.trim(), bad3.trim()].filter(Boolean),
        isOverridden: true
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      await onResetOverride(question);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`p-3.5 rounded-lg border-2 flex flex-col gap-2.5 bg-white ${isOverridden ? 'border-[var(--color-cordel-ocre)] shadow-xs' : 'border-encre-noire/15'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {question.instruction && (
            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-stone-100 text-cordel-wood border border-cordel-wood/20">
              {question.instruction}
            </span>
          )}
          {isOverridden && (
            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-[var(--color-cordel-ocre)]/15 text-[var(--color-cordel-ocre)] border border-[var(--color-cordel-ocre)]/30">
              ✏️ {t('mestre.pedagogy.overriddenBadge')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {!editing && (
            <button
              type="button"
              onClick={handleOpenEdit}
              className="text-[10px] font-black uppercase px-2 py-1 rounded bg-[#fdfaf2] border border-encre-noire/25 text-encre-noire hover:border-cordel-wood cursor-pointer"
            >
              ✏️ {t('mestre.pedagogy.btnCustomizeQuestion')}
            </button>
          )}
          {isOverridden && (
            <button
              type="button"
              disabled={saving}
              onClick={handleReset}
              className="text-[10px] font-black uppercase px-2 py-1 rounded bg-white border border-cordel-rouge/40 text-cordel-rouge hover:bg-cordel-rouge/10 cursor-pointer"
            >
              ↺ {t('mestre.pedagogy.btnResetOriginal')}
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 bg-[#fdfaf2] p-3 rounded border border-encre-noire/15">
          <input type="text" value={questionText} onChange={(e) => setQuestionText(e.target.value)} placeholder={t('mestre.pedagogy.questionPlaceholder')} className="p-2 border border-encre-noire/30 rounded text-xs font-bold bg-white" required />
          <input type="text" value={bonneReponse} onChange={(e) => setBonneReponse(e.target.value)} placeholder={t('mestre.pedagogy.correctAnswerPlaceholder')} className="p-2 border border-[var(--color-cordel-vert)]/50 rounded text-xs font-bold text-[var(--color-cordel-vert)] bg-white" required />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input type="text" value={bad1} onChange={(e) => setBad1(e.target.value)} placeholder={t('mestre.pedagogy.distractor1Placeholder')} className="p-2 border border-encre-noire/20 rounded text-xs bg-white" required />
            <input type="text" value={bad2} onChange={(e) => setBad2(e.target.value)} placeholder={t('mestre.pedagogy.distractor2Placeholder')} className="p-2 border border-encre-noire/20 rounded text-xs bg-white" />
            <input type="text" value={bad3} onChange={(e) => setBad3(e.target.value)} placeholder={t('mestre.pedagogy.distractor3Placeholder')} className="p-2 border border-encre-noire/20 rounded text-xs bg-white" />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setEditing(false)} className="px-3 py-1 text-[10px] font-black uppercase border border-encre-noire/25 rounded bg-white cursor-pointer">{t('common.cancel')}</button>
            <button type="submit" disabled={saving} className="px-3 py-1 text-[10px] font-black uppercase rounded bg-[var(--color-cordel-vert)] text-white cursor-pointer">{saving ? '...' : t('pedagogy.progress.enregistrer')}</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-bold text-encre-noire leading-relaxed">{initialText}</p>
          {question.visualElement?.type === 'orixaBadge' && (
            <div className="py-1"><SeloAxeStamp size="sm" stampKey={question.visualElement.stampKey} couleurs={question.visualElement.couleurs} /></div>
          )}
          {correctChoice?.visualElement?.type === 'pattern' && (
            <div className="py-1"><PatternVisualizer pattern={correctChoice.visualElement.patternData} compact /></div>
          )}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="px-2 py-0.5 rounded bg-[var(--color-cordel-vert)]/10 text-[var(--color-cordel-vert)] font-black border border-[var(--color-cordel-vert)]/30">✓ {initialCorrect}</span>
            {wrongChoices.map((w, idx) => (
              <span key={idx} className="px-2 py-0.5 rounded bg-stone-100 text-encre-noire/65 font-medium line-through">{w.text}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
