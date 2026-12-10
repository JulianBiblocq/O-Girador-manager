import React, { useState, useMemo } from 'react';
import EventRepertoireItemCard from './EventRepertoireItemCard';
import EventRepertoireBrowseDrawer from './EventRepertoireBrowseDrawer';
import { useGroupRepertoirePieces } from '../../hooks/useGroupRepertoirePieces';
import { buildNormalizedSetlistItem, isSameSetlistPiece } from '../../utils/setlistItemNormalizer';
import { extractPieceDisplayTitle } from '../../utils/repertoirePreviewHelpers';
import { useTranslation } from '../LanguageContext';

const getDisciplineBadges = (item) => {
  const badges = [];
  const hasPercu = Boolean(
    item?.sequenceurId ||
    item?.sequenceurType ||
    item?.sequenceurFileUrl ||
    item?.jsonUrl ||
    item?.tracks ||
    (Array.isArray(item?.sinaisDoMestre) && item.sinaisDoMestre.length > 0) ||
    (Array.isArray(item?.signalIds) && item.signalIds.length > 0)
  );
  const hasChant = Boolean(item?.toadaDocId || item?.cantadorToadaId || item?.lyrics || item?.paroles);
  const hasDanse = Boolean(item?.dancadorChoreoId);
  const hasCulture = Boolean(
    item?.cultureDocId ||
    (Array.isArray(item?.cultureDocIds) && item.cultureDocIds.length > 0) ||
    item?.histoire
  );

  if (hasPercu) badges.push({ key: 'percu', label: 'Percussion', emoji: '🥁', cls: 'bg-emerald-50 text-emerald-900 border-emerald-300' });
  if (hasChant) badges.push({ key: 'chant', label: 'Toada/Chant', emoji: '🗣️', cls: 'bg-amber-50 text-amber-900 border-amber-300' });
  if (hasDanse) badges.push({ key: 'danse', label: 'Danse', emoji: '💃', cls: 'bg-pink-50 text-pink-900 border-pink-300' });
  if (hasCulture) badges.push({ key: 'culture', label: 'Culture', emoji: '📖', cls: 'bg-blue-50 text-blue-900 border-blue-300' });
  return badges;
};

/**
 * Sélecteur de morceaux du Répertoire pour la création et l'édition d'événements.
 * Gère l'ajout rapide, le tiroir de recherche, le réordonnancement et les notes d'intention.
 */
