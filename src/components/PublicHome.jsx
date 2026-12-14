import React from 'react';
import { doc, updateDoc, increment } from 'firebase/firestore';
import { db } from '../firebase';
import { saveVitrineSettings } from '../services/commsStudioVitrineService';
import { usePublicThemeContext } from './PublicThemeProvider';
import { usePublicEvents } from '../hooks/usePublicEvents';
import { useTranslation } from './LanguageContext';
import PublicEventCard from './public/PublicEventCard';
import PublicEventDetails from './public/PublicEventDetails';
import PublicPhotoGallery from './public/PublicPhotoGallery';
import PublicNewsletterForm from './public/PublicNewsletterForm';
import PublicRecruitmentSection from './public/PublicRecruitmentSection';
import PublicVieAssociativeSection from './public/PublicVieAssociativeSection';
import PublicProDocsSection from './public/PublicProDocsSection';
import PublicRichText from './public/PublicRichText';
import PublicSeoHead from './public/PublicSeoHead';
import PublicWatermarkLogo from './public/PublicWatermarkLogo';
import PublicMaintenancePage from './public/PublicMaintenancePage';
import PublicBookingModal from './public/PublicBookingModal';
import PublicLanguageSwitcher from './public/PublicLanguageSwitcher';
import PublicSocialLinksList from './public/PublicSocialLinksList';
import TenantNotFound from './TenantNotFound';
import { canPreviewVitrineDraft } from '../utils/permissionUtils';
import { isDemoMode } from '../demo/demoManager';
import { buildOrganizadorMemberUrl } from '../utils/vitrineLockUtils';
import { DEFAULT_VITRINE_TEXTS } from '../constants/associationPublicThemeDefaults';
import { resolveVitrineText, resolveVitrineUniversePresets } from '../utils/vitrineUniverseDefaults';
import { XiloMegaphone } from './XiloIcons';

/**
 * Convertit une URL YouTube ou Vimeo classique en URL embed sécurisée pour iframe.
 */
const getEmbedVideoUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  try {
    if (url.includes('youtube.com/watch')) {
      const videoId = new URL(url).searchParams.get('v');
      return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
    }
    if (url.includes('youtu.be/')) {
      const videoId = url.split('youtu.be/')[1]?.split('?')[0];
      return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
    }
    if (url.includes('youtube.com/embed/')) return url;
    if (url.includes('vimeo.com/')) {
      const videoId = url.split('vimeo.com/')[1]?.split('?')[0];
      return videoId ? `https://player.vimeo.com/video/${videoId}` : null;
    }
  } catch {
    console.warn('Format URL vidéo non reconnu :', url);
  }
  return null;
};

/**
 * Page d'accueil Vitrine Publique (`Mostrador`, One-Page) 100 % accessible en mode anonyme,
 * bilingue (`FR` | `PT-BR`) et marque blanche multi-univers.
 */
