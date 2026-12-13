import React, { useState } from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import useConfirm from '../../hooks/useConfirm';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import { useAssociationSettings } from '../../hooks/useAssociationSettings';
import { useTranslation } from '../LanguageContext';
import { DEFAULT_CUSTOM_CATEGORIES } from '../../utils/categoryUtils';
import { auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import {
  CORDEL_COLOR_PRESETS,
  normalizeCustomCategoryEntries,
  persistMestreCustomCategories,
  syncMestreMemberCategories,
  formatCategorySyncFeedback,
  formatCategoryRenameFeedback
} from '../../utils/mestreCategoriesHelper';
import CategoryCardItem from './CategoryCardItem';

/**
 * Composant de gestion des Catégories de Pratique (Niveaux / Sections de la troupe)
 * Dédié au Pôle Mestria (Direction Pédagogique et Artistique).
 */
export default function MestreCustomCategories({ groupId, onBack }) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const hasAuthUid = Boolean(auth?.currentUser?.uid) || isDemoMode();

  const { formData, handleChange, loading } = useAssociationSettings(groupId, hasAuthUid, onBack, t);
  const [saving, setSaving] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#8b2a1a');
  const [editingCatId, setEditingCatId] = useState(null);
  const [migrating, setMigrating] = useState(false);
  const [migrationStatus, setMigrationStatus] = useState(null);

  const categories = normalizeCustomCategoryEntries(formData.customCategories, DEFAULT_CUSTOM_CATEGORIES);

  // Ajout d'une nouvelle catégorie
  const handleAddCategory = () => {
    const trimmedName = newCatName.trim();
    if (!trimmedName) return;

    const exists = categories.some(
      (c) => (c.name || '').toLowerCase() === trimmedName.toLowerCase()
    );

    if (exists) {
      showToast(t('mestre.casting.categoryAlreadyExistsAlert'), 'error');
      return;
    }

    const newCategory = {
      id: `cat_${Date.now()}`,
      name: trimmedName,
      color: newCatColor || '#8b2a1a'
    };

    handleChange('customCategories', [...categories, newCategory]);
    setNewCatName('');
    setNewCatColor('#8b2a1a');
  };

  // Modification / Renommage d'une catégorie existante
  const handleSaveEditCategory = async (updatedCat) => {
    const originalCat = categories.find((c) => c.id === updatedCat.id);
    const updatedList = categories.map((c) => (c.id === updatedCat.id ? updatedCat : c));

    // Si le nom a changé, proposer de mettre à jour rétroactivement les profils des membres
    if (originalCat && originalCat.name.trim() !== updatedCat.name.trim()) {
      const oldName = originalCat.name.trim();
      const newName = updatedCat.name.trim();

      const shouldMigrate = await confirm({
        title: t('mestriaUi.catRenameConfirmTitle'),
        message: t('mestriaUi.catRenameConfirmMsg', { oldName, newName }),
        confirmText: t('mestriaUi.catRenameConfirmYes'),
        cancelText: t('mestriaUi.catRenameConfirmNo'),
        variant: 'warning'
      });

      if (shouldMigrate) {
        setMigrating(true);
        setMigrationStatus(null);
        try {
          const res = await syncMestreMemberCategories(groupId, updatedList, { [oldName]: newName });
          setMigrationStatus(formatCategoryRenameFeedback(res?.count || 0, newName, t));
        } catch (err) {
          console.error("Erreur lors de la migration du renommage :", err);
          setMigrationStatus(t('mestriaUi.catRenameMigrationError'));
        } finally {
          setMigrating(false);
        }
      }
    }

    handleChange('customCategories', updatedList);
    setEditingCatId(null);
  };

  // Suppression d'une catégorie
  const handleRemoveCategory = async (catId, catName) => {
    const isOk = await confirm({
      title: t('mestriaUi.catDeleteConfirmTitle', { name: catName }),
      message: t('mestriaUi.catDeleteConfirmMsg'),
      confirmText: t('common.yesDelete'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });

    if (isOk) {
      if (editingCatId === catId) setEditingCatId(null);
      const updated = categories.filter((c) => c.id !== catId);
      handleChange('customCategories', updated);
    }
  };

  // Synchronisation globale des anciens membres ('débutant' / 'confirmé' vers les catégories officielles)
  const handleBatchSyncMembers = async () => {
    const catDebutant = categories[0]?.name || t('mestriaUi.catDefaultBeginner');
    const catConfirme = categories[1]?.name || t('mestriaUi.catDefaultConfirmed');

    const isConfirmed = await confirm({
      title: t('mestriaUi.catSyncConfirmTitle'),
      message: t('mestriaUi.catSyncConfirmMsg', { catDebutant, catConfirme }),
      confirmText: t('mestriaUi.catSyncConfirmYes'),
      cancelText: t('common.cancel'),
      variant: 'warning'
    });

    if (!isConfirmed) return;

    setMigrating(true);
    setMigrationStatus(null);
    try {
      const res = await syncMestreMemberCategories(groupId, categories);
      setMigrationStatus(formatCategorySyncFeedback(res?.count || 0, catDebutant, catConfirme, t));
    } catch (err) {
      console.error("Erreur synchronisation membres :", err);
      setMigrationStatus(t('mestriaUi.catSyncError'));
    } finally {
      setMigrating(false);
    }
  };

  const handleSaveCategories = async () => {
    setSaving(true);
    try {
      await persistMestreCustomCategories(groupId, categories);
      showToast(t('mestriaUi.catSavedSuccess'), 'success');
    } catch (err) {
      console.error('Erreur sauvegarde catégories :', err);
      showToast(t('mestre.casting.errSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-4">
        <div className="animate-spin text-4xl select-none">⏳</div>
        <p className="font-semibold text-xs uppercase tracking-widest text-cordel-master-dark opacity-60">
          {t('mestre.casting.loadingPracticeCategories')}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 text-left select-none w-full max-w-none">
      {/* En-tête avec fil d'ariane et bouton retour */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-dashed border-cordel-master-dark/30">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold text-cordel-master-dark uppercase tracking-wider mb-1">
            <span>{t('mestre.casting.breadcrumbMestria')}</span>
            <span>›</span>
            <span className="text-[var(--color-cordel-vert)] dark:text-emerald-400">{t('mestre.casting.breadcrumbPracticeCategories')}</span>
          </div>
          <h2 className="text-xl font-black text-cordel-wood uppercase flex items-center gap-2">
            <span>🏷️</span> {t('mestre.casting.customCategoriesTitle')}
          </h2>
          <p className="text-xs text-cordel-master-dark/75 mt-0.5 whitespace-pre-line">
            {t('mestre.casting.customCategoriesSubtitle')}
          </p>
        </div>

        {onBack && (
          <CordelButton
            type="button"
            onClick={onBack}
            className="text-xs font-bold"
          >
            {t('mestre.casting.btnBackArrow')}
          </CordelButton>
        )}
      </div>

      {/* Formulaire d'ajout d'une catégorie */}
      <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
        <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood mb-2">
          {t('mestre.casting.addCategoryHeading')}
        </h3>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div className="flex flex-col gap-1 md:col-span-2">
              <label htmlFor="mestreNewCatName" className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
                {t('mestre.casting.categoryLabelField')}
              </label>
              <input
                id="mestreNewCatName"
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCategory();
                  }
                }}
                placeholder={t('mestre.casting.categoryPlaceholder')}
                className="theme-input text-xs font-bold py-2 bg-cordel-bg-light w-full"
                disabled={saving}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
                {t('mestre.casting.badgeColorLabel')}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                  className="w-9 h-9 p-0 border-0 rounded cursor-pointer bg-transparent"
                  disabled={saving}
                />
                <span className="text-[11px] font-mono font-bold text-cordel-master-dark/80">
                  {newCatColor}
                </span>
              </div>
            </div>
          </div>

          {/* Pastilles rapides de couleurs */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[9px] uppercase font-bold text-cordel-master-dark/60 mr-1">
              {t('mestre.casting.cordelPaletteColon')}
            </span>
            {CORDEL_COLOR_PRESETS.map((preset) => (
              <button
                key={preset.color}
                type="button"
                onClick={() => setNewCatColor(preset.color)}
                className="w-5 h-5 rounded-full border border-encre-noire/40 transition-transform hover:scale-110 cursor-pointer"
                style={{ backgroundColor: preset.color }}
                title={preset.labelKey ? t(preset.labelKey) : preset.label}
              />
            ))}
          </div>

          <div className="flex justify-end pt-2 border-t border-dashed border-cordel-master-dark/15">
            <CordelButton
              type="button"
              variant="vert"
              useExtremeBorder={true}
              onClick={handleAddCategory}
              disabled={saving || !newCatName.trim()}
              className="py-1.5 text-xs px-4 uppercase tracking-widest font-black"
            >
              {t('mestre.casting.btnAddCategory')}
            </CordelButton>
          </div>
        </div>
      </CordelCard>

      {/* Liste des catégories configurées */}
      <CordelCard variant="default" useExtremeBorder={true} className="py-4 px-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs uppercase font-extrabold tracking-wider text-cordel-wood">
            {t('mestre.casting.configuredCategoriesCount')}{categories.length})
          </h3>
          <span className="text-[10px] font-semibold text-cordel-master-dark/70">
            {t('mestre.casting.categoriesUsageSubtitle')}
          </span>
        </div>

        {categories.length === 0 ? (
          <div className="p-6 text-center border border-dashed border-cordel-master-dark/20 rounded bg-cordel-bg-light/40">
            <p className="text-xs italic text-cordel-master-dark/70">
              {t('mestre.casting.noCategoriesSaved')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {categories.map((cat) => (
              <CategoryCardItem
                key={cat.id}
                category={cat}
                isEditing={editingCatId === cat.id}
                onStartEdit={() => setEditingCatId(cat.id)}
                onCancelEdit={() => setEditingCatId(null)}
                onSaveEdit={handleSaveEditCategory}
                onRemove={handleRemoveCategory}
                disabled={saving || migrating}
                cordelPresets={CORDEL_COLOR_PRESETS}
                allCategories={categories}
                onNotify={showToast}
              />
            ))}
          </div>
        )}

        {/* Action de synchronisation batch des anciens membres */}
        <div className="mt-4 pt-3 border-t border-dashed border-cordel-master-dark/15 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[10px] text-cordel-master-dark/70 max-w-md">
            <span>{t('mestre.casting.retroactiveUpdateDesc')}</span>
            {migrationStatus && (
              <p className="font-bold text-[var(--color-cordel-vert)] mt-1">{migrationStatus}</p>
            )}
          </div>
          <CordelButton
            type="button"
            variant="ocre"
            useExtremeBorder={true}
            onClick={handleBatchSyncMembers}
            disabled={migrating || saving || categories.length === 0}
            className="text-[10px] uppercase font-bold py-1 px-3"
          >
            {migrating ? t('mestriaUi.catSyncing') : t('mestriaUi.catSyncBtn')}
          </CordelButton>
        </div>
      </CordelCard>

      {/* Barre d'action d'enregistrement */}
      <div className="flex justify-end pt-2 border-t border-dashed border-cordel-master-dark/20">
        <CordelButton
          type="button"
          variant="vert"
          useExtremeBorder={true}
          onClick={handleSaveCategories}
          disabled={saving}
          className="px-6 py-2.5 uppercase font-black tracking-wider text-xs shadow-[2px_2px_0px_0px_#181716]"
        >
          {saving ? t('common.saving') : t('mestriaUi.catSaveBtn')}
        </CordelButton>
      </div>

      {/* Notification toast Cordel */}
      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}