export default function EventRepertoireProgramSelector({
  formData,
  setFormData,
  groupId,
  disabled = false
}) {
  const { t } = useTranslation();
  const { activePieces, loading } = useGroupRepertoirePieces(groupId);
  const [showCheckboxes, setShowCheckboxes] = useState(false);
  const [selectedPieceToAdd, setSelectedPieceToAdd] = useState('');

  const currentSetlist = useMemo(
    () => (Array.isArray(formData.setlist) ? formData.setlist : []),
    [formData.setlist]
  );

  const selectedPieceIds = useMemo(
    () => new Set(currentSetlist.map((item) => item.pieceId || item.repertoireId || item.id).filter(Boolean)),
    [currentSetlist]
  );

  const availableToAdd = useMemo(
    () => activePieces.filter((p) => !selectedPieceIds.has(p.id)),
    [activePieces, selectedPieceIds]
  );

  const commitSetlist = (updated) => {
    const updatedPatterns = updated.map((s) => s.sequenceurId).filter(Boolean);
    setFormData((prev) => ({
      ...prev,
      setlist: updated,
      linkedPatterns: updatedPatterns
    }));
  };

  const handleAddPiece = (pieceId) => {
    if (!pieceId) return;
    const piece = activePieces.find((p) => p.id === pieceId);
    if (!piece) return;
    if (currentSetlist.some((item) => isSameSetlistPiece(item, piece.id))) {
      setSelectedPieceToAdd('');
      return;
    }
    commitSetlist([...currentSetlist, buildNormalizedSetlistItem(piece)]);
    setSelectedPieceToAdd('');
  };

  const handleRemovePiece = (targetId) => {
    commitSetlist(currentSetlist.filter((m) => !isSameSetlistPiece(m, targetId)));
  };

  const handleMovePiece = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= currentSetlist.length) return;
    const updated = [...currentSetlist];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);
    commitSetlist(updated);
  };

  const handleNoteChange = (targetId, noteText) => {
    const updated = currentSetlist.map((item) =>
      isSameSetlistPiece(item, targetId) ? { ...item, notes: noteText } : item
    );
    setFormData((prev) => ({ ...prev, setlist: updated }));
  };

  const untitledLabel = t('repertoire.untitledPiece') || 'Morceau sans titre';
  const prepLabel = t('agenda.pieceInPreparation') || 'En préparation';

  return (
    <div className="flex flex-col gap-2 pt-1 text-left">
      <div className="flex items-center justify-between">
        <label className="text-[9px] uppercase font-bold tracking-wider text-cordel-master-dark flex items-center gap-1.5">
          <span>📜</span>
          <span>{t('agenda.repertoirePiecesProgramTitle') || 'Morceaux du répertoire au programme'}</span>
        </label>
        <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-cordel-wood/10 text-cordel-wood">
          {t('agenda.countInProgram', { count: currentSetlist.length }) || `${currentSetlist.length} au programme`}
        </span>
      </div>

      {loading ? (
        <p className="text-xs text-cordel-wood animate-pulse">Chargement du répertoire...</p>
      ) : activePieces.length === 0 ? (
        <p className="text-xs italic text-encre-noire/60">Aucun morceau actif trouvé dans le Répertoire.</p>
      ) : (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-row items-center gap-2 w-full">
            <select
              value={selectedPieceToAdd}
              onChange={(e) => handleAddPiece(e.target.value)}
              disabled={disabled || availableToAdd.length === 0}
              className="theme-input text-xs font-bold py-1.5 bg-white flex-1 min-w-0 truncate cursor-pointer"
            >
              <option value="">
                {availableToAdd.length === 0 ? '✓ Tous les morceaux sont au programme' : (t('agenda.addPiecePlaceholder') || '+ Ajouter un morceau du répertoire...')}
              </option>
              {availableToAdd.map((p) => {
                const badgeEmojis = getDisciplineBadges(p).map((x) => x.emoji).join(' ');
                const icon = p.statutSaison === 'chantier' ? '🔨 ' : '📜 ';
                const chantierLabel = p.statutSaison === 'chantier' ? ` (${prepLabel})` : '';
                return (
                  <option key={p.id} value={p.id}>
                    {icon}{extractPieceDisplayTitle(p, untitledLabel)}{chantierLabel} {badgeEmojis ? `(${badgeEmojis})` : ''}
                  </option>
                );
              })}
            </select>

            <button
              type="button"
              onClick={() => setShowCheckboxes(!showCheckboxes)}
              title={showCheckboxes ? 'Fermer le classeur' : 'Parcourir le répertoire'}
              aria-label={showCheckboxes ? 'Fermer le classeur' : 'Parcourir le répertoire'}
              className="shrink-0 flex items-center justify-center px-3 py-2 sm:px-4 sm:py-2.5 rounded border border-[var(--color-cordel-encre,#181716)] bg-white text-sm font-bold uppercase hover:bg-neutral-50 shadow-[2px_2px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none cursor-pointer transition-colors"
            >
              <span className="text-base">{showCheckboxes ? '✕' : '📋'}</span>
              <span className="hidden sm:inline ml-1.5 tracking-wide">
                {showCheckboxes ? 'Fermer' : (t('agenda.btnBrowse') || 'Parcourir')}
              </span>
            </button>
          </div>

          {showCheckboxes && (
            <EventRepertoireBrowseDrawer
              activePieces={activePieces}
              selectedPieceIds={selectedPieceIds}
              getDisciplineBadges={getDisciplineBadges}
              disabled={disabled}
              onTogglePiece={(pieceId, isChecked) => (isChecked ? handleRemovePiece(pieceId) : handleAddPiece(pieceId))}
            />
          )}

          {currentSetlist.length > 0 && (
            <div className="space-y-2 pt-1">
              {currentSetlist.map((item, idx) => (
                <EventRepertoireItemCard
                  key={`${item.pieceId || item.id || 'piece'}_${idx}`}
                  index={idx}
                  total={currentSetlist.length}
                  item={item}
                  badges={getDisciplineBadges(item)}
                  disabled={disabled}
                  onMove={handleMovePiece}
                  onRemove={handleRemovePiece}
                  onNoteChange={handleNoteChange}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
