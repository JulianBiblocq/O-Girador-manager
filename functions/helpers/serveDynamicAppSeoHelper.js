/**
 * Helper dédié de résolution linguistique (`FR` | `PT-BR`) et métadonnées SEO / OpenGraph
 * pour la Cloud Function HTTP `serveDynamicApp` (`Mostrador` & invitations `Organizador`).
 */

const { stripHtmlTags } = require("../seoDynamicHelper");
const {
  applyLocaleToHtml,
  buildInviteBotHtml,
  buildFallbackSeoHtml
} = require("./serveDynamicAppHtmlHelper");

const SEO_TEXTS = {
  fr: {
    defaultTitle: "O Girador | Plateforme de Gestion Associative",
    defaultDesc: "Espace adhérents : agenda, répétitions, vestiaire et vie du groupe.",
    inviteTitle: (name) => `Rejoindre ${name} sur O Girador`,
    vitrineTitle: (name) => `${name} | Site Officiel`,
    vitrineDesc: (name) => `Découvrez ${name} : actualités, prochaines dates, prestations et vie associative.`,
    appDesc: (name) => `Rejoignez ${name} : inscriptions, agenda, répétitions, vestiaire et vie de l'association.`
  },
  pt: {
    defaultTitle: "O Girador | Plataforma de Gestão Associativa",
    defaultDesc: "Espaço de integrantes: agenda, ensaios, figurino e vida do coletivo.",
    inviteTitle: (name) => `Participar de ${name} no O Girador`,
    vitrineTitle: (name) => `${name} | Site Oficial`,
    vitrineDesc: (name) => `Descubra ${name}: novidades, próximas apresentações, shows e vida associativa.`,
    appDesc: (name) => `Junte-se a ${name}: inscrições, agenda, ensaios, figurino e vida da associação.`
  }
};

/**
 * Normalise une chaîne de langue en paire `{ htmlLang, ogLocale, isPt }` ou `null`.
 */
function parseLocaleCandidate(raw) {
  const clean = String(raw || "").trim().toLowerCase();
  if (clean.startsWith("pt")) return { htmlLang: "pt-BR", ogLocale: "pt_BR", isPt: true };
  if (clean.startsWith("fr")) return { htmlLang: "fr", ogLocale: "fr_FR", isPt: false };
  return null;
}

/**
 * Résout la langue active :
 * - Avec un document `assocData` : `?lang=` > `defaultLanguage` / `language` / `locale` > devise `BRL` (`pt-BR`) > `'fr'`
 *   (sans retomber sur `Accept-Language`, afin de garantir une vitrine 100 % homogène dans la langue source du groupe).
 * - Sans `assocData` : `?lang=` > `Accept-Language` > `'fr'`.
 */
function resolveDynamicSeoLocale({ query = {}, assocData = null, acceptLanguage = "" } = {}) {
  const fromQuery = parseLocaleCandidate(query?.lang || query?.locale);
  if (fromQuery) return fromQuery;

  if (assocData && typeof assocData === "object") {
    const fromAssoc = parseLocaleCandidate(
      assocData.defaultLanguage || assocData.language || assocData.locale
    );
    if (fromAssoc) return fromAssoc;

    const currency = String(assocData.currency || assocData.devise || "").trim().toUpperCase();
    if (currency === "BRL") return { htmlLang: "pt-BR", ogLocale: "pt_BR", isPt: true };

    return { htmlLang: "fr", ogLocale: "fr_FR", isPt: false };
  }

  for (const part of String(acceptLanguage || "").split(",")) {
    const candidate = parseLocaleCandidate(part.split(";")[0]);
    if (candidate) return candidate;
  }

  return { htmlLang: "fr", ogLocale: "fr_FR", isPt: false };
}

/**
 * Construit les métadonnées SEO bilingues (`FR` / `PT-BR`) et multi-univers
 * à partir du document Firestore de l'association.
 */
function buildDynamicSeoMetadata({
  assocData = null,
  groupId = "",
  isInviteOrSignup = false,
  isVitrineRequest = false,
  primaryHostingDomain = "organizador.o-girador.com",
  localeInfo = { htmlLang: "fr", ogLocale: "fr_FR", isPt: false }
}) {
  const dict = localeInfo?.isPt ? SEO_TEXTS.pt : SEO_TEXTS.fr;
  const fallbackImage = `https://${primaryHostingDomain}/og-girador-frame.png`;
  if (!assocData || typeof assocData !== "object") {
    return {
      seoTitle: dict.defaultTitle,
      seoDesc: dict.defaultDesc,
      seoImage: fallbackImage,
      siteName: "O Girador"
    };
  }

  const assoName = assocData.nom || assocData.name || assocData.branding?.name || groupId;
  const combinedUrl = assocData.branding?.combinedLogoUrl || assocData.combinedLogoUrl;
  const memberImage = combinedUrl || assocData.branding?.logoUrl || assocData.logoUrl || assocData.coverUrl || fallbackImage;

  if (isInviteOrSignup) {
    return {
      seoTitle: dict.inviteTitle(assoName),
      seoDesc: dict.defaultDesc,
      seoImage: memberImage,
      siteName: "O Girador"
    };
  }

  if (isVitrineRequest) {
    const customTitle = String(assocData.seoTitle || assocData.publicTheme?.seoTitle || "").trim();
    const customDesc = stripHtmlTags(
      assocData.seoDescription ||
      assocData.publicTheme?.seoDescription ||
      assocData.publicTheme?.publicCatchphrase ||
      assocData.publicTheme?.publicDescription ||
      assocData.description ||
      ""
    );
    const vitrineImage = assocData.publicTheme?.publicHeroImage ||
      assocData.coverUrl ||
      assocData.branding?.logoUrl ||
      assocData.logoUrl ||
      combinedUrl ||
      fallbackImage;
    return {
      seoTitle: customTitle || dict.vitrineTitle(assoName),
      seoDesc: customDesc || dict.vitrineDesc(assoName),
      seoImage: vitrineImage,
      siteName: assoName || "O Girador"
    };
  }

  const appDesc = assocData.description
    ? stripHtmlTags(assocData.description).substring(0, 180)
    : dict.appDesc(assoName);
  return {
    seoTitle: `${assoName} | O Girador`,
    seoDesc: appDesc,
    seoImage: memberImage,
    siteName: "O Girador"
  };
}

module.exports = {
  resolveDynamicSeoLocale,
  buildDynamicSeoMetadata,
  applyLocaleToHtml,
  buildInviteBotHtml,
  buildFallbackSeoHtml
};
