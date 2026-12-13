import React, { useState } from 'react';
import { useTranslation } from '../LanguageContext';
import CordelCard from '../CordelCard';
import XiloAvatar from '../XiloAvatar';
import { isActiveMember } from '../../utils/memberUtils';
import { exportCostumeSizesToCsv } from '../../utils/wardrobeCsvExportUtils';
import { canAccessLot6Costumerie } from '../../utils/wardrobePoleAccessUtils';
import {
  UNSPECIFIED_SIZE_KEY,
  computeMemberSizeStats
} from '../../utils/wardrobeDisplayUtils';

export default function CostumeSizesTable({
  allUsers = [],
  profileData = {},
  permissionsMatrice = null,
  effectiveUserTags = [],
  tagsDisponibles = [],
  breakGlassActive = false
}) {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState('');

  // Vérification cloisonnée Costumerie (`wardrobe-sizes` / repli legacy `hasAccessVestiaire` hors matrice)
  const isAuthorized = canAccessLot6Costumerie({
    profileData,
    permissionsMatrice,
    effectiveUserTags,
    tagsDisponibles,
    breakGlassActive,
    targetGroupId: profileData?.groupId,
    tabId: 'wardrobe-sizes',
    allowLegacyVestiaireFlag: true
  });

  if (!isAuthorized) {
    return (
      <div className="flex flex-col gap-4 text-left select-none w-full max-w-3xl mx-auto mt-4">
        <CordelCard variant="default" useExtremeBorder={true} className="p-8">
          <h2 className="text-sm font-black text-red-700 uppercase tracking-widest">
            {t('costumerie.accesRefuse')}
          </h2>
          <p className="text-xs opacity-75 mt-3 leading-relaxed">
            {t('costumerie.vousNAvezPasL')}
          </p>
        </CordelCard>
      </div>
    );
  }

  // Filtrer les membres actifs de l'association (exclure les archivés)
  const associationUsers = allUsers.filter(
    (u) => (u.groupId || '').toLowerCase() === (profileData?.groupId || '').toLowerCase() && isActiveMember(u)
  );

  // Synthèse des tailles de hauts et de bas
  const { tshirtsCounts, pantsCounts } = computeMemberSizeStats(associationUsers);
  const totalMembersKey = associationUsers.length > 1
    ? 'wardrobeUi.totalMembersPlural'
    : 'wardrobeUi.totalMembersSingular';

  // Filtrer list by search term
  const filteredUsers = associationUsers.filter(u => {
    const term = searchTerm.toLowerCase();
    const fullName = `${u.prenom || ''} ${u.nom || ''}`.toLowerCase();
    const inst = (u.instrument || '').toLowerCase();
    return fullName.includes(term) || inst.includes(term);
  });

  return (
    <div className="flex flex-col gap-5 text-left w-full max-w-none select-none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center pb-2 border-b-2 border-dashed border-cordel-master-dark/30 gap-2">
        <h2 className="text-sm font-extrabold tracking-widest text-cordel-wood uppercase">
          {t('costumerie.tableauDesTaillesVestiaire')}
        </h2>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => exportCostumeSizesToCsv(filteredUsers, t)}
            disabled={filteredUsers.length === 0}
            className="text-[10px] uppercase font-black text-encre-noire bg-cordel-bg hover:bg-white border border-encre-noire px-2.5 py-1 rounded shadow-[1.5px_1.5px_0px_0px_#181716] disabled:opacity-40 cursor-pointer"
          >
            📥 {t('costumerie.exportCsvBtn')}
          </button>
          <span className="text-[10px] uppercase font-black text-cordel-master-dark bg-cordel-bg border border-encre-noire px-2 py-0.5 rounded">
            {t(totalMembersKey, { count: associationUsers.length })}
          </span>
        </div>
      </div>

      {/* Summary statistics panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* T-Shirt Stats */}
        <CordelCard variant="default" useExtremeBorder={true} className="py-3 px-4">
          <span className="text-[10px] uppercase font-black text-cordel-wood block mb-2">
            {t('costumerie.syntheseDesTaillesHautsT')}
          </span>
          <div className="flex flex-wrap gap-2 text-xs">
            {Object.entries(tshirtsCounts).map(([size, count]) => (
              count > 0 && (
                <div key={size} className="bg-amber-50/50 border border-encre-noire/10 px-2 py-1 rounded flex gap-1.5 items-center">
                  {size === UNSPECIFIED_SIZE_KEY ? (
                    <span className="font-extrabold text-cordel-wood">
                      {t('costumerie.notSpecifiedCount', { count })}
                    </span>
                  ) : (
                    <>
                      <span className="font-extrabold text-cordel-wood">{size} :</span>
                      <span className="font-black bg-white/70 px-1.5 py-0.5 rounded border border-encre-noire/5">{count}</span>
                    </>
                  )}
                </div>
              )
            ))}
          </div>
        </CordelCard>

        {/* Pants Stats */}
        <CordelCard variant="default" useExtremeBorder={true} className="py-3 px-4">
          <span className="text-[10px] uppercase font-black text-cordel-wood block mb-2">
            {t('costumerie.syntheseDesTaillesBasPantalons')}
          </span>
          <div className="flex flex-wrap gap-2 text-xs">
            {Object.entries(pantsCounts).map(([size, count]) => (
              count > 0 && (
                <div key={size} className="bg-amber-50/50 border border-encre-noire/10 px-2 py-1 rounded flex gap-1.5 items-center">
                  {size === UNSPECIFIED_SIZE_KEY ? (
                    <span className="font-extrabold text-cordel-wood">
                      {t('costumerie.notSpecifiedCount', { count })}
                    </span>
                  ) : (
                    <>
                      <span className="font-extrabold text-cordel-wood">{size} :</span>
                      <span className="font-black bg-white/70 px-1.5 py-0.5 rounded border border-encre-noire/5">{count}</span>
                    </>
                  )}
                </div>
              )
            ))}
          </div>
        </CordelCard>
      </div>

      {/* Search Bar */}
      <div className="flex justify-between items-center bg-white/40 dark:bg-black/20 p-2.5 rounded border border-dashed border-encre-noire/15 gap-3">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder={t('costumerie.rechercherParNomPrenomOu')}
          className="theme-input text-xs font-bold py-1.5 px-3 bg-cordel-bg-light flex-1"
        />
      </div>

      {/* Table view */}
      <CordelCard variant="default" useExtremeBorder={true} className="p-0 overflow-hidden">
        <div className="w-full max-w-full overflow-x-auto">
          <table className="w-full text-left text-xs font-semibold leading-normal border-collapse">
            <thead>
              <tr className="bg-cordel-bg border-b border-encre-noire text-[9px] uppercase font-black text-cordel-master-dark tracking-wider select-none">
                <th className="py-2 px-2 md:py-2.5 md:px-4">{t('costumerie.membre')}</th>
                <th className="py-2 px-2 md:py-2.5 md:px-4">{t('costumerie.pupitre')}</th>
                <th className="py-2 px-2 md:py-2.5 md:px-4 text-center">{t('costumerie.tailleTShirt')}</th>
                <th className="py-2 px-2 md:py-2.5 md:px-4 text-center">{t('costumerie.taillePantalon')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-encre-noire/10">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="4" className="py-8 text-center italic opacity-60">
                    {t('costumerie.aucunMembreTrouveCorrespondantA')}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-white/20 transition-colors">
                    <td className="py-2 px-2 md:py-2.5 md:px-4 flex items-center gap-2.5 font-bold">
                      <XiloAvatar src={u.photoURL} name={`${u.prenom} ${u.nom}`} size={24} className="border border-encre-noire/10" />
                      <span>{u.prenom} {u.nom}</span>
                    </td>
                    <td className="py-2 px-2 md:py-2.5 md:px-4 italic text-cordel-wood/80">
                      {u.instrument || t('wardrobeUi.otherSection')}
                    </td>
                    <td className="py-2 px-2 md:py-2.5 md:px-4 text-center font-black">
                      {u.tailleTshirt ? (
                        <span className="bg-amber-100/50 border border-amber-300 text-amber-900 px-2 py-0.5 rounded text-[10px]">
                          {u.tailleTshirt}
                        </span>
                      ) : (
                        <span className="text-[10px] opacity-40 font-normal italic">{t('wardrobeUi.notAvailableShort')}</span>
                      )}
                    </td>
                    <td className="py-2 px-2 md:py-2.5 md:px-4 text-center font-black">
                      {u.taillePantalon ? (
                        <span className="bg-orange-100/50 border border-orange-300 text-orange-900 px-2 py-0.5 rounded text-[10px]">
                          {u.taillePantalon}
                        </span>
                      ) : (
                        <span className="text-[10px] opacity-40 font-normal italic">{t('wardrobeUi.notAvailableShort')}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CordelCard>
    </div>
  );
}
