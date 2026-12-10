/**
 * Constructeur pur des lots de questions par thème pour AutoEvalQuizContainer (<= 140 lignes).
 * Respecte strictement qcmGlobalConfig (askRythme, askNacao, askTraduction, askLexique)
 * et fonctionne indépendamment de la présence de chants pour les thèmes Traduction, Culture et Danse.
 */

import { generateQuizFromSong, generateQuizFromSheet, generateQuizFromDancador } from './quizGenerator.js';
import { generateTranslationQuiz } from './translationQuizEngine.js';

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

/** Résout les drapeaux effectifs de qcmGlobalConfig (true par défaut si non configuré). */
export function resolveQcmFlags(qcmGlobalConfig = null) {
  const cfg = qcmGlobalConfig && typeof qcmGlobalConfig === 'object' ? qcmGlobalConfig : {};
  return {
    askRythme: cfg.askRythme !== false,
    askNacao: cfg.askNacao !== false,
    askTraduction: cfg.askTraduction !== false,
    askLexique: cfg.askLexique !== false
  };
}

/**
 * Construit le lot mélangé de questions pour un thème d'auto-évaluation donné.
 */
export function buildAutoEvalThemeQuestions({
  theme,
  specificToadaId = null,
  targetCount = 10,
  difficulty = 'medium',
  globalConfig = {},
  qcmGlobalConfig = null,
  customDistractors = {},
  allSongs = [],
  allSheets = [],
  dancadorSteps = [],
  preGeneratedQuestions = null,
  t = null
}) {
  const songs = Array.isArray(allSongs) ? allSongs : [];
  const sheets = Array.isArray(allSheets) ? allSheets : [];
  const steps = Array.isArray(dancadorSteps) ? dancadorSteps : [];
  const flags = resolveQcmFlags(qcmGlobalConfig);
  const songConfig = {
    askRythme: flags.askRythme,
    askNacao: flags.askNacao,
    askLexique: flags.askLexique,
    difficulty,
    customDistractors,
    t
  };

  let generated = [];

  if (theme === 'daily_revision' && Array.isArray(preGeneratedQuestions)) {
    generated = [...preGeneratedQuestions];
  } else if (theme === 'traduction') {
    if (flags.askTraduction) {
      generated = generateTranslationQuiz({
        count: targetCount,
        direction: 'MIXED',
        difficulty,
        customDistractors,
        songs,
        sheets
      });
    }
  } else if (theme === 'toadas') {
    if (specificToadaId) {
      const song = songs.find((s) => s.id === specificToadaId);
      if (song) {
        generated = generateQuizFromSong(song, songs, sheets, songConfig).map((q) => ({
          ...q,
          toadaId: specificToadaId
        }));
      }
    } else {
      for (const song of shuffle(songs)) {
        if (generated.length >= targetCount) break;
        const songQs = generateQuizFromSong(song, songs, sheets, songConfig);
        generated.push(...songQs.map((item) => ({ ...item, toadaId: song.id })));
      }
    }
  } else if (theme === 'culture' || theme === 'atelier') {
    const filteredSheets = sheets.filter((s) => {
      if (theme === 'culture') {
        return s.categorie?.toLowerCase() === 'culture' || s.type === 'culture_fiche';
      }
      return s.categorie?.toLowerCase() === theme.toLowerCase();
    });
    for (const sheet of shuffle(filteredSheets)) {
      if (generated.length >= targetCount) break;
      const sheetQs = generateQuizFromSheet(sheet, sheets, songs, { difficulty, customDistractors, t });
      generated.push(...sheetQs);
    }
  } else if (theme === 'danse') {
    generated = generateQuizFromDancador(steps, { questionCount: targetCount, t });
  } else if (theme === 'MIX') {
    const themesCfg = globalConfig?.themes || {};
    if (themesCfg.danse !== false && steps.length > 0) {
      generated.push(...generateQuizFromDancador(steps, { questionCount: 3, t }));
    }
    if (themesCfg.traduction !== false && flags.askTraduction) {
      generated.push(...generateTranslationQuiz({
        count: targetCount,
        direction: 'MIXED',
        difficulty,
        customDistractors,
        songs,
        sheets
      }));
    }
    if (themesCfg.toadas !== false && songs.length > 0) {
      for (const song of shuffle(songs).slice(0, 3)) {
        const songQs = generateQuizFromSong(song, songs, sheets, songConfig);
        generated.push(...songQs.map((item) => ({ ...item, toadaId: song.id })));
      }
    }
    if (themesCfg.culture !== false || themesCfg.atelier !== false) {
      const validSheets = sheets.filter((s) => {
        if (themesCfg.culture !== false && (s.categorie?.toLowerCase() === 'culture' || s.type === 'culture_fiche')) {
          return true;
        }
        return Boolean(themesCfg.atelier !== false && s.categorie?.toLowerCase() === 'atelier');
      });
      for (const sheet of shuffle(validSheets).slice(0, 3)) {
        generated.push(...generateQuizFromSheet(sheet, sheets, songs, { difficulty, customDistractors, t }));
      }
    }
  }

  return shuffle(generated).slice(0, targetCount);
}
