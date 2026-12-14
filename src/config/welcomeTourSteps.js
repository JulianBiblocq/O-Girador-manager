/**
 * Définition des 4 piliers de la modale de bienvenue (`WelcomeTourModal`)
 * 100 % internationalisés sous clés `welcomeTour.*` (FR | PT-BR, multi-univers).
 */

export const WELCOME_TOUR_OVERVIEW_CARDS = [
  { id: 'agenda', icon: '📅', titleKey: 'welcomeTour.cardAgendaTitle', descKey: 'welcomeTour.cardAgendaDesc' },
  { id: 'repertoire', icon: '📜', titleKey: 'welcomeTour.cardRepertoireTitle', descKey: 'welcomeTour.cardRepertoireDesc' },
  { id: 'varal', icon: '🧺', titleKey: 'welcomeTour.cardVaralTitle', descKey: 'welcomeTour.cardVaralDesc' },
  { id: 'profil', icon: '👤', titleKey: 'welcomeTour.cardProfilTitle', descKey: 'welcomeTour.cardProfilDesc' }
];

export const WELCOME_TOUR_STEPS = [
  {
    num: 1,
    icon: '📅',
    badgeKey: 'welcomeTour.step1.badge',
    titleKey: 'welcomeTour.step1.title',
    subtitleKey: 'welcomeTour.step1.subtitle',
    items: [
      { emoji: '📍', titleKey: 'welcomeTour.step1.item1Title', textKey: 'welcomeTour.step1.item1Text' },
      { emoji: '✅', titleKey: 'welcomeTour.step1.item2Title', textKey: 'welcomeTour.step1.item2Text' },
      { emoji: '🚗', titleKey: 'welcomeTour.step1.item3Title', textKey: 'welcomeTour.step1.item3Text' }
    ]
  },
  {
    num: 2,
    icon: '📜',
    badgeKey: 'welcomeTour.step2.badge',
    titleKey: 'welcomeTour.step2.title',
    subtitleKey: 'welcomeTour.step2.subtitle',
    items: [
      { emoji: '🥁', titleKey: 'welcomeTour.step2.item1Title', textKey: 'welcomeTour.step2.item1Text' },
      { emoji: '🎧', titleKey: 'welcomeTour.step2.item2Title', textKey: 'welcomeTour.step2.item2Text' },
      { emoji: '⚡', titleKey: 'welcomeTour.step2.item3Title', textKey: 'welcomeTour.step2.item3Text' }
    ]
  },
  {
    num: 3,
    icon: '🧺',
    badgeKey: 'welcomeTour.step3.badge',
    titleKey: 'welcomeTour.step3.title',
    subtitleKey: 'welcomeTour.step3.subtitle',
    items: [
      { emoji: '🎶', titleKey: 'welcomeTour.step3.item1Title', textKey: 'welcomeTour.step3.item1Text' },
      { emoji: '📚', titleKey: 'welcomeTour.step3.item2Title', textKey: 'welcomeTour.step3.item2Text' },
      { emoji: '📎', titleKey: 'welcomeTour.step3.item3Title', textKey: 'welcomeTour.step3.item3Text' }
    ]
  },
  {
    num: 4,
    icon: '👤',
    badgeKey: 'welcomeTour.step4.badge',
    titleKey: 'welcomeTour.step4.title',
    subtitleKey: 'welcomeTour.step4.subtitle',
    items: [
      { emoji: '🪪', titleKey: 'welcomeTour.step4.item1Title', textKey: 'welcomeTour.step4.item1Text' },
      { emoji: '✂️', titleKey: 'welcomeTour.step4.item2Title', textKey: 'welcomeTour.step4.item2Text' },
      { emoji: '👥', titleKey: 'welcomeTour.step4.item3Title', textKey: 'welcomeTour.step4.item3Text' }
    ]
  }
];
