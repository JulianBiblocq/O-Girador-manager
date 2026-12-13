import React from 'react';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import CampaignArticlesList from './CampaignArticlesList';

/**
 * Constructeur d'articles d'une campagne de commandes groupées :
 * affiche le catalogue configuré et le formulaire d'ajout/modification d'article.
 */
export default function CampaignArticlesBuilder({
  campaign,
  editingArticleId,
  articleName,
  setArticleName,
  articleProvenance,
  setArticleProvenance,
  articleTarif,
  setArticleTarif,
  articleImageUrl,
  setArticleImageUrl,
  uploadingArticleImage,
  saving,
  currencySymbol,
  formatAmount,
  onArticleImageUpload,
  onAddArticle,
  onSaveEditArticle,
  onStartEditArticle,
  onCancelEditArticle,
  onDeleteArticle,
  t
}) {
  const articles = campaign?.articles || [];
  const isOpen = campaign?.status === 'open';

  return (
    <CordelCard variant="default" useExtremeBorder={false} className="py-4 px-5">
      <h4 className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-wood border-b border-dashed border-cordel-master-dark/15 pb-1 mb-2.5">
        {t('logistics.campaignBuilderTitle')}
      </h4>

      <CampaignArticlesList
        articles={articles}
        isOpen={isOpen}
        formatAmount={formatAmount}
        onStartEditArticle={onStartEditArticle}
        onDeleteArticle={onDeleteArticle}
        t={t}
      />

      {isOpen && (
        <form onSubmit={editingArticleId ? onSaveEditArticle : onAddArticle} className="border-t border-dashed border-cordel-master-dark/15 pt-3 flex flex-col gap-2.5">
          <h5 className="text-[9px] uppercase font-black tracking-widest text-cordel-wood">
            {editingArticleId ? t('ordersUi.editArticleHeading') : t('ordersUi.addArticleHeading')}
          </h5>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="flex flex-col gap-1">
              <label className="text-[8px] uppercase font-bold text-cordel-master-dark">{t('logistics.articleName')}</label>
              <input
                type="text"
                required
                value={articleName}
                onChange={(e) => setArticleName(e.target.value)}
                placeholder={t('logistics.articleNamePlaceholder')}
                className="theme-input text-xs py-1 px-2"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[8px] uppercase font-bold text-cordel-master-dark">{t('logistics.supplierUrlField')}</label>
              <input
                type="text"
                value={articleProvenance}
                onChange={(e) => setArticleProvenance(e.target.value)}
                placeholder={t('logistics.supplierUrlPlaceholder')}
                className="theme-input text-xs py-1 px-2"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[8px] uppercase font-bold text-cordel-master-dark">
                {t('ordersUi.priceOptionalField', { symbol: currencySymbol })}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={articleTarif}
                onChange={(e) => setArticleTarif(e.target.value)}
                placeholder={t('logistics.pricePlaceholder')}
                className="theme-input text-xs py-1 px-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
            <div className="flex flex-col gap-1">
              <label className="text-[8px] uppercase font-bold text-cordel-master-dark">{t('logistics.imageUrlField')}</label>
              <input
                type="url"
                value={articleImageUrl}
                onChange={(e) => setArticleImageUrl(e.target.value)}
                placeholder={t('logistics.imageUrlPlaceholder')}
                className="theme-input text-xs py-1 px-2"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[8px] uppercase font-bold text-cordel-master-dark">{t('logistics.orUploadPhotoField')}</label>
              <div className="flex items-center gap-2">
                <label className="text-[9px] font-black uppercase tracking-widest bg-white border border-encre-noire px-3 py-1.5 rounded shadow-[1px_1px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] active:shadow-none hover:bg-neutral-100 cursor-pointer select-none">
                  {uploadingArticleImage ? t('ordersUi.uploading') : t('ordersUi.browseFile')}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={onArticleImageUpload}
                    disabled={uploadingArticleImage}
                    className="hidden"
                  />
                </label>
                {articleImageUrl && (
                  <span className="text-[8.5px] font-bold text-green-700 truncate max-w-xs">
                    {t('logistics.photoReadyBadge')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-1 select-none">
            {editingArticleId && (
              <button
                type="button"
                onClick={onCancelEditArticle}
                className="text-[9px] font-black uppercase tracking-widest bg-white border border-encre-noire px-3 py-1.5 rounded-[4px] shadow-[1px_1px_0px_0px_#181716] active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer"
              >
                {t('logistics.btnCancel')}
              </button>
            )}
            <CordelButton
              type="submit"
              variant="ocre"
              disabled={saving || !articleName.trim()}
              className="py-1.5 text-[9px] font-bold px-4"
            >
              {editingArticleId ? t('common.save') : t('common.add')}
            </CordelButton>
          </div>
        </form>
      )}
    </CordelCard>
  );
}