export default function PublicHome({
  groupId,
  user,
  profileData,
  permissionsMatrice,
  effectiveUserTags = [],
  isAdministrativeUser,
  associationName,
  branding,
  onNavigateToApp,
  onNavigateToLogin
}) {
  const { t, locale } = useTranslation();
  const { publicTheme, loading: loadingTheme, error: themeError } = usePublicThemeContext();
  const { events: _publicEvents, upcomingEvents = [], pastEvents = [], loading: loadingEvents } = usePublicEvents(groupId);
  const [selectedEventDetails, setSelectedEventDetails] = React.useState(null);
  const [isBookingModalOpen, setIsBookingModalOpen] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  // Suivi anonyme des vues de la vitrine
  React.useEffect(() => {
    if (groupId) {
      const sessionKey = 'visited_vitrine_' + groupId;
      if (!sessionStorage.getItem(sessionKey)) {
        sessionStorage.setItem(sessionKey, 'true');
        updateDoc(doc(db, 'associations', groupId), {
          vitrineViews: increment(1)
        }).catch((err) => console.error('Erreur incrementation vitrineViews:', err));
      }
    }
  }, [groupId]);

  const logoSrc = branding?.logoUrl || publicTheme?.logoUrl || '';
  const groupTitle = associationName || publicTheme?.associationName || t('vitrine.public.defaultAssociationTitle');
  const isPublished = publicTheme?.isPublished !== false;

  const userProfileToTest = profileData || {
    role: user ? (isAdministrativeUser ? 'admin' : 'membre') : null,
    isSystemAdmin: Boolean(isAdministrativeUser)
  };
  const canPreviewDraft = canPreviewVitrineDraft(userProfileToTest, permissionsMatrice, effectiveUserTags);
  const isAdminUser = Boolean(user && canPreviewDraft);

  const handleQuickPublish = async () => {
    if (!groupId) return;
    try {
      setPublishing(true);
      await saveVitrineSettings({ groupId, assocPatch: { publicTheme: { ...publicTheme, isPublished: true } } });
    } catch (err) {
      console.error('Erreur lors de la publication rapide de la vitrine:', err);
    } finally {
      setPublishing(false);
    }
  };

  if (loadingTheme) {
    return (
      <div
        className="min-h-screen w-full flex flex-col items-center justify-center p-6 text-center select-none"
        style={{ backgroundColor: 'var(--public-bg, #F4ECD8)', color: 'var(--public-text, #181716)' }}
      >
        <div className="relative w-14 h-14 animate-spin mb-4">
          <div className="absolute inset-0 rounded-full border-4 border-amber-300/40 animate-pulse" />
          <div className="absolute inset-0 rounded-full border-4 border-t-amber-800 border-r-transparent border-b-transparent border-l-transparent" />
        </div>
        <span className="font-black text-xs uppercase tracking-widest text-amber-900 animate-pulse">
          {t('vitrine.public.loadingVitrine')}
        </span>
      </div>
    );
  }

  if (themeError === 'NOT_FOUND') {
    return <TenantNotFound />;
  }

  if (!isPublished && !isAdminUser) {
    return (
      <>
        <PublicSeoHead publicTheme={publicTheme} associationName={groupTitle} branding={branding} />
        <PublicMaintenancePage
          associationName={groupTitle}
          logoUrl={logoSrc}
          publicTheme={publicTheme}
          onOpenLogin={onNavigateToLogin}
        />
      </>
    );
  }

  const universePresets = resolveVitrineUniversePresets(publicTheme, locale);
  const vitrineTexts = publicTheme?.vitrineTexts || {};
  const heroImage = publicTheme?.publicHeroImage || '';
  const heroOverlayOpacity = publicTheme?.heroOverlayOpacity !== undefined ? Number(publicTheme.heroOverlayOpacity) : 25;
  const rawCatchphrase = publicTheme?.publicCatchphrase || publicTheme?.heroCatchphrase || vitrineTexts?.accrocheHero || vitrineTexts?.accrochePresentation || '';
  const catchphrase = resolveVitrineText(rawCatchphrase, DEFAULT_VITRINE_TEXTS.accrochePresentation, universePresets.catchphrase);
  const descriptionText = publicTheme?.publicDescription?.trim() || universePresets.description;
  const embedVideoUrl = getEmbedVideoUrl(publicTheme?.publicVideoLink);

  const titrePresentation = resolveVitrineText(vitrineTexts.titrePresentation, DEFAULT_VITRINE_TEXTS.titrePresentation, t('vitrine.public.defaultTitrePresentation'));
  const navRecrutementLabel = resolveVitrineText(vitrineTexts.titreRecrutement || publicTheme?.titreRecrutement, DEFAULT_VITRINE_TEXTS.titreRecrutement, t('vitrine.public.navRecruitment'));
  const navGalerieLabel = resolveVitrineText(vitrineTexts.titreGalerie, DEFAULT_VITRINE_TEXTS.titreGalerie, t('vitrine.public.navGallery'));
  const titreAgenda = resolveVitrineText(vitrineTexts.titreAgenda, DEFAULT_VITRINE_TEXTS.titreAgenda, t('vitrine.public.defaultTitreAgenda'));
  const accrocheAgenda = resolveVitrineText(vitrineTexts.accrocheAgenda, DEFAULT_VITRINE_TEXTS.accrocheAgenda, t('vitrine.public.defaultAccrocheAgenda'));
  const badgeProgrammer = resolveVitrineText(vitrineTexts.badgeProgrammer, DEFAULT_VITRINE_TEXTS.badgeProgrammer, t('vitrine.public.defaultBadgeProgrammer'));
  const titreProgrammer = resolveVitrineText(vitrineTexts.titreProgrammer, DEFAULT_VITRINE_TEXTS.titreProgrammer, t('vitrine.public.defaultTitreProgrammer'));
  const accrocheProgrammer = resolveVitrineText(vitrineTexts.accrocheProgrammer, DEFAULT_VITRINE_TEXTS.accrocheProgrammer, t('vitrine.public.defaultAccrocheProgrammer'));
  const titreFormats = resolveVitrineText(vitrineTexts.titreFormats, DEFAULT_VITRINE_TEXTS.titreFormats, t('vitrine.public.defaultTitreFormats'));
  const titreContactReseaux = resolveVitrineText(vitrineTexts.titreContactReseaux, DEFAULT_VITRINE_TEXTS.titreContactReseaux, t('vitrine.public.defaultTitreContactReseaux'));
  const accrocheContactReseaux = resolveVitrineText(vitrineTexts.accrocheContactReseaux, DEFAULT_VITRINE_TEXTS.accrocheContactReseaux, t('vitrine.public.defaultAccrocheContactReseaux'));
  const boutonHeroProgrammer = resolveVitrineText(vitrineTexts.boutonHeroProgrammer, DEFAULT_VITRINE_TEXTS.boutonHeroProgrammer, t('vitrine.public.defaultBoutonHeroProgrammer'));

  const enableOrganizerSection = publicTheme?.enableOrganizerSection !== false;
  const performanceFormats = publicTheme?.publicPerformanceFormats || '';
  const contactEmail = publicTheme?.publicContactEmail || '';
  const contactPhone = publicTheme?.publicContactPhone || '';
  const socialLinks = publicTheme?.socialLinks || {};

  const heroCtaText = resolveVitrineText(publicTheme?.heroCtaText, 'Prochaines dates', t('vitrine.public.defaultHeroCtaText'));
  const heroCtaLink = publicTheme?.heroCtaLink?.trim() || '#agenda';
  const showHeroCtaIcon = publicTheme?.showHeroCtaIcon !== false;
  const heroCtaIcon = publicTheme?.heroCtaIcon !== undefined ? publicTheme.heroCtaIcon : '📅';
  const afficherNewsletter = publicTheme?.afficherNewsletter !== false;

  const scrollToSection = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };
  const isLocalHost = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const memberSpaceHref = buildOrganizadorMemberUrl(groupId, { isLocal: isLocalHost, isDemo: isDemoMode() });
  const handleMemberSpaceClick = (e) => {
    if ((isLocalHost || isDemoMode()) && (onNavigateToApp || onNavigateToLogin)) {
      e.preventDefault();
      (onNavigateToApp || onNavigateToLogin)();
    }
  };

  return (
    <>
      <PublicSeoHead publicTheme={publicTheme} associationName={groupTitle} branding={branding} />
      <PublicWatermarkLogo logoSrc={logoSrc} altText={groupTitle} />

      {/* Bannière flottante Mode Brouillon (Admin connecté uniquement) */}
      {!isPublished && isAdminUser && (
        <div className="bg-gradient-to-r from-red-800 via-amber-700 to-red-900 text-white px-4 py-2.5 shadow-lg flex flex-wrap items-center justify-between gap-3 text-xs font-bold sticky top-0 z-[60] select-none border-b-2 border-encre-noire animate-fade-in">
          <div className="flex items-center gap-2">
            <span className="text-base animate-pulse">⚠️</span>
            <span>
              <strong>{t('vitrine.public.draftBannerPrefix')}</strong> {t('vitrine.public.draftBannerText')}
            </span>
          </div>
          <button
            type="button"
            disabled={publishing}
            onClick={handleQuickPublish}
            className="bg-white text-stone-950 font-black uppercase text-[10px] tracking-wider px-3.5 py-1.5 rounded-md shadow-xs hover:bg-amber-300 active:scale-95 transition-all cursor-pointer shrink-0 border border-encre-noire flex items-center gap-1"
          >
            <span>{publishing ? t('vitrine.public.publishingNow') : `🌍 ${t('vitrine.public.publishNowBtn')}`}</span>
          </button>
        </div>
      )}

      <div
        className="min-h-screen flex flex-col transition-colors duration-300 selection:bg-stone-200 public-paper-bg"
        style={{
          fontFamily: 'var(--public-font-body, sans-serif)',
          backgroundColor: 'var(--public-bg, #F4ECD8)',
          color: 'var(--public-text, #181716)'
        }}
      >
        {/* EN-TÊTE / NAVIGATION */}
        <header className="sticky top-[var(--og-demo-banner-h,0px)] z-50 bg-[#faf6ee]/95 backdrop-blur-md border-b border-stone-200/80 shadow-xs transition-all">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
            <div
              className="flex items-center gap-3 cursor-pointer group select-none min-w-0"
              onClick={() => scrollToSection('hero')}
            >
              {logoSrc && (
                <img
                  src={logoSrc}
                  alt={t('vitrine.public.logoAlt', { name: groupTitle })}
                  className="w-9 h-9 object-contain select-none transition-transform group-hover:scale-105 shrink-0"
                />
              )}
              <span
                className="text-lg font-bold tracking-tight truncate"
                style={{
                  fontFamily: 'var(--public-font-heading, sans-serif)',
                  color: 'var(--public-primary, #8B2A1A)'
                }}
              >
                {groupTitle}
              </span>
            </div>

            {/* Navigation Ordinateur */}
            <nav className="hidden md:flex items-center gap-5">
              {publicTheme?.afficherPresentation !== false && (
                <button type="button" onClick={() => scrollToSection('presentation')} className="text-xs font-bold uppercase tracking-wider text-stone-600 hover:text-[var(--public-primary,#8B2A1A)] transition-colors cursor-pointer">
                  {titrePresentation}
                </button>
              )}
              {publicTheme?.afficherRecrutement !== false && (
                <button type="button" onClick={() => scrollToSection('recrutement')} className="text-xs font-bold uppercase tracking-wider text-stone-600 hover:text-[var(--public-primary,#8B2A1A)] transition-colors cursor-pointer">
                  {navRecrutementLabel}
                </button>
              )}
              {publicTheme?.afficherGalerie !== false && (
                <button type="button" onClick={() => scrollToSection('galerie')} className="text-xs font-bold uppercase tracking-wider text-stone-600 hover:text-[var(--public-primary,#8B2A1A)] transition-colors cursor-pointer">
                  {navGalerieLabel}
                </button>
              )}
              {publicTheme?.afficherAgenda !== false && (
                <button type="button" onClick={() => scrollToSection('agenda')} className="text-xs font-bold uppercase tracking-wider text-stone-600 hover:text-[var(--public-primary,#8B2A1A)] transition-colors cursor-pointer">
                  {titreAgenda}
                </button>
              )}
              {enableOrganizerSection && (
                <button type="button" onClick={() => scrollToSection('programmer')} className="text-xs font-bold uppercase tracking-wider text-stone-600 hover:text-[var(--public-primary,#8B2A1A)] transition-colors cursor-pointer">
                  {titreProgrammer}
                </button>
              )}
            </nav>

            {/* Bascule Langue, Espace Membre & Menu Mobile */}
            <div className="flex items-center gap-2 shrink-0">
              <PublicLanguageSwitcher />

              <a
                href={memberSpaceHref}
                onClick={handleMemberSpaceClick}
                className="text-xs font-bold uppercase tracking-wider px-3 py-2 rounded-md border border-stone-300 text-stone-700 bg-stone-100 hover:bg-stone-200 transition-all cursor-pointer shadow-xs active:scale-95 flex items-center gap-1.5"
              >
                <span>🔒 {t('vitrine.public.memberSpaceBtn')}</span>
              </a>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="md:hidden p-2 rounded-md border border-stone-300 text-stone-700 hover:bg-stone-200 transition-all cursor-pointer flex items-center justify-center w-9 h-9 font-black text-sm"
                aria-label={t('vitrine.public.mobileMenuAria')}
              >
                {mobileMenuOpen ? '✕' : '☰'}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="md:hidden border-t border-stone-200 bg-[#faf6ee] p-4 flex flex-col gap-3 shadow-xl animate-fade-in text-left">
              {publicTheme?.afficherPresentation !== false && (
                <button type="button" onClick={() => { scrollToSection('presentation'); setMobileMenuOpen(false); }} className="text-xs font-bold uppercase tracking-wider text-stone-700 hover:text-[var(--public-primary,#8B2A1A)] text-left py-1.5 border-b border-stone-200/60 cursor-pointer">
                  👉 {titrePresentation}
                </button>
              )}
              {publicTheme?.afficherRecrutement !== false && (
                <button type="button" onClick={() => { scrollToSection('recrutement'); setMobileMenuOpen(false); }} className="text-xs font-bold uppercase tracking-wider text-stone-700 hover:text-[var(--public-primary,#8B2A1A)] text-left py-1.5 border-b border-stone-200/60 cursor-pointer">
                  <span className="flex items-center gap-1.5">
                    <XiloMegaphone size={14} className="text-cordel-wood shrink-0" />
                    <span>{navRecrutementLabel}</span>
                  </span>
                </button>
              )}
              {publicTheme?.afficherGalerie !== false && (
                <button type="button" onClick={() => { scrollToSection('galerie'); setMobileMenuOpen(false); }} className="text-xs font-bold uppercase tracking-wider text-stone-700 hover:text-[var(--public-primary,#8B2A1A)] text-left py-1.5 border-b border-stone-200/60 cursor-pointer">
                  📸 {navGalerieLabel}
                </button>
              )}
              {publicTheme?.afficherAgenda !== false && (
                <button type="button" onClick={() => { scrollToSection('agenda'); setMobileMenuOpen(false); }} className="text-xs font-bold uppercase tracking-wider text-stone-700 hover:text-[var(--public-primary,#8B2A1A)] text-left py-1.5 border-b border-stone-200/60 cursor-pointer">
                  📅 {titreAgenda}
                </button>
              )}
              {enableOrganizerSection && (
                <button type="button" onClick={() => { scrollToSection('programmer'); setMobileMenuOpen(false); }} className="text-xs font-bold uppercase tracking-wider text-stone-700 hover:text-[var(--public-primary,#8B2A1A)] text-left py-1.5 cursor-pointer">
                  🎪 {titreProgrammer}
                </button>
              )}
            </div>
          )}
        </header>

        {/* BLOC 1 — HERO */}
        <section
          id="hero"
          className="relative overflow-hidden min-h-[60vh] sm:min-h-[72vh] py-24 sm:py-36 md:py-44 flex items-center justify-center bg-cover bg-center border-b border-stone-200/60 transition-all duration-300"
          style={{ backgroundImage: heroImage ? `url(${heroImage})` : 'none' }}
        >
          {heroImage && (
            <div
              className="absolute inset-0 bg-black pointer-events-none transition-opacity duration-300 z-0"
              style={{ opacity: heroOverlayOpacity / 100 }}
            />
          )}

          <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center flex flex-col items-center gap-7 relative z-10 w-full">
            <h1
              className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight max-w-4xl leading-tight drop-shadow-xl"
              style={{
                fontFamily: 'var(--public-font-heading, sans-serif)',
                color: heroImage ? '#FFFFFF' : 'var(--public-primary, #8B2A1A)',
                textShadow: heroImage ? '0 3px 12px rgba(0,0,0,0.85), 0 1px 4px rgba(0,0,0,0.9)' : 'none'
              }}
            >
              {groupTitle}
            </h1>

            <p
              className={heroImage ? 'text-base sm:text-xl text-white max-w-2xl leading-relaxed font-semibold drop-shadow-md' : 'text-base sm:text-xl text-stone-700 max-w-2xl leading-relaxed font-medium'}
              style={{
                fontFamily: 'var(--public-font-body, sans-serif)',
                textShadow: heroImage ? '0 2px 8px rgba(0,0,0,0.85), 0 1px 3px rgba(0,0,0,0.9)' : 'none'
              }}
            >
              {catchphrase}
            </p>

            <div className="mt-4 flex flex-wrap justify-center gap-4">
              {heroCtaLink && (
                heroCtaLink.startsWith('#') ? (
                  <button
                    type="button"
                    onClick={() => scrollToSection(heroCtaLink.substring(1))}
                    className="px-6 py-3.5 text-sm font-bold uppercase tracking-wider rounded-lg shadow-xl hover:brightness-110 active:scale-95 transition-all cursor-pointer flex items-center gap-2"
                    style={{
                      backgroundColor: 'var(--public-btn-bg, var(--public-primary, #8B2A1A))',
                      color: 'var(--public-btn-text, #FFFFFF)',
                      fontFamily: 'var(--public-font-heading, sans-serif)'
                    }}
                  >
                    {showHeroCtaIcon && heroCtaIcon && <span>{heroCtaIcon}</span>}
                    <span>{heroCtaText}</span>
                  </button>
                ) : (
                  <a
                    href={heroCtaLink}
                    target={heroCtaLink.startsWith('http') ? '_blank' : '_self'}
                    rel={heroCtaLink.startsWith('http') ? 'noopener noreferrer' : undefined}
                    className="px-6 py-3.5 text-sm font-bold uppercase tracking-wider rounded-lg shadow-xl hover:brightness-110 active:scale-95 transition-all cursor-pointer flex items-center gap-2"
                    style={{
                      backgroundColor: 'var(--public-btn-bg, var(--public-primary, #8B2A1A))',
                      color: 'var(--public-btn-text, #FFFFFF)',
                      fontFamily: 'var(--public-font-heading, sans-serif)'
                    }}
                  >
                    {showHeroCtaIcon && heroCtaIcon && <span>{heroCtaIcon}</span>}
                    <span>{heroCtaText}</span>
                  </a>
                )
              )}

              {enableOrganizerSection && (
                <button
                  type="button"
                  onClick={() => scrollToSection('programmer')}
                  className="px-6 py-3.5 text-sm font-bold uppercase tracking-wider text-white rounded-lg shadow-xl hover:brightness-110 active:scale-95 transition-all cursor-pointer flex items-center gap-2"
                  style={{
                    backgroundColor: 'var(--public-secondary, #15803D)',
                    fontFamily: 'var(--public-font-heading, sans-serif)'
                  }}
                >
                  <span>🎪</span>
                  <span>{boutonHeroProgrammer}</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* BLOC 2 — PRÉSENTATION */}
        <section id="presentation" className="py-16 sm:py-20 bg-[#faf6ee]/70 backdrop-blur-xs border-b border-stone-200/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-8 flex flex-col gap-10">
            <div className="text-center flex flex-col items-center gap-3">
              <h2
                className="text-3xl sm:text-4xl font-extrabold tracking-tight uppercase"
                style={{
                  fontFamily: 'var(--public-font-heading, sans-serif)',
                  color: 'var(--public-primary, #8B2A1A)'
                }}
              >
                {titrePresentation}
              </h2>
              <div className="w-20 h-1 rounded-full" style={{ backgroundColor: 'var(--public-secondary, #15803D)' }} />
            </div>

            {descriptionText && (
              <PublicRichText
                content={descriptionText}
                className="text-base sm:text-lg lg:text-xl leading-relaxed text-stone-700 text-justify sm:text-center max-w-5xl w-full mx-auto px-2 sm:px-4 font-medium"
                style={{ fontFamily: 'var(--public-font-body, sans-serif)' }}
              />
            )}

            {embedVideoUrl && (
              <div className="w-full max-w-5xl mx-auto rounded-2xl overflow-hidden shadow-2xl border border-stone-200 bg-black aspect-video">
                <iframe
                  src={embedVideoUrl}
                  title={t('vitrine.public.presentationVideoTitle')}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            )}
          </div>
        </section>

        <PublicVieAssociativeSection publicTheme={publicTheme} />
        <PublicRecruitmentSection publicTheme={publicTheme} />
        {publicTheme?.afficherGalerie !== false && (
          <PublicPhotoGallery photos={publicTheme?.galleryPhotos} publicTheme={publicTheme} />
        )}

        {/* BLOC 3 — AGENDA PUBLIC */}
        {publicTheme?.afficherAgenda !== false && (
          <section id="agenda" className="py-16 bg-stone-50 border-b border-stone-200/60">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col gap-12 text-left">
              <div className="text-center flex flex-col items-center gap-3">
                <h2
                  className="text-3xl font-extrabold tracking-tight uppercase"
                  style={{
                    fontFamily: 'var(--public-font-heading, sans-serif)',
                    color: 'var(--public-primary, #8B2A1A)'
                  }}
                >
                  {titreAgenda}
                </h2>
                <div className="w-16 h-1 rounded-full" style={{ backgroundColor: 'var(--public-secondary, #15803D)' }} />
                <p className="text-sm text-stone-500 max-w-md">{accrocheAgenda}</p>
              </div>

              {loadingEvents ? (
                <div className="py-12 text-center text-xs uppercase font-bold tracking-widest text-stone-400 animate-pulse">
                  ⏳ {t('vitrine.public.loadingPublicDates')}
                </div>
              ) : (
                <div className="flex flex-col gap-12">
                  <div className="flex flex-col gap-4">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-stone-800 flex items-center gap-2 border-b border-stone-200 pb-2">
                      <span>🎺 {t('vitrine.public.upcomingDatesHeading')}</span>
                    </h3>

                    {upcomingEvents.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {upcomingEvents.map((evt) => (
                          <PublicEventCard
                            key={evt.id}
                            event={evt}
                            isPast={false}
                            onClickDetails={(selectedEvt) => setSelectedEventDetails(selectedEvt)}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="py-8 px-6 rounded-xl border border-dashed border-stone-300 bg-white text-center flex flex-col items-center gap-2 max-w-md mx-auto">
                        <span className="text-2xl">🎺</span>
                        <p className="text-xs font-bold text-stone-600">{t('vitrine.public.noUpcomingDates')}</p>
                      </div>
                    )}
                  </div>

                  {pastEvents.length > 0 && (
                    <div className="flex flex-col gap-4 pt-4 border-t border-stone-200">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-stone-200 pb-2">
                        <h3 className="text-sm font-extrabold uppercase tracking-wider text-stone-800 flex items-center gap-2">
                          <span>📸 {t('vitrine.public.pastPerformancesHeading')}</span>
                        </h3>
                        <span className="text-[11px] font-semibold text-stone-500">
                          {t('vitrine.public.pastPerformancesShareHint')}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {pastEvents.map((evt) => (
                          <PublicEventCard
                            key={evt.id}
                            event={evt}
                            isPast={true}
                            onClickDetails={(selectedEvt) => setSelectedEventDetails(selectedEvt)}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* BLOC 4 — ESPACE ORGANISATEUR & PROGRAMMATEURS */}
        {enableOrganizerSection && (
          <section
            id="programmer"
            className="py-16 border-b border-stone-200/60 relative overflow-hidden"
            style={{ backgroundColor: 'color-mix(in srgb, var(--public-secondary, #15803D) 6%, white 94%)' }}
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col gap-12">
              <div className="text-center flex flex-col items-center gap-3">
                <span
                  className="text-xs font-bold uppercase tracking-widest px-3 py-1 rounded text-white shadow-xs"
                  style={{ backgroundColor: 'var(--public-secondary, #15803D)' }}
                >
                  {badgeProgrammer}
                </span>
                <h2
                  className="text-3xl sm:text-4xl font-extrabold tracking-tight uppercase"
                  style={{
                    fontFamily: 'var(--public-font-heading, sans-serif)',
                    color: 'var(--public-primary, #8B2A1A)'
                  }}
                >
                  {titreProgrammer}
                </h2>
                <div className="w-16 h-1 rounded-full" style={{ backgroundColor: 'var(--public-primary, #8B2A1A)' }} />
                <p className="text-sm text-stone-600 max-w-xl">{accrocheProgrammer}</p>
              </div>

              <div className={`grid grid-cols-1 md:grid-cols-2 ${afficherNewsletter ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-8`}>
                {/* Formats de prestations */}
                <div className="bg-white rounded-xl border border-stone-200 p-6 sm:p-8 shadow-sm flex flex-col gap-5">
                  <h3
                    className="text-xl font-bold border-b border-stone-100 pb-3 flex items-center gap-2"
                    style={{
                      fontFamily: 'var(--public-font-heading, sans-serif)',
                      color: 'var(--public-primary, #8B2A1A)'
                    }}
                  >
                    <span>🥁 {titreFormats}</span>
                  </h3>

                  {performanceFormats ? (
                    <PublicRichText
                      content={performanceFormats}
                      className="text-xs sm:text-sm text-stone-700 leading-relaxed"
                      style={{ fontFamily: 'var(--public-font-body, sans-serif)' }}
                    />
                  ) : (
                    <ul className="space-y-4 text-xs sm:text-sm text-stone-700">
                      <li className="flex items-start gap-3">
                        <span className="w-2 h-2 rounded-full mt-2 shrink-0" style={{ backgroundColor: 'var(--public-secondary, #15803D)' }} />
                        <div>
                          <strong className="text-stone-900 block font-bold">{t('vitrine.public.formatFestivalsTitle')}</strong>
                          {t('vitrine.public.formatFestivalsDesc')}
                        </div>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="w-2 h-2 rounded-full mt-2 shrink-0" style={{ backgroundColor: 'var(--public-secondary, #15803D)' }} />
                        <div>
                          <strong className="text-stone-900 block font-bold">{t('vitrine.public.formatCulturalTitle')}</strong>
                          {t('vitrine.public.formatCulturalDesc')}
                        </div>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="w-2 h-2 rounded-full mt-2 shrink-0" style={{ backgroundColor: 'var(--public-secondary, #15803D)' }} />
                        <div>
                          <strong className="text-stone-900 block font-bold">{t('vitrine.public.formatPrivateTitle')}</strong>
                          {t('vitrine.public.formatPrivateDesc')}
                        </div>
                      </li>
                    </ul>
                  )}
                </div>

                {/* Contact & Réseaux sociaux */}
                <div className="bg-white rounded-xl border border-stone-200 p-6 sm:p-8 shadow-sm flex flex-col justify-between gap-6">
                  <div className="flex flex-col gap-4">
                    <h3
                      className="text-xl font-bold border-b border-stone-100 pb-3 flex items-center gap-2"
                      style={{
                        fontFamily: 'var(--public-font-heading, sans-serif)',
                        color: 'var(--public-primary, #8B2A1A)'
                      }}
                    >
                      <span>📞 {titreContactReseaux}</span>
                    </h3>

                    <p
                      className="text-xs sm:text-sm text-stone-600 font-medium leading-relaxed"
                      style={{ fontFamily: 'var(--public-font-body, sans-serif)' }}
                    >
                      {accrocheContactReseaux}
                    </p>

                    <PublicSocialLinksList
                      socialLinks={socialLinks}
                      variant="card"
                      headingLabel={t('vitrine.public.ourSocialNetworks')}
                    />
                  </div>

                  <div className="border-t border-stone-100 pt-5 flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={() => setIsBookingModalOpen(true)}
                      className="w-full py-3.5 px-6 text-sm font-bold uppercase tracking-wider rounded-lg shadow-md hover:brightness-110 active:scale-95 transition-all text-center flex items-center justify-center gap-2 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--public-btn-bg, var(--public-primary, #8B2A1A))',
                        color: 'var(--public-btn-text, #FFFFFF)',
                        fontFamily: 'var(--public-font-heading, sans-serif)'
                      }}
                    >
                      <span>📅</span>
                      <span>{t('vitrine.public.requestQuoteCta')}</span>
                    </button>

                    <div className="flex flex-wrap justify-center sm:justify-between items-center gap-2 text-xs text-stone-600 font-medium pt-1">
                      {contactEmail && (
                        <a href={`mailto:${contactEmail}`} className="truncate hover:underline">
                          📧 {contactEmail}
                        </a>
                      )}
                      {contactPhone && (
                        <a href={`tel:${contactPhone}`} className="hover:underline font-semibold">
                          📞 {contactPhone}
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <PublicNewsletterForm groupId={groupId} variant="card" publicTheme={publicTheme} />
              </div>

              <PublicProDocsSection publicTheme={publicTheme} />
            </div>
          </section>
        )}

        {/* BLOC 5 — PIED DE PAGE */}
        <footer className="mt-auto bg-stone-900 text-stone-300 py-12 border-t border-stone-800">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-8 text-center md:text-left">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-center md:justify-start gap-4">
                {logoSrc && (
                  <img
                    src={logoSrc}
                    alt={t('vitrine.public.logoAlt', { name: groupTitle })}
                    className="w-16 h-16 object-contain select-none"
                  />
                )}
                <span
                  className="text-3xl font-bold tracking-tight text-white"
                  style={{ fontFamily: 'var(--public-font-heading, sans-serif)' }}
                >
                  {groupTitle}
                </span>
              </div>
            </div>

            <div className="flex flex-col items-center md:items-end gap-3">
              <PublicSocialLinksList socialLinks={socialLinks} variant="footer" />

              <div className="flex items-center gap-4 text-xs">
                <span className="text-stone-500">
                  {t('vitrine.public.poweredByPrefix')}{' '}
                  <strong className="text-stone-300 font-semibold">O Girador</strong>
                </span>

                <a
                  href={memberSpaceHref}
                  onClick={handleMemberSpaceClick}
                  className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700 transition-colors cursor-pointer"
                >
                  🔒 {t('vitrine.public.memberAccessBtn')}
                </a>
              </div>
            </div>
          </div>
        </footer>

        {selectedEventDetails && (
          <PublicEventDetails
            event={selectedEventDetails}
            onClose={() => setSelectedEventDetails(null)}
          />
        )}

        <PublicBookingModal
          isOpen={isBookingModalOpen}
          onClose={() => setIsBookingModalOpen(false)}
          groupId={groupId}
          associationName={groupTitle}
          publicTheme={publicTheme}
        />
      </div>
    </>
  );
}
