import React from 'react';
import CordelCard from '../CordelCard';
import TerracottaMegaphoneIcon from '../TerracottaMegaphoneIcon';
import { isForbiddenMegaphone, stripForbiddenMegaphones } from '../../utils/sanitizeIcons';

/**
 * Ligne récursive d'administration d'un salon du Porte-Voix (réordonnancement, sous-dossier, édition, suppression).
 */
export default function ChannelManagerRow({
  channel,
  allChannels = [],
  level = 0,
  indexInSiblings = 0,
  totalSiblings = 1,
  saving = false,
  onMoveOrder,
  onOpenCreate,
  onOpenEdit,
  onDelete,
  t
}) {
  const childChannels = allChannels.filter((c) => c.parentId === channel.id);

  return (
    <>
      <CordelCard
        variant="default"
        useExtremeBorder={false}
        className={`p-3 bg-cordel-bg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left transition-all ${
          level > 0 ? 'ml-4 border-l-2 border-dashed border-cordel-wood/40 bg-white/40' : ''
        }`}
      >
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => onMoveOrder(channel, 'up')}
                disabled={indexInSiblings === 0 || saving}
                className="p-1 text-[10px] font-black text-cordel-wood hover:text-encre-noire disabled:opacity-30 cursor-pointer"
                title={t('commsUi.moveUp')}
              >
                ▲
              </button>
              <button
                type="button"
                onClick={() => onMoveOrder(channel, 'down')}
                disabled={indexInSiblings === totalSiblings - 1 || saving}
                className="p-1 text-[10px] font-black text-cordel-wood hover:text-encre-noire disabled:opacity-30 cursor-pointer"
                title={t('commsUi.moveDown')}
              >
                ▼
              </button>
            </div>

            <span className="text-xs font-black text-encre-noire flex items-center gap-1.5">
              {isForbiddenMegaphone(channel.icon) || isForbiddenMegaphone(channel.name)
                ? <TerracottaMegaphoneIcon className="w-4 h-4 inline-block shrink-0" />
                : (channel.icon || (level === 0 ? '📂' : level === 1 ? '📁' : '📄'))}{' '}
              {stripForbiddenMegaphones(channel.name).trim() || channel.name}
            </span>
            {channel.name === 'Général' && (
              <span className="theme-stamp-badge theme-stamp-badge-wood text-[7px]">{t('commsUi.defaultBadge')}</span>
            )}
            {channel.parentId && (
              <span className="theme-stamp-badge theme-stamp-badge-ocre text-[7px]">{t('commsUi.subChannelBadge')}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[9px] text-cordel-master-dark opacity-80 pl-6">
            <span>{t('commsUi.readAccess')} <b>{channel.readRoles?.join(', ') || t('commsUi.roleAll')}</b></span>
            <span>•</span>
            <span>{t('commsUi.writeAccess')} <b>{channel.writeRoles?.join(', ') || t('commsUi.roleAll')}</b></span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={() => onOpenCreate(channel.id)}
            className="text-[9px] font-bold px-2 py-1 bg-cordel-bg-light border border-encre-noire rounded hover:bg-white cursor-pointer"
            title={t('commsUi.addSubfolderTitle')}
          >
            {t('commsUi.addSubfolderBtn')}
          </button>
          <button
            type="button"
            onClick={() => onOpenEdit(channel)}
            className="text-[9px] font-bold px-2 py-1 bg-cordel-bg-light border border-encre-noire rounded hover:bg-white cursor-pointer"
          >
            {t('commsUi.editShortBtn')}
          </button>
          {channel.name !== 'Général' && (
            <button
              type="button"
              onClick={() => onDelete(channel.id, channel.name)}
              className="text-[9px] font-bold px-2 py-1 bg-red-100 text-red-700 border border-red-300 rounded hover:bg-red-200 cursor-pointer"
              title={t('common.delete')}
            >
              🗑️
            </button>
          )}
        </div>
      </CordelCard>

      {childChannels.map((child, idx) => (
        <ChannelManagerRow
          key={child.id}
          channel={child}
          allChannels={allChannels}
          level={level + 1}
          indexInSiblings={idx}
          totalSiblings={childChannels.length}
          saving={saving}
          onMoveOrder={onMoveOrder}
          onOpenCreate={onOpenCreate}
          onOpenEdit={onOpenEdit}
          onDelete={onDelete}
          t={t}
        />
      ))}
    </>
  );
}
