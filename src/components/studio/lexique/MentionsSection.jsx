import React, { useState } from 'react';
import { useTranslation } from '../../LanguageContext';
import { normalizeMentionHandle } from '../../../config/studioSocialConfig';
import useConfirm from '../../../hooks/useConfirm';
import MentionFormInline from './MentionFormInline';

/**
 * Section du carnet de mentions (@) :
 * Affiche et permet d'administrer les comptes et partenaires récurrents à insérer d'un clic.
 */
export default function MentionsSection({
  mentions = [],
  onSaveMentions,
  disabled = false
}) {
  const { t } = useTranslation();
  const confirm = useConfirm();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formLabel, setFormLabel] = useState('');
  const [formHandle, setFormHandle] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleStartAdd = () => {
    setEditingId(null);
    setFormLabel('');
    setFormHandle('@');
    setErrorMessage('');
    setIsAdding(true);
  };

  const handleStartEdit = (item) => {
    setEditingId(item.id);
    setFormLabel(item.label || '');
    setFormHandle(item.handle || '');
    setErrorMessage('');
    setIsAdding(true);
  };

  const handleCancel = () => {
    setIsAdding(false);
    setEditingId(null);
    setFormLabel('');
    setFormHandle('');
    setErrorMessage('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanHandle = normalizeMentionHandle(formHandle);
    const cleanLabel = formLabel.trim() || cleanHandle;

    if (!cleanHandle || cleanHandle === '@') {
      setErrorMessage(t('studio.lexique.veuillezSaisirUnNomDe'));
      return;
    }

    const updated = editingId
      ? mentions.map((m) => (m.id === editingId ? { ...m, label: cleanLabel, handle: cleanHandle } : m))
      : [
        ...mentions,
        {
          id: `men-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          label: cleanLabel,
          handle: cleanHandle
        }
      ];

    onSaveMentions(updated);
    handleCancel();
  };

  const handleDelete = async (id, label) => {
    const ok = await confirm({
      title: t('studio.lexique.retirerLaMentionTitre'),
      message: t('studio.lexique.retirerLaMentionMessage', { label }),
      confirmLabel: t('common.remove'),
      cancelLabel: t('common.cancel'),
      variant: 'danger'
    });
    if (ok) {
      onSaveMentions(mentions.filter((m) => m.id !== id));
    }
  };

  return (
    <div className="bg-[var(--cordel-card-bg)] border border-[var(--cordel-border)] rounded-lg p-4 shadow-sm text-left">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-dashed border-cordel-master-dark/25">
        <div>
          <h3 className="text-base font-black text-cordel-wood uppercase flex items-center gap-2">
            <span>👤</span> {t('studio.lexique.carnetDeMentions')}
          </h3>
          <p className="text-xs text-cordel-master-dark/75 mt-0.5">
            {t('studio.lexique.comptesPartenairesCollectifsEtTags')}
          </p>
        </div>

        {!isAdding && (
          <button
            type="button"
            disabled={disabled}
            onClick={handleStartAdd}
            className="px-3 py-1.5 rounded text-xs font-bold text-white bg-[var(--color-cordel-vert)] hover:opacity-90 active:scale-95 transition-all shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
          >
            <span>➕</span> {t('studio.lexique.nouvelleMention')}
          </button>
        )}
      </div>

      {isAdding && (
        <MentionFormInline
          editingId={editingId}
          formLabel={formLabel}
          setFormLabel={setFormLabel}
          formHandle={formHandle}
          setFormHandle={setFormHandle}
          errorMessage={errorMessage}
          onSubmit={handleSubmit}
          onCancel={handleCancel}
        />
      )}

      <div className="mt-3 overflow-x-auto">
        {mentions.length === 0 ? (
          <div className="py-6 text-center text-xs italic text-cordel-master-dark/60">
            {t('studio.lexique.aucuneMentionEnregistreePourLe')}
          </div>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-cordel-master-dark/20 text-left text-[11px] uppercase tracking-wider text-cordel-wood font-black">
                <th className="py-2 px-3">{t('studio.lexique.bouton')}</th>
                <th className="py-2 px-3">{t('studio.lexique.tagInsere')}</th>
                <th className="py-2 px-3 text-right">{t('studio.lexique.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cordel-master-dark/10">
              {mentions.map((item) => (
                <tr key={item.id} className="hover:bg-amber-50/40 dark:hover:bg-neutral-800/40 transition-colors">
                  <td className="py-2 px-3 font-bold text-cordel-master-dark">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-300 border border-blue-900/30">
                      {item.label || item.handle}
                    </span>
                  </td>
                  <td className="py-2 px-3 font-mono text-blue-800 dark:text-blue-400 font-semibold">
                    {item.handle}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleStartEdit(item)}
                        className="p-1 rounded text-neutral-600 hover:text-amber-800 hover:bg-amber-100 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
                        title={t('studio.lexique.mentionsSection_modifierLaMention')}
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleDelete(item.id, item.label || item.handle)}
                        className="p-1 rounded text-neutral-600 hover:text-[var(--color-cordel-rouge)] hover:bg-red-100 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                        title={t('studio.lexique.supprimerLaMention')}
                      >
                        🗑️
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
