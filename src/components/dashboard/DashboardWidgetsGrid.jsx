import React from 'react';
import { getDashboardWidgetSpan } from '../../utils/dashboardCacheUtils';
import { shouldHideDashboardWidget } from './dashboardWidgetVisibilityUtils';
import DashboardWidgetCard from './DashboardWidgetCard';

/**
 * Grille dynamique des cartes de l'écran d'accueil.
 * Applique l'ordonnancement configuré par l'association et filtre les blocs masqués.
 */
export default function DashboardWidgetsGrid(props) {
  const {
    layout = [],
    profileData,
    isSystemOrSuperAdminOrMestre = false,
    canEditFeaturedVideo = false,
    motDuMestre = '',
    hasActiveAnnouncements = false,
    canUserPublishAnnonces = false,
    hasOpenCampaign = false,
    videoALaUne = null
  } = props;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full max-w-full p-1 overflow-visible">
      {layout.map((widgetId) => {
        const hidden = shouldHideDashboardWidget({
          widgetId,
          layout,
          profileData,
          isSystemOrSuperAdminOrMestre,
          canEditFeaturedVideo,
          motDuMestre,
          hasActiveAnnouncements,
          canUserPublishAnnonces,
          hasOpenCampaign,
          videoALaUne
        });
        if (hidden) return null;

        return (
          <div key={widgetId} className={getDashboardWidgetSpan(widgetId)}>
            <DashboardWidgetCard widgetId={widgetId} ctx={props} />
          </div>
        );
      })}
    </div>
  );
}
