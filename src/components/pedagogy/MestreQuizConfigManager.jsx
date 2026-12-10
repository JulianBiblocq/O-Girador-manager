/**
 * Volet 1 « 🎛️ Cartes & Réglages » du pilotage des Défis côté Mestre (< 145 lignes utiles).
 * Contrôle les 5 familles de cartes réellement actives côté membre, la difficulté,
 * le nombre de questions, les 4 axes qcmGlobalConfig et le test réel en modale aperçu.
 */
import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { useTranslation } from '../LanguageContext';

export default function MestreQuizConfigManager({
  groupId,
  enabledModules = {},
  quizConfig = { difficulty: 'medium', questionCount: 10 },
  qcmGlobalConfig = { askRythme: true, askNacao: true, askTraduction: true, askLexique: true },
  onUpdateEnabledModules,
  onUpdateQuizConfig,
  onUpdateQcmGlobalConfig,
  onTestQuiz
}) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [previewTheme, setPreviewTheme] = useState('traduction');

  const cardToggles = [
    { key: 'monParcoursPieceChallenges', icon: '🎼', label: t('mestre.pedagogy.cardTogglePieceChallenges'), hint: t('mestre.pedagogy.cardTogglePieceChallengesHint') },
    { key: 'monParcoursChant', icon: '🗣️', label: t('pedagogy.cardSongsTitle'), hint: t('pedagogy.cardSongsDesc') },
    { key: 'monParcoursCulture', icon: '📖', label: t('pedagogy.cardCultureQuizTitle'), hint: t('pedagogy.cardCultureQuizDesc') },
    { key: 'monParcoursPercussion', icon: '🎧', label: t('pedagogy.cardBlindTestTitle'), hint: t('pedagogy.cardBlindTestDesc') },
    { key: 'monParcoursDanse', icon: '💃', label: t('pedagogy.cardDanceTitle'), hint: t('pedagogy.cardDanceDesc') }
  ];

  const axisToggles = [
    { key: 'askRythme', label: t('mestre.pedagogy.axisAskRythme') },
    { key: 'askNacao', label: t('mestre.pedagogy.axisAskNacao') },
    { key: 'askTraduction', label: t('mestre.pedagogy.axisAskTraduction') },
    { key: 'askLexique', label: t('mestre.pedagogy.axisAskLexique') }
  ];

  const handleToggleCard = async (key, value) => {
    const nextModules = { ...enabledModules, [key]: value };
    onUpdateEnabledModules?.(nextModules);
    if (!groupId) return;
    try {
      await updateDoc(doc(db, 'associations', groupId), { enabledModules: nextModules });
    } catch (err) {
      console.error('[MestreQuizConfigManager] Erreur bascule carte :', err);
    }
  };

  const handleSaveSettings = async () => {
    if (!groupId) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'associations', groupId), {
        quizConfig: { difficulty: quizConfig.difficulty || 'medium', questionCount: Number(quizConfig.questionCount) || 10 },
        qcmGlobalConfig
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } catch (err) {
      console.error('[MestreQuizConfigManager] Erreur sauvegarde réglages :', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <CordelCard variant="default" className="p-5 flex flex-col gap-3 bg-[#fdfaf2]">
        <h3 className="font-black text-sm uppercase tracking-wider text-cordel-wood border-b-2 border-dashed border-cordel-wood/30 pb-2">
          👁️ {t('mestre.pedagogy.tabsVisibilityHeading')}
        </h3>
        <p className="text-xs text-encre-noire/70">{t('mestre.pedagogy.tabsVisibilityDesc')}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {cardToggles.map((item) => {
            const checked = enabledModules[item.key] !== false;
            return (
              <label key={item.key} className={`flex items-start gap-3 cursor-pointer p-3 rounded border-2 transition-colors ${checked ? 'bg-white border-cordel-wood/40' : 'bg-neutral-50 border-encre-noire/10 opacity-70'}`}>
                <input type="checkbox" checked={checked} onChange={(e) => handleToggleCard(item.key, e.target.checked)} className="accent-cordel-wood w-4 h-4 mt-0.5 cursor-pointer" />
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-black text-encre-noire">{item.icon} {item.label}</span>
                  <span className="text-[10px] text-encre-noire/65 leading-snug">{item.hint}</span>
                </div>
              </label>
            );
          })}
        </div>
      </CordelCard>

      <CordelCard variant="default" className="p-5 flex flex-col gap-5 bg-[#fdfaf2]">
        <div>
          <h3 className="font-black text-sm uppercase tracking-wider text-cordel-wood border-b-2 border-dashed border-cordel-wood/30 pb-2">
            ⚙️ {t('pedagogy.progress.configurationGlobaleDesQcm')}
          </h3>
          <p className="text-xs text-encre-noire/70 mt-2">{t('pedagogy.progress.definissezIciQuelsThemesSeront')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black uppercase tracking-widest text-cordel-wood">{t('pedagogy.progress.difficulteParDefaut')}</label>
            <select value={quizConfig.difficulty || 'medium'} onChange={(e) => onUpdateQuizConfig?.({ ...quizConfig, difficulty: e.target.value })} className="w-full p-2 border-2 border-encre-noire/30 rounded text-xs font-bold bg-white">
              <option value="easy">{t('pedagogy.progress.debutantOptionsSimples')}</option>
              <option value="medium">{t('pedagogy.progress.confirmeOptionsMixtes')}</option>
              <option value="hard">{t('pedagogy.progress.expertPiegesSemantiques')}</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black uppercase tracking-widest text-cordel-wood">{t('pedagogy.progress.nombreDeQuestions')}</label>
            <select value={Number(quizConfig.questionCount) || 10} onChange={(e) => onUpdateQuizConfig?.({ ...quizConfig, questionCount: parseInt(e.target.value, 10) })} className="w-full p-2 border-2 border-encre-noire/30 rounded text-xs font-bold bg-white">
              <option value={5}>{t('pedagogy.progress.cinqQuestionsSessionRapide')}</option>
              <option value={10}>{t('pedagogy.progress.dixQuestionsStandard')}</option>
              <option value={15}>{t('pedagogy.progress.quinzeQuestionsDefiLong')}</option>
              <option value={20}>{t('mestre.pedagogy.vingtQuestionsDefiComplet')}</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-cordel-wood">{t('mestre.pedagogy.autoAxesHeading')}</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {axisToggles.map((ax) => {
              const checked = qcmGlobalConfig[ax.key] !== false;
              return (
                <label key={ax.key} className="flex items-center gap-2.5 cursor-pointer p-2.5 rounded border border-encre-noire/20 bg-white">
                  <input type="checkbox" checked={checked} onChange={(e) => onUpdateQcmGlobalConfig?.({ ...qcmGlobalConfig, [ax.key]: e.target.checked })} className="accent-cordel-wood w-4 h-4 cursor-pointer" />
                  <span className="text-xs font-bold text-encre-noire">{ax.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t-2 border-dashed border-cordel-master-dark/30">
          <div className="flex items-center gap-2 flex-wrap">
            <select value={previewTheme} onChange={(e) => setPreviewTheme(e.target.value)} className="p-2 border-2 border-encre-noire/25 rounded text-xs font-bold bg-white">
              <option value="traduction">🗣️ {t('pedagogy.cardSongsTitle')}</option>
              <option value="culture">📖 {t('pedagogy.cardCultureQuizTitle')}</option>
            </select>
            <CordelButton variant="secondary" onClick={() => onTestQuiz?.(previewTheme)} className="px-4 py-2 text-[10px] font-black uppercase">
              🎮 {t('pedagogy.progress.testerUneSessionQuiz')}
            </CordelButton>
          </div>
          <div className="flex items-center gap-2">
            {savedToast && <span className="text-[11px] font-black text-[var(--color-cordel-vert)]">✓ {t('mestre.pedagogy.settingsSavedToast')}</span>}
            <CordelButton variant="ocre" onClick={handleSaveSettings} disabled={saving} className="px-6 py-2 text-xs font-black uppercase tracking-widest">
              {saving ? t('pedagogy.progress.sauvegarde') : t('pedagogy.progress.enregistrer')}
            </CordelButton>
          </div>
        </div>
      </CordelCard>
    </div>
  );
}
