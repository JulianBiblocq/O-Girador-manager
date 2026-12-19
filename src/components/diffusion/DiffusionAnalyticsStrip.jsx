import React from 'react';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_PANEL_CLASS } from './diffusionUiTokens';

function formatPercent(part, base) {
  if (!base || base <= 0) return '0%';
  return `${Math.round((Number(part || 0) / base) * 100)}%`;
}

function formatSyncTimestamp(iso, locale) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(locale === 'pt' ? 'pt-BR' : 'fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Bandeau d'analyse Brevo compact (palette Cordel) affichant les indicateurs d'envoi,
 * ouvertures/clics indicatifs, rebonds durs, désinscrits/bloqués auto et bouton de synchro.
 */
export default function DiffusionAnalyticsStrip({
  summary = null,
  readOnly = false,
  refreshing = false,
  onSyncReports
}) {
  const { t, locale } = useTranslation();
  const s = summary && typeof summary === 'object' ? summary : {};
  const sent = Number(s.totalSent || 0);
  const delivered = Number(s.totalDelivered || 0);
  const rateBase = delivered > 0 ? delivered : sent;
  const opens = Number(s.totalUniqueOpens || 0);
  const clicks = Number(s.totalUniqueClicks || 0);
  const hardBounces = Number(s.totalHardBounces || 0);
  const blockedTotal = Math.max(Number(s.totalAutoBlocked || 0), Number(s.totalUnsubscribes || 0));
  const lastSyncLabel = formatSyncTimestamp(s.lastSyncAt, locale);

  const metrics = [
    {
      key: 'sent',
      label: t('diffusion.crm.analyticsSent'),
      value: String(sent),
      tone: 'text-[var(--encre-noire)]'
    },
    {
      key: 'opens',
      label: t('diffusion.crm.analyticsUniqueOpens'),
      value: `${opens} (${formatPercent(opens, rateBase)})`,
      tone: 'text-[var(--color-cordel-vert)]'
    },
    {
      key: 'clicks',
      label: t('diffusion.crm.analyticsUniqueClicks'),
      value: `${clicks} (${formatPercent(clicks, rateBase)})`,
      tone: 'text-[var(--color-cordel-vert)]'
    },
    {
      key: 'bounces',
      label: t('diffusion.crm.analyticsHardBounces'),
      value: String(hardBounces),
      tone: hardBounces > 0 ? 'text-[var(--color-cordel-ocre)]' : 'text-stone-600'
    },
    {
      key: 'blocked',
      label: t('diffusion.crm.analyticsAutoBlocked'),
      value: String(blockedTotal),
      tone: blockedTotal > 0 ? 'text-[var(--color-cordel-rouge)]' : 'text-stone-600'
    }
  ];

  return (
    <div data-tour="contacts-analytics-strip" className={`${DIFFUSION_PANEL_CLASS} flex flex-col gap-2.5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase text-[var(--encre-noire)]">
            📊 {t('diffusion.crm.analyticsStripTitle')}
          </span>
          <span
            title={t('diffusion.crm.analyticsIndicativeTooltip')}
            className="px-1.5 py-0.5 text-[10px] font-bold rounded border border-stone-300 bg-stone-100 text-stone-700 cursor-help"
          >
            ℹ️ {t('diffusion.crm.analyticsIndicativeBadge')}
          </span>
          <span className="text-[10px] font-semibold text-stone-600">
            {lastSyncLabel
              ? t('diffusion.crm.analyticsLastSync', { date: lastSyncLabel })
              : t('diffusion.crm.analyticsNeverSynced')}
          </span>
        </div>

        {!readOnly && onSyncReports && (
          <button
            type="button"
            disabled={refreshing}
            onClick={onSyncReports}
            className="px-2.5 py-1 text-[10px] font-extrabold uppercase rounded border border-[var(--color-cordel-ocre)] bg-amber-50 text-[var(--color-cordel-ocre)] hover:brightness-95 cursor-pointer disabled:opacity-50 flex items-center gap-1"
            title={t('diffusion.crm.syncReportsHint')}
          >
            <span>🔄</span>
            <span>{refreshing ? t('diffusion.crm.refreshCampaignsLoading') : t('diffusion.crm.btnSyncReportsAndStats')}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {metrics.map((item) => (
          <div key={item.key} className="px-2.5 py-1.5 rounded border border-stone-200 bg-stone-50/70 flex flex-col">
            <span className="text-[9px] font-extrabold uppercase text-stone-600">{item.label}</span>
            <span className={`text-sm font-black ${item.tone}`}>{item.value}</span>
          </div>
        ))}
      </div>

      {s.lastError && (
        <div className="text-[10px] font-bold text-[var(--color-cordel-rouge)]">
          ⚠️ {t('diffusion.crm.analyticsLastError', { message: s.lastError })}
        </div>
      )}
    </div>
  );
}
