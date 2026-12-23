import React, { useEffect, useState } from 'react';
import {
  applyLutherieClipboard,
  extractLutherieClipboard,
  readLutherieClipboard,
  saveLutherieClipboard
} from './instrumentFormUtils';

/** Barre compacte de copier/coller des spécifications lutherie scopée par `groupId`. */
export default function InstrumentSpecsClipboardBar({ groupId, formData = {}, setFormData, saving = false, t }) {
  const [hasClipboard, setHasClipboard] = useState(() => Boolean(readLutherieClipboard(groupId)));
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  useEffect(() => {
    setHasClipboard(Boolean(readLutherieClipboard(groupId)));
  }, [groupId]);

  const handleCopySpecs = () => {
    saveLutherieClipboard(groupId, extractLutherieClipboard(formData));
    setHasClipboard(true);
    setCopiedFeedback(true);
    setTimeout(() => setCopiedFeedback(false), 1800);
  };

  const handlePasteSpecs = () => {
    const clip = readLutherieClipboard(groupId);
    if (!clip) {
      setHasClipboard(false);
      return;
    }
    setFormData((prev) => applyLutherieClipboard(prev, clip));
  };

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        onClick={handleCopySpecs}
        disabled={saving}
        className="text-[10px] font-bold px-2.5 py-1 rounded border border-encre-noire/25 bg-cordel-bg-light hover:bg-black/5 text-cordel-wood cursor-pointer transition-colors disabled:opacity-50"
      >
        {copiedFeedback ? `✓ ${t('inventory.lutherieSpecsCopied')}` : `📋 ${t('inventory.lutherieCopySpecsBtn')}`}
      </button>
      {hasClipboard && (
        <button
          type="button"
          onClick={handlePasteSpecs}
          disabled={saving}
          className="text-[10px] font-bold px-2.5 py-1 rounded border border-cordel-wood/40 bg-cordel-master-light/20 hover:bg-cordel-master-light/35 text-cordel-wood cursor-pointer transition-colors disabled:opacity-50"
        >
          📥 {t('inventory.lutheriePasteSpecsBtn')}
        </button>
      )}
    </div>
  );
}
