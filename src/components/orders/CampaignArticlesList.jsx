import React from 'react';

/**
 * Liste des articles déjà configurés dans une campagne de commandes groupées,
 * avec formatage monétaire dans la devise active et actions d'édition/suppression.
 */
export default function CampaignArticlesList({
  articles = [],
  isOpen = false,
  formatAmount,
  onStartEditArticle,
  onDeleteArticle,
  t
}) {
  if (articles.length === 0) {
    return (
      <p className="text-[10px] italic opacity-60 mb-3">
        {t('logistics.noArticleConfiguredInCampaign')}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2 mb-4">
      {articles.map((art) => (
        <div
          key={art.id}
          className="text-xs p-2 rounded border border-dashed border-encre-noire/15 bg-cordel-bg-light/10 flex justify-between items-center gap-3"
        >
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {art.imageUrl && (
              <div className="w-10 h-10 rounded border border-encre-noire/15 overflow-hidden bg-white shrink-0 shadow-[1px_1px_0px_0px_rgba(26,26,26,0.1)] flex items-center justify-center">
                <img src={art.imageUrl} alt={art.nom} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-bold text-encre-noire truncate">{art.nom}</span>
              <span className="text-[9px] text-cordel-master-dark/70 font-medium truncate">
                {t('logistics.sourceLabel')} {art.provenance || t('ordersUi.unspecified')}{' '}
                {t('logistics.priceDotLabel')}{' '}
                {art.prix !== undefined && art.prix !== 0 ? formatAmount(art.prix) : t('ordersUi.freeOrOptional')}
              </span>
            </div>
          </div>

          {isOpen && (
            <div className="flex gap-2 select-none">
              <button
                type="button"
                onClick={() => onStartEditArticle(art)}
                className="text-[8.5px] font-bold text-cordel-wood hover:underline cursor-pointer"
              >
                {t('logistics.btnEdit')}
              </button>
              <button
                type="button"
                onClick={() => onDeleteArticle(art.id)}
                className="text-[8.5px] font-bold text-red-700 hover:underline cursor-pointer"
              >
                {t('logistics.btnDelete')}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
