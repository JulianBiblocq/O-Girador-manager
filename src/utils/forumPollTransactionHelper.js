/**
 * Fonctions pures de mutation transactionnelle pour les sondages du Porte-Voix (`usePoll.js`).
 * Préserve strictement les structures Firestore (`reponses` multi-sondages et repli `thread.poll`).
 */

/**
 * Calcule la liste mise à jour des options après bascule du vote d'un utilisateur.
 *
 * @param {Array} options Options actuelles du sondage
 * @param {string} optionId Identifiant de l'option cliquée
 * @param {string} userId UID du votant
 * @param {boolean} isMultiple Autorise ou non le choix multiple
 * @returns {Array}
 */
export function togglePollOptionsVote(options, optionId, userId, isMultiple) {
  const currentOptions = Array.isArray(options) ? options : [];
  return currentOptions.map((opt) => {
    const currentVotes = Array.isArray(opt.votes) ? [...opt.votes] : [];
    const hasVotedThisOpt = currentVotes.includes(userId);

    if (isMultiple) {
      if (opt.id !== optionId) return opt;
      return {
        ...opt,
        votes: hasVotedThisOpt
          ? currentVotes.filter((uid) => uid !== userId)
          : [...currentVotes, userId]
      };
    }

    const cleanedVotes = currentVotes.filter((uid) => uid !== userId);
    if (opt.id === optionId) {
      return {
        ...opt,
        votes: hasVotedThisOpt ? cleanedVotes : [...cleanedVotes, userId]
      };
    }
    return { ...opt, votes: cleanedVotes };
  });
}

/**
 * Prépare la mise à jour Firestore d'un vote sur un sondage (dans `reponses` ou racine `poll`).
 *
 * @param {Object} data Données actuelles du document `forum/{threadId}`
 * @param {Object} params Paramètres du vote
 * @returns {Object|null} Patch Firestore à appliquer via `transaction.update`
 */
export function buildPollVotePatch(data, { pollId, optionId, userId, allowMultipleChoices }) {
  const reponses = Array.isArray(data.reponses) ? [...data.reponses] : [];
  const pollIndex = reponses.findIndex(
    (r) => r && (r.id === pollId || (r.type === 'poll' && r.question === pollId))
  );

  if (pollIndex !== -1) {
    const targetPoll = { ...reponses[pollIndex] };
    if (targetPoll.isClosed) {
      const err = new Error('POLL_CLOSED');
      err.code = 'POLL_CLOSED';
      throw err;
    }
    const isMultiple = Boolean(
      allowMultipleChoices !== undefined
        ? allowMultipleChoices
        : targetPoll.allowMultipleChoices || targetPoll.allowMultiple
    );
    targetPoll.options = togglePollOptionsVote(targetPoll.options, optionId, userId, isMultiple);
    reponses[pollIndex] = targetPoll;
    return { reponses };
  }

  if (data.poll) {
    const rootPoll = { ...data.poll };
    if (rootPoll.isClosed) {
      const err = new Error('POLL_CLOSED');
      err.code = 'POLL_CLOSED';
      throw err;
    }
    const isMultiple = Boolean(
      allowMultipleChoices !== undefined
        ? allowMultipleChoices
        : rootPoll.allowMultipleChoices || rootPoll.allowMultiple
    );
    rootPoll.options = togglePollOptionsVote(rootPoll.options, optionId, userId, isMultiple);
    return { poll: rootPoll };
  }

  return null;
}

/**
 * Prépare la mise à jour Firestore de l'édition d'un sondage (dans `reponses` ou racine `poll`).
 *
 * @param {Object} data Données actuelles du document `forum/{threadId}`
 * @param {Object} params Nouvelles propriétés du sondage
 * @returns {Object|null} Patch Firestore à appliquer via `transaction.update`
 */
export function buildPollEditPatch(data, { pollId, question, options, isClosed, allowMultipleChoices }) {
  const reponses = Array.isArray(data.reponses) ? [...data.reponses] : [];
  const pollIndex = reponses.findIndex(
    (r) => r && (r.id === pollId || (r.type === 'poll' && r.question === pollId))
  );
  const nowIso = new Date().toISOString();

  if (pollIndex !== -1) {
    const targetPoll = {
      ...reponses[pollIndex],
      question: question.trim(),
      options,
      isClosed: Boolean(isClosed),
      allowMultipleChoices: Boolean(allowMultipleChoices),
      allowMultiple: Boolean(allowMultipleChoices),
      dateDerniereModification: nowIso
    };
    reponses[pollIndex] = targetPoll;
    return { reponses };
  }

  if (data.poll) {
    return {
      poll: {
        ...data.poll,
        question: question.trim(),
        options,
        isClosed: Boolean(isClosed),
        allowMultipleChoices: Boolean(allowMultipleChoices),
        allowMultiple: Boolean(allowMultipleChoices),
        dateDerniereModification: nowIso
      }
    };
  }

  return null;
}

/**
 * Construit le document de message sondage à insérer dans `forum/{threadId}.reponses`.
 *
 * @param {Object} params Paramètres de création
 * @returns {Object} Entrée de réponse de type `'poll'`
 */
export function buildNewPollReplyEntry({
  question,
  validOptions,
  allowMultipleChoices,
  user,
  userId,
  effectiveProfile,
  memberFallback = 'Membre'
}) {
  const nowMs = Date.now();
  const fullName = `${effectiveProfile?.prenom || ''} ${effectiveProfile?.nom || ''}`.trim();
  return {
    id: `poll_${nowMs}_${Math.random().toString(36).substring(2, 7)}`,
    type: 'poll',
    auteurId: user?.uid || userId,
    auteurNom: fullName || user?.displayName || memberFallback,
    dateCreation: new Date().toISOString(),
    question: question.trim(),
    options: validOptions.map((label, idx) => ({
      id: `opt_${nowMs}_${idx}`,
      text: label.trim(),
      label: label.trim(),
      votes: []
    })),
    isClosed: false,
    allowMultipleChoices: Boolean(allowMultipleChoices),
    allowMultiple: Boolean(allowMultipleChoices)
  };
}
