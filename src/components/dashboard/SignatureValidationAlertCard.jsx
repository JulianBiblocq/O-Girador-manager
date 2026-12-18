import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import { formatSignerRoleLabel } from '../../utils/officialSigners';
import { useTranslation } from '../LanguageContext';

/**
 * Carte d'alerte d'accueil (`WidgetValidations`) pour une demande de signature officielle.
 */
export default function SignatureValidationAlertCard({ request, onSelect }) {
  const { t } = useTranslation();
  const summary = request.docSummary || {};
  const docTypeLabel = t(`signaturesVault.docType_${request.docType || 'document'}`, request.docType || 'Document');
  const roleLabel = formatSignerRoleLabel(request.targetRole, t);

  return (
    <CordelCard
      variant="ocre"
      useExtremeBorder={true}
      className="py-3 px-4 relative overflow-hidden bg-cordel-bg text-left border-l-4 border-l-[var(--color-cordel-ocre)] shadow-md"
    >
      <div className="flex justify-between items-start gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-black text-[var(--color-cordel-ocre)] uppercase tracking-wider select-none mb-1">
            <span>✍️</span>
            <span>{t('signaturesVault.widgetBadgeLabel', { role: roleLabel })}</span>
          </div>
          <h4 className="font-extrabold text-sm text-encre-noire truncate">
            {docTypeLabel} — {summary.title || summary.reference || 'Document officiel'}
          </h4>
          <p className="text-xs font-semibold leading-relaxed mt-1 text-encre-noire/90">
            {t('signaturesVault.widgetPendingDetail', {
              requester: request.requestedByName || '—',
              recipient: summary.recipientName || '—'
            })}
          </p>
        </div>
        <span className="theme-stamp-badge theme-stamp-badge-dark text-[7px] text-[var(--color-cordel-ocre)] border-[var(--color-cordel-ocre)] bg-amber-50 rotate-[2deg] px-1 py-0.5 shrink-0">
          {t('signaturesVault.widgetStampPending')}
        </span>
      </div>
      <div className="mt-3 pt-2.5 border-t border-dashed border-cordel-wood/30 flex justify-end select-none">
        <CordelButton
          type="button"
          variant="vert"
          useExtremeBorder={true}
          onClick={() => onSelect && onSelect(request)}
          className="text-xs py-2 px-4 font-black uppercase tracking-wider flex items-center gap-2 shadow-sm hover:scale-[1.02] transition-transform"
        >
          <span>✍️ {t('signaturesVault.btnExamineAndSign')}</span>
          <span className="text-sm font-bold">→</span>
        </CordelButton>
      </div>
    </CordelCard>
  );
}
