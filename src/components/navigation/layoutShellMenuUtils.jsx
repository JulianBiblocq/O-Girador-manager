import React from 'react';
import {
  XiloHome, XiloUser, XiloPeople, XiloMegaphone, XiloSettings,
  XiloCoin, XiloBox, XiloDrum, XiloChisel, XiloScroll,
  XiloCalendar, XiloCompass, XiloHanger, XiloCaixa, XiloQuill,
  XiloScissors, XiloScale, XiloGlobe
} from '../XiloIcons';

const POLE_ICON_COMPONENTS = {
  accueil: XiloHome,
  'mon-espace': XiloUser,
  gouvernance: XiloScale,
  diffusion: XiloMegaphone,
  tresorerie: XiloCoin,
  secretariat: XiloQuill,
  logistique: XiloBox,
  lutherie: XiloChisel,
  costumerie: XiloScissors,
  studio: XiloMegaphone,
  pedagogie: XiloScroll,
  mestre: XiloDrum,
  vitrine: XiloGlobe,
  config: XiloSettings
};

/**
 * Retourne l'icône Xilogravure associée à un pôle métier dans la navigation.
 */
export function getPoleIcon(poleId, size = 12) {
  const IconComp = POLE_ICON_COMPONENTS[poleId] || XiloHome;
  return <IconComp size={size} />;
}

/**
 * Construit la liste complète des onglets de l'Espace Membre pour les adhérents sans pôle admin.
 */
export function buildAllMemberMenuItems({ associationData, onNavigateToPole, onNavigateToTab }) {
  const go = (pole, tab) => () => {
    if (onNavigateToPole) onNavigateToPole(pole, tab);
    if (onNavigateToTab) onNavigateToTab(tab);
  };
  const isWorkshopWardrobe = associationData?.wardrobeMemberMode === 'collective_workshop';

  return [
    { id: 'accueil', label: 'Accueil', labelKey: 'poles.tabAccueil', icon: <XiloHome size={12} />, onClick: go('accueil', 'dashboard') },
    { id: 'agenda', label: 'Agenda', labelKey: 'poles.tabAgenda', icon: <XiloCalendar size={12} />, onClick: go('mon-espace', 'agenda') },
    { id: 'repertoire', label: 'Répertoire', labelKey: 'poles.tabRepertoire', icon: <XiloScroll size={12} />, onClick: go('mon-espace', 'repertoire') },
    { id: 'varal', label: 'Varal', labelKey: 'poles.tabVaral', icon: <XiloScroll size={12} />, onClick: go('mon-espace', 'varal') },
    { id: 'mon-parcours', label: 'Défis', labelKey: 'poles.tabParcours', icon: <XiloCompass size={12} />, onClick: go('mon-espace', 'mon-parcours') },
    { id: 'forum', label: 'Porte-voix', labelKey: 'poles.tabPorteVoix', icon: <XiloMegaphone size={12} />, onClick: go('mon-espace', 'forum') },
    { id: 'trombinoscope', label: 'Trombinoscope', labelKey: 'poles.tabTrombinoscope', icon: <XiloPeople size={12} />, onClick: go('mon-espace', 'trombinoscope') },
    { id: 'profil', label: 'Mon Profil', labelKey: 'poles.tabProfil', icon: <XiloUser size={12} />, onClick: go('mon-espace', 'profil') },
    { id: 'materiel', label: 'Instruments', labelKey: 'poles.tabMateriel', icon: <XiloCaixa size={12} />, onClick: go('mon-espace', 'materiel') },
    {
      id: 'vestiaire',
      label: isWorkshopWardrobe ? 'Atelier Costumes' : 'Vestiaire',
      labelKey: isWorkshopWardrobe ? 'shellUi.costumeWorkshopTab' : 'poles.tabVestiaire',
      icon: isWorkshopWardrobe ? <XiloChisel size={12} /> : <XiloHanger size={12} />,
      onClick: go('mon-espace', 'vestiaire')
    },
    { id: 'atelier', label: 'Atelier', labelKey: 'poles.tabAtelier', icon: <XiloChisel size={12} />, onClick: go('mon-espace', 'atelier') }
  ];
}

/**
 * Détermine si le compte courant dispose d'un accès privilégié contournant l'écran d'archive.
 */
export function isPrivilegedShellAccess(currentProfile, effectiveMasterKey, effectiveIsSuperAdmin) {
  return Boolean(
    effectiveMasterKey ||
    effectiveIsSuperAdmin ||
    currentProfile?.isSystemAdmin === true ||
    ['mestre', 'super-admin', 'admin'].includes(String(currentProfile?.role || '').toLowerCase())
  );
}
