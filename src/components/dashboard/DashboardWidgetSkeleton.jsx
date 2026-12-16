import React from 'react';

/**
 * Squelette léger de chargement pour les blocs différés de l'écran d'accueil.
 */
export default function DashboardWidgetSkeleton({ minHeightClass = 'min-h-[160px]', showCards = false }) {
  return (
    <div
      className={`bg-cordel-master-dark/5 border-2 border-dashed border-cordel-master-dark/15 rounded-[8px_12px_9px_11px] p-4 ${minHeightClass} animate-pulse flex flex-col justify-between select-none`}
      aria-busy="true"
    >
      <div className="h-4 bg-cordel-master-dark/15 rounded w-1/3" />
      {showCards ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 my-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 bg-cordel-master-dark/10 rounded" />
          ))}
        </div>
      ) : (
        <div className="h-14 bg-cordel-master-dark/10 rounded my-2" />
      )}
      <div className="h-3 bg-cordel-master-dark/15 rounded w-1/4" />
    </div>
  );
}
