/**
 * ReadReceiptBadge.jsx
 * Composant d'accusé de lecture visuel avec style Cordel :
 * - Côté lecteur : double coche discrète façon xylogravure indiquant la validation de lecture.
 * - Côté auteur / bureau : compteur interactif « ✓✓ Lu par X membres » avec volet Cordel détaillé
 *   listant les lecteurs (horodatés « Lu le 20 mai à 14:32 ») et les non-lecteurs.
 */

import React, { useState } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import XiloAvatar from '../XiloAvatar';
import { formatReadReceiptDate, getReadReceiptStats } from '../../services/readReceiptService';
import { useTranslation } from '../LanguageContext';

export default function ReadReceiptBadge({
  lectures = {},
  luPar = [],
  currentUserId,
  authorId,
  isAuthorOrBureau = false,
  allMembers = [],
  title = '',
  compact = false
}) {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState('read'); // 'read' | 'unread'

  const isCurrentUserAuthor = currentUserId && authorId && currentUserId === authorId;
  const isReadByCurrentUser = Boolean(
    currentUserId && (
      (lectures && lectures[currentUserId]) ||
      (Array.isArray(luPar) && luPar.includes(currentUserId))
    )
  );

  const { readCount: rawReadCount, readers, unreadMembers } = getReadReceiptStats(lectures, allMembers, authorId);
  const readCount = Math.max(rawReadCount, Array.isArray(luPar) ? luPar.filter(id => id !== authorId).length : 0);

  // Si l'utilisateur n'est ni auteur ni membre du bureau, on n'affiche que la double coche discrète du lecteur
  if (!isCurrentUserAuthor && !isAuthorOrBureau) {
    if (compact) {
      return (
        <span
          className={`inline-flex items-center gap-0.5 text-[9.5px] font-black select-none px-1.5 py-0.5 rounded border border-encre-noire/20 bg-cordel-bg-light/80 ${
            isReadByCurrentUser ? 'text-[var(--color-cordel-vert)]' : 'text-neutral-500 opacity-75'
          }`}
          title={
            isReadByCurrentUser
              ? (formatReadReceiptDate(lectures?.[currentUserId]?.luLe) || "Lu par vous")
              : t('lot9Ui.readReceiptUnreadTitle')
          }
        >
          <span>{isReadByCurrentUser ? '✓✓' : '✓'}</span>
          {readCount > 0 && <span>{readCount}</span>}
        </span>
      );
    }
    if (!isReadByCurrentUser) {
      return (
        <span 
          className="inline-flex items-center text-[9px] font-bold text-neutral-400 select-none opacity-60"
          title={t('lot9Ui.readReceiptUnreadTitle')}
        >
          ✓
        </span>
      );
    }
    return (
      <span 
        className="inline-flex items-center text-[10px] font-extrabold text-[var(--color-cordel-vert)] select-none tracking-tighter"
        title={formatReadReceiptDate(lectures[currentUserId]?.luLe) || t('lot9Ui.readReceiptReadByYou')}
      >
        ✓✓
      </span>
    );
  }

  // Côté auteur / organisateur / bureau : compteur cliquable et volet Cordel
  return (
    <div className="relative inline-flex items-center" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setShowModal(true);
        }}
        className="text-[9.5px] font-black text-cordel-wood hover:text-cordel-master-dark flex items-center gap-1 cursor-pointer bg-cordel-bg-light/85 hover:bg-white px-1.5 py-0.5 rounded border border-dashed border-cordel-master-dark/35 transition-all select-none shadow-[1px_1px_0px_0px_rgba(24,23,22,0.12)]"
        title={t('lot9Ui.readReceiptSeeReadersTitle')}
      >
        <span className={`font-black tracking-tighter ${readCount > 0 ? 'text-[var(--color-cordel-vert)]' : 'text-neutral-400'}`}>
          ✓✓
        </span>
        <span>
          {compact
            ? readCount
            : readCount === 0 
              ? t('lot9Ui.readReceiptZero')
              : readCount === 1 
                ? t('lot9Ui.readReceiptOne')
                : t('lot9Ui.readReceiptMany', { count: readCount })}
        </span>
      </button>

      {/* Modale / Volet Cordel listant les lecteurs et les non-lecteurs */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs select-none">
          <CordelCard
            variant="default"
            useExtremeBorder={true}
            className="w-full max-w-md bg-cordel-bg border-2 border-encre-noire shadow-[4px_4px_0px_0px_#181716] p-4 flex flex-col gap-3 text-left animate-in fade-in zoom-in duration-150"
          >
            {/* En-tête */}
            <div className="flex justify-between items-center border-b-2 border-dashed border-cordel-master-dark/25 pb-2">
              <div className="flex items-center gap-2">
                <span className="text-base">📋</span>
                <h3 className="font-extrabold text-xs uppercase tracking-wider text-cordel-wood">
                  {title || t('lot9Ui.readReceiptSeeReadersTitle')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-xs font-black text-encre-noire hover:text-cordel-wood px-1.5 py-0.5 rounded cursor-pointer"
                title={t('common.close')}
              >
                ✕
              </button>
            </div>

            {/* Onglets : Ont lu (X) vs Pas encore lu (Y) */}
            <div className="flex gap-1 border-b border-dashed border-cordel-master-dark/20 pb-1">
              <button
                type="button"
                onClick={() => setActiveTab('read')}
                className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded transition-all cursor-pointer ${
                  activeTab === 'read'
                    ? 'bg-[var(--color-cordel-vert)] text-white shadow-xs'
                    : 'text-cordel-master-dark/70 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                {t('lot9Ui.readReceiptTabRead', { count: readers.length })}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('unread')}
                className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded transition-all cursor-pointer ${
                  activeTab === 'unread'
                    ? 'bg-[var(--theme-primary)] text-white shadow-xs'
                    : 'text-cordel-master-dark/70 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
              >
                {t('lot9Ui.readReceiptTabUnread', { count: unreadMembers.length })}
              </button>
            </div>

            {/* Corps du volet */}
            <div className="max-h-64 overflow-y-auto pr-1 flex flex-col gap-1.5">
              {activeTab === 'read' ? (
                readers.length === 0 ? (
                  <div className="py-8 text-center text-xs opacity-60 font-semibold italic">
                    {t('lot9Ui.readReceiptNoneYet')}
                  </div>
                ) : (
                  readers.map((reader) => (
                    <div
                      key={reader.userId}
                      className="p-2 bg-cordel-bg-light rounded border border-dashed border-encre-noire/15 flex items-center justify-between gap-2 shadow-[1px_1px_0px_0px_rgba(0,0,0,0.06)]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <XiloAvatar src={reader.photoURL} name={reader.nom} size={26} />
                        <span className="text-xs font-bold text-encre-noire truncate">
                          {reader.nom}
                        </span>
                      </div>
                      <span className="text-[9px] font-bold text-[var(--color-cordel-vert)] whitespace-nowrap bg-emerald-50 dark:bg-emerald-950/30 px-1.5 py-0.5 rounded border border-emerald-600/25">
                        {formatReadReceiptDate(reader.luLe)}
                      </span>
                    </div>
                  ))
                )
              ) : (
                unreadMembers.length === 0 ? (
                  <div className="py-8 text-center text-xs font-bold text-[var(--color-cordel-vert)]">
                    {t('lot9Ui.readReceiptAllRead')}
                  </div>
                ) : (
                  unreadMembers.map((member) => (
                    <div
                      key={member.userId}
                      className="p-2 bg-cordel-bg-light/60 rounded border border-dashed border-encre-noire/15 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <XiloAvatar src={member.photoURL} name={member.nom} size={26} />
                        <span className="text-xs font-semibold text-encre-noire/80 truncate">
                          {member.nom}
                        </span>
                      </div>
                      <span className="text-[8.5px] font-bold text-[var(--color-cordel-ocre)] bg-amber-50 dark:bg-amber-950/30 px-1.5 py-0.5 rounded border border-amber-600/25">
                        {t('lot9Ui.readReceiptPending')}
                      </span>
                    </div>
                  ))
                )
              )}
            </div>

            {/* Pied de volet */}
            <div className="flex justify-end pt-2 border-t border-dashed border-cordel-master-dark/20">
              <CordelButton
                type="button"
                variant="default"
                onClick={() => setShowModal(false)}
                className="text-xs px-3 py-1 font-bold"
              >
                {t('common.close')}
              </CordelButton>
            </div>
          </CordelCard>
        </div>
      )}
    </div>
  );
}
