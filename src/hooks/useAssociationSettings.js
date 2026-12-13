import { useState, useEffect, useCallback, useRef } from 'react';
import { doc, onSnapshot, setDoc, getDoc, deleteField } from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import imageCompression from 'browser-image-compression';
import { db, storage } from '../firebase';
import { DEFAULT_CUSTOM_CATEGORIES, batchMigrateUserCategories } from '../utils/categoryUtils';
import {
  DEFAULT_MARACATU_NOMENCLATURE,
  DEFAULT_MARACATU_NOMENCLATURE_ABBR,
  normalizeGroupNomenclature,
  normalizeGroupNomenclatureAbbr
} from '../constants/nomenclature';
import { DEFAULT_BATUCADA_NOMENCLATURE } from '../constants/universeNomenclaturePresets';
import {
  UNIVERSE_DEFAULT_INSTRUMENTS,
  getUniverseDefaultInstruments,
  getUniverseDefaultPupitreSpecialties,
  normalizeUniverseId
} from '../constants/universeDefaults';
import {
  DEFAULT_VITRINE_TEXTS,
  DEFAULT_PUBLIC_THEME
} from '../constants/associationPublicThemeDefaults';
import {
  resolvePupitreSpecialtiesMap,
  sanitizePupitreSpecialtiesForSave
} from '../utils/pupitreSpecialtiesUtils';
import { uploadDualCombinedSealsToStorage } from '../utils/shareUtils.js';
import { canonicalizeGroupId } from '../utils/tenantUtils';
import { mapLegalSettingsFromDoc, buildLegalSettingsPayload } from '../utils/associationLegalFields.js';
export { DEFAULT_VITRINE_TEXTS, DEFAULT_PUBLIC_THEME };
export { uploadCombinedSealToStorage, uploadDualCombinedSealsToStorage, generateCombinedSealBlob } from '../utils/shareUtils.js';

export const DEFAULT_FIELDS_CONFIG = {
  telephone: { key: "telephone", label: "Téléphone", enabled: true, filledBy: "member", isRequired: false },
  adresse: { key: "adresse", label: "Adresse physique", enabled: true, filledBy: "member", isRequired: false },
  surnom: { key: "surnom", label: "Surnom", enabled: true, filledBy: "member", isRequired: false },
  tailleTshirt: { key: "tailleTshirt", label: "Taille T-shirt", enabled: true, filledBy: "member", isRequired: false },
  taillePantalon: { key: "taillePantalon", label: "Taille Pantalon/Bas", enabled: true, filledBy: "member", isRequired: false },
  droitImage: { key: "droitImage", label: "Droit à l'image", enabled: true, filledBy: "member", isRequired: false },
  aptitudeMedicale: { key: "aptitudeMedicale", label: "Aptitude médicale", enabled: true, filledBy: "member", isRequired: false },
  lateralite: { key: "lateralite", label: "Latéralité (Gaucher/Droitier)", enabled: true, filledBy: "member", isRequired: false },
  dateNaissance: { key: "dateNaissance", label: "Date de naissance", enabled: true, filledBy: "member", isRequired: false },
  niveaux: { key: "niveaux", label: "Affichage des niveaux dans le trombinoscope", enabled: true, filledBy: "admin", isRequired: false }
};

export const DEFAULT_VARAL_CATEGORIES = [
  { id: 'Toadas', nom: 'Toadas', actif: true, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false },
  { id: 'Culture', nom: 'Culture', actif: true, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false },
  { id: 'TutosFabrication', nom: 'Tutos Fabrication', actif: true, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false },
  { id: 'PhotosPrestations', nom: 'Photos Prestations', actif: true, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false },
  { id: 'ComptesRendus', nom: 'Comptes-rendus & Administratif', actif: true, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: true },
  { id: 'TutorielsVideo', nom: 'Tutoriels Vidéo', actif: false, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false },
  { id: 'Administratif', nom: 'Administratif', actif: false, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false },
  { id: 'Costumerie', nom: 'Costumerie & Patrons', actif: false, activerUploadPublic: false, lienUploadPublic: '', activerOpaciteArchive: false }
];

export const DEFAULT_ENABLED_MODULES = {
  gouvernance: true,
  secretariat: true,
  tresorerie: true,
  logistique: true,
  lutherie: true,
  costumerie: true,
  diffusion: true,
  pedagogie: true,
  commandes: true,
  vestiaire: true, // Rétrocompatibilité
  covoiturage: true,
  studioSocial: true,
  reunions: true,
  forum: true,
  mestre: true, // Rétrocompatibilité
  monParcoursGlobal: true,
  monParcoursPercussion: true,
  monParcoursDanse: true,
  monParcoursChant: true,
  monParcoursAtelier: true,
  monParcoursCulture: true,
  defisEnLigne: false // Désactivé par défaut pour les adhérents standards
};

export const DEFAULT_MEMBER_TABS_VISIBILITY = {
  materiel: true,
  vestiaire: true,
  atelier: true,
  monParcours: true,
  repertoire: false, // Par défaut false pour les nouvelles assos, synchronisé avec features.repertoireEleves
  trombinoscope: true,
  varal: true,
  covoiturage: true
};

export const DEFAULT_ECOSYSTEM_ACCESS = {
  vitrine: true, sequenciador: true, dancador: true, hub: true, cantador: true, afinador: false
};

export const DEFAULT_INSTRUMENTS = UNIVERSE_DEFAULT_INSTRUMENTS.maracatu;

export const DEFAULT_BRANDING = {
  logoUrl: '',
  colors: {
    primary: '#8B2A1A',
    secondary: '#15803D',
    background: '#F4ECD8',
    text: '#181716'
  }
};

export function useAssociationSettings(groupId, isAuthorized, _onBack, t, initialAssociationData = null) {
  const hasSavedSpecialtiesRef = useRef(
    Boolean(
      initialAssociationData?.pupitreSpecialties
      && Object.keys(initialAssociationData.pupitreSpecialties).length > 0
    )
  );

  const [formData, setFormData] = useState(() => {
    const initUniverse = normalizeUniverseId(initialAssociationData?.universeId || initialAssociationData?.universe || 'maracatu');
    const initInstruments = getUniverseDefaultInstruments(initUniverse);
    const initLinked = initUniverse === 'batucada'
      ? [{ name: 'Surdos', instruments: ['Surdo 1', 'Surdo 2', 'Surdo 3'] }]
      : [];
    return {
      universeId: initUniverse,
      fieldsConfig: DEFAULT_FIELDS_CONFIG,
      customCategories: DEFAULT_CUSTOM_CATEGORIES,
      instrumentsDisponibles: initInstruments,
      linkedInstruments: initLinked,
      pupitreSpecialties: resolvePupitreSpecialtiesMap({
        universeId: initUniverse,
        instrumentsDisponibles: initInstruments,
        linkedInstruments: initLinked,
        pupitreSpecialties: initialAssociationData?.pupitreSpecialties
      }),
      varalCategories: [],
      sequenceurUrl: '',
      branding: {
        logoUrl: '',
        colors: { ...DEFAULT_BRANDING.colors }
      },
      // Thème dynamique pour le site vitrine public
      publicTheme: DEFAULT_PUBLIC_THEME,
      droitImageDocUrl: '',
      aptitudeMedicaleDocUrl: '',
      demanderDroitImage: false,
      demanderAttestationSante: false,
      majoriteFeminine: false,
      majorityFemale: false,
      indemniteKilometrique: 0,
      adresseLocal: '',
      pointRassemblementDefaut: '',
      enableCarpoolReimbursement: true,
      reimbursementRule: 'full_cars_only',
      defaultDepartureLocation: '',
      montantAdhesion: 0,
      optionsCotisation: [],
      lienPaiementExterne: '',
      instructionsPaiement: '',
      permissionsMatrice: { tresorerie: [], logistique: [], studio: [] },
      features: initialAssociationData?.features || { repertoireEleves: false },
      helloAssoSignatureKey: '',
      tagsDisponibles: [],
      agendaRequireInstrument: false,
      agendaEnableMaybeStatus: true,
      agendaEnableStageLayout: true,
      agendaEnableRevisionProgram: true,
      agendaEnableCarpool: true,
      agendaEnableFinance: true,
      agendaEnableInscriptions: true,
      workshopPollOtherPupitresPolicy: 'reconfirm',
      pupitresColors: { Mestre: '#8b2a1a' },
      saisonDebutMois: 9,
      exerciceDebutMois: 1,
      nomenclature: {
        maracatu: { ...DEFAULT_MARACATU_NOMENCLATURE },
        ...(initUniverse === 'batucada' ? { batucada: { ...DEFAULT_BATUCADA_NOMENCLATURE } } : {})
      },
      nomenclatureAbbr: {
        maracatu: { ...DEFAULT_MARACATU_NOMENCLATURE_ABBR }
      },
      nomenclaturePreset: initUniverse === 'batucada' ? 'batucada_standard' : 'traditional_baque_virado',
    eventTypes: ['prestation', 'repetition', 'stage', 'atelier', 'reunion'],
    eventTypeConfigs: {},
    wardrobeMemberMode: 'personal',
    enabledModules: DEFAULT_ENABLED_MODULES,
    memberTabsVisibility: DEFAULT_MEMBER_TABS_VISIBILITY,
    ecosystemAccess: DEFAULT_ECOSYSTEM_ACCESS,
    activerPresenceEnLigne: true,
    enableIndividualProgression: false,
    lieuxImportants: [],
    defaultLocationsByEventType: {},
    tagNotificationCommentairesEvenement: '',
    lienGoogleFormRecoltePhotos: '',
    lienRecoltePhotosExternes: '',
    // Bureau juridique officiel dynamique & Direction Artistique
    bureauMembres: [],
    directionArtistique: [],
    afficherMestriaPV: false,
    // Configuration Dynamique des E-mails & Expéditeur SaaS
    emailSenderName: '',
    emailReplyTo: '',
    emailDeliveryMode: 'ogirador',
    emailConnectionType: 'api',
    emailApiProvider: 'brevo',
    emailProviderApiKey: '',
    smtpHost: '',
    smtpPort: 587,
    smtpUser: '',
    smtpPassword: '',
    smtpSecure: 'tls',
    customEmailDomain: '',
    logisticsKits: [],
    defaultDropUrl: '',
    // Configuration de la vidéo à la une sur le tableau de bord (Accueil)
    videoALaUne: { url: '', titre: '', active: false },
    // Registre dynamique des playlists YouTube de l'association
    youtubePlaylists: [],
    youtubeApiKey: ''
  };
});

  const [logoFile, setLogoFile] = useState(null);
  const [heroImageFile, setHeroImageFile] = useState(null);
  const [dossierProPdfFile, setDossierProPdfFile] = useState(null);
  const [dossierPresentationFile, setDossierPresentationFile] = useState(null);
  const [ficheTechniqueFile, setFicheTechniqueFile] = useState(null);
  const [planSceneFile, setPlanSceneFile] = useState(null);
  const [kitPresseFile, setKitPresseFile] = useState(null);
  const [droitImageFile, setDroitImageFile] = useState(null);
  const [aptitudeMedicaleFile, setAptitudeMedicaleFile] = useState(null);
  const [signaturePresidentFile, setSignaturePresidentFile] = useState(null);
  const [signatureTresorierFile, setSignatureTresorierFile] = useState(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const [toastMessage, setToastMessage] = useState(null);
  const toastTimerRef = useRef(null);

  // Nettoyage du timer de notification au démontage
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Affichage dynamique des notifications toast de succès
  const showToast = useCallback((msg) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  }, []);

  const handleChange = (key, value) => {
    let actualKey = key;
    let actualValue = value;
    if (key && key.target) {
      actualKey = key.target.name;
      actualValue = key.target.value;
    }

    if (actualKey === 'pupitreSpecialties' || actualKey.startsWith('pupitreSpecialties.')) {
      hasSavedSpecialtiesRef.current = true;
    }

    setFormData(prev => {
      if (actualKey.includes('.')) {
        const parts = actualKey.split('.');
        const updated = { ...prev };
        let current = updated;
        for (let i = 0; i < parts.length - 1; i++) {
          current[parts[i]] = { ...current[parts[i]] };
          current = current[parts[i]];
        }
        current[parts[parts.length - 1]] = actualValue;
        return updated;
      }

      if (actualKey === 'universeId') {
        const nextUniverse = normalizeUniverseId(actualValue);
        if (nextUniverse !== prev.universeId && !hasSavedSpecialtiesRef.current) {
          return {
            ...prev,
            universeId: nextUniverse,
            pupitreSpecialties: getUniverseDefaultPupitreSpecialties(nextUniverse)
          };
        }
        return {
          ...prev,
          universeId: nextUniverse
        };
      }
      
      if (actualKey === 'pointRassemblementDefaut' || actualKey === 'adresseLocal') {
        return {
          ...prev,
          adresseLocal: actualValue,
          pointRassemblementDefaut: actualValue
        };
      }

      if (actualKey === 'majoriteFeminine' || actualKey === 'majorityFemale') {
        return {
          ...prev,
          majoriteFeminine: Boolean(actualValue),
          majorityFemale: Boolean(actualValue)
        };
      }

      return {
        ...prev,
        [actualKey]: actualValue
      };
    });
  };

  useEffect(() => {
    const cleanGroupId = canonicalizeGroupId(groupId);
    if (!isAuthorized || !cleanGroupId) {
      setLoading(false);
      return;
    }

    setLoading(true);

    let cancelled = false;
    const safetyTimer = setTimeout(() => {
      if (!cancelled) setLoading(false);
    }, 3000);

    const credentialsRef = doc(db, 'associations', cleanGroupId, 'private_settings', 'credentials');
    getDoc(credentialsRef).then((docSnap) => {
      if (cancelled || !docSnap.exists()) return;
      const creds = docSnap.data();
      handleChange('helloAssoSignatureKey', creds.helloAssoSignatureKey || '');
      if (creds.brevoApiKey !== undefined) handleChange('publicTheme.brevoApiKey', creds.brevoApiKey);
      const directCredKeys = ['emailProviderApiKey', 'brevoListId', 'smtpPassword', 'framaspaceUrl', 'framaspaceUsername', 'framaspaceAppPassword', 'youtubeApiKey'];
      directCredKeys.forEach((key) => {
        if (creds[key] !== undefined) handleChange(key, creds[key]);
      });
    }).catch(err => {
      if (!cancelled) console.error("AssociationSettings - Erreur de lecture des credentials :", err);
    });

    const assocRef = doc(db, 'associations', cleanGroupId);
    const unsubscribe = onSnapshot(assocRef, (docSnap) => {
      clearTimeout(safetyTimer);
      if (docSnap.exists()) {
        const data = docSnap.data();
        const loadedUniverse = normalizeUniverseId(data.universeId);
        const loadedInstruments = Array.isArray(data.instrumentsDisponibles) && data.instrumentsDisponibles.length > 0
          ? data.instrumentsDisponibles
          : getUniverseDefaultInstruments(data.universeId || 'maracatu');
        const loadedLinked = Array.isArray(data.linkedInstruments) && data.linkedInstruments.length > 0
          ? data.linkedInstruments.map(link => {
            if (Array.isArray(link)) {
              return { name: '', instruments: link };
            } else if (link && typeof link === 'object') {
              if (Array.isArray(link.instruments)) {
                return { name: link.name || '', instruments: link.instruments };
              } else if (link.inst1 && link.inst2) {
                return { name: link.name || '', instruments: [link.inst1, link.inst2] };
              }
            }
            return null;
          }).filter(Boolean)
          : (loadedUniverse === 'batucada' ? [{ name: 'Surdos', instruments: ['Surdo 1', 'Surdo 2', 'Surdo 3'] }] : []);
        hasSavedSpecialtiesRef.current = Boolean(
          data.pupitreSpecialties && Object.keys(data.pupitreSpecialties).length > 0
        );
        setFormData(prev => ({
          ...prev,
          ...mapLegalSettingsFromDoc(data),
          universeId: loadedUniverse,
          demanderDroitImage: data.demanderDroitImage || false,
          demanderAttestationSante: data.demanderAttestationSante || false,
          fieldsConfig: data.fieldsConfig ? { ...DEFAULT_FIELDS_CONFIG, ...data.fieldsConfig } : DEFAULT_FIELDS_CONFIG,
          customCategories: Array.isArray(data.customCategories) && data.customCategories.length > 0 ? data.customCategories : DEFAULT_CUSTOM_CATEGORIES,
          instrumentsDisponibles: loadedInstruments,
          linkedInstruments: loadedLinked,
          pupitreSpecialties: resolvePupitreSpecialtiesMap({
            universeId: loadedUniverse,
            instrumentsDisponibles: loadedInstruments,
            linkedInstruments: loadedLinked,
            pupitreSpecialties: data.pupitreSpecialties
          }),
          logisticsKits: Array.isArray(data.logisticsKits) ? data.logisticsKits : [],
          varalCategories: Array.isArray(data.varalCategories) ? data.varalCategories : DEFAULT_VARAL_CATEGORIES,
          branding: {
            logoUrl: data.branding?.logoUrl || data.logoUrl || '',
            combinedLogoUrl: data.branding?.combinedLogoUrl || data.combinedLogoUrl || '',
            combinedLogoMaskableUrl: data.branding?.combinedLogoMaskableUrl || data.combinedLogoMaskableUrl || '',
            colors: {
              primary: data.branding?.colors?.primary || DEFAULT_BRANDING.colors.primary,
              secondary: data.branding?.colors?.secondary || DEFAULT_BRANDING.colors.secondary,
              background: data.branding?.colors?.background || DEFAULT_BRANDING.colors.background,
              text: data.branding?.colors?.text || DEFAULT_BRANDING.colors.text
            }
          },
          // Configuration du thème visuel et du contenu pour le site vitrine public
          publicTheme: {
            ...DEFAULT_PUBLIC_THEME,
            ...(data.publicTheme || {}),
            // Textes et titres dynamiques des sections avec fallback par défaut
            vitrineTexts: {
              ...DEFAULT_VITRINE_TEXTS,
              ...(data.publicTheme?.vitrineTexts || {})
            },
            // Liens des réseaux sociaux
            socialLinks: {
              ...DEFAULT_PUBLIC_THEME.socialLinks,
              ...(data.publicTheme?.socialLinks || {})
            },
            // Galerie photos
            galleryPhotos: Array.isArray(data.publicTheme?.galleryPhotos)
              ? data.publicTheme.galleryPhotos
              : DEFAULT_PUBLIC_THEME.galleryPhotos,
            primaryColor: data.publicTheme?.primaryColor || DEFAULT_PUBLIC_THEME.primaryColor,
            secondaryColor: data.publicTheme?.secondaryColor || DEFAULT_PUBLIC_THEME.secondaryColor,
            backgroundColor: data.publicTheme?.backgroundColor || DEFAULT_PUBLIC_THEME.backgroundColor,
            textColor: data.publicTheme?.textColor || DEFAULT_PUBLIC_THEME.textColor,
            buttonBgColor: data.publicTheme?.buttonBgColor || DEFAULT_PUBLIC_THEME.buttonBgColor,
            buttonTextColor: data.publicTheme?.buttonTextColor || DEFAULT_PUBLIC_THEME.buttonTextColor,
            headingFont: data.publicTheme?.headingFont || DEFAULT_PUBLIC_THEME.headingFont,
            bodyFont: data.publicTheme?.bodyFont || DEFAULT_PUBLIC_THEME.bodyFont,
            publicHeroImage: data.publicTheme?.publicHeroImage || '',
            heroOverlayOpacity: data.publicTheme?.heroOverlayOpacity !== undefined ? Number(data.publicTheme.heroOverlayOpacity) : 25,
            publicCatchphrase: data.publicTheme?.publicCatchphrase || data.publicTheme?.heroCatchphrase || '',
            heroCatchphrase: data.publicTheme?.heroCatchphrase || data.publicTheme?.publicCatchphrase || '',
            publicDescription: data.publicTheme?.publicDescription || data.publicTheme?.aboutText || '',
            aboutText: data.publicTheme?.aboutText || data.publicTheme?.publicDescription || '',
            publicVideoLink: data.publicTheme?.publicVideoLink || data.publicTheme?.videoUrl || '',
            videoUrl: data.publicTheme?.videoUrl || data.publicTheme?.publicVideoLink || '',
            enableOrganizerSection: data.publicTheme?.enableOrganizerSection !== false,
            publicTechnicalSheet: data.publicTheme?.publicTechnicalSheet || '',
            publicPerformanceFormats: data.publicTheme?.publicPerformanceFormats || '',
            brevoApiKey: prev.publicTheme?.brevoApiKey || data.publicTheme?.brevoApiKey || '',
            brevoListId: data.publicTheme?.brevoListId || '',
            publicContactEmail: data.publicTheme?.publicContactEmail || '',
            publicContactPhone: data.publicTheme?.publicContactPhone || '',
            dossierProPdfUrl: data.publicTheme?.dossierProPdfUrl || data.publicTheme?.dossierPresentationUrl || '',
            dossierPresentationUrl: data.publicTheme?.dossierPresentationUrl || data.publicTheme?.dossierProPdfUrl || '',
            ficheTechniqueUrl: data.publicTheme?.ficheTechniqueUrl || '',
            planSceneUrl: data.publicTheme?.planSceneUrl || '',
            afficherVieAssociative: data.publicTheme?.afficherVieAssociative !== false,
            afficherRecrutement: data.publicTheme?.afficherRecrutement !== false,
            afficherGalerie: data.publicTheme?.afficherGalerie !== false,
            afficherAgenda: data.publicTheme?.afficherAgenda !== false,
            seoTitle: data.seoTitle || data.publicTheme?.seoTitle || '',
            seoDescription: data.seoDescription || data.publicTheme?.seoDescription || '',
            seoKeywords: data.publicTheme?.seoKeywords || '',
            titreRecrutement: data.publicTheme?.titreRecrutement || "Rejoignez la troupe !",
            texteRecrutement: data.publicTheme?.texteRecrutement || '',
            lienRecrutement: data.publicTheme?.lienRecrutement || '',
            texteBoutonRecrutement: data.publicTheme?.texteBoutonRecrutement || "S'inscrire sur HelloAsso",
            showRecrutementCtaIcon: data.publicTheme?.showRecrutementCtaIcon !== false,
            heroCtaText: data.publicTheme?.heroCtaText || "Prochaines dates",
            heroCtaLink: data.publicTheme?.heroCtaLink || "#agenda",
            showHeroCtaIcon: data.publicTheme?.showHeroCtaIcon !== false,
            heroCtaIcon: data.publicTheme?.heroCtaIcon !== undefined ? data.publicTheme.heroCtaIcon : "📅",
            afficherNewsletter: data.publicTheme?.afficherNewsletter !== false
          },
          sequenceurUrl: data.sequenceurUrl || '',
          droitImageDocUrl: data.droitImageDocUrl || '',
          majorityFemale: Boolean(data.majorityFemale ?? data.majoriteFeminine ?? false),
          majoriteFeminine: Boolean(data.majoriteFeminine ?? data.majorityFemale ?? false),
          indemniteKilometrique: data.indemniteKilometrique || 0,
          adresseLocal: data.adresseLocal || '',
          pointRassemblementDefaut: data.adresseLocal || '',
          enableCarpoolReimbursement: data.enableCarpoolReimbursement !== false,
          reimbursementRule: data.reimbursementRule || 'full_cars_only',
          defaultDepartureLocation: data.defaultDepartureLocation || '',
          tagsDisponibles: Array.isArray(data.tagsDisponibles) ? data.tagsDisponibles : [],
          permissionsMatrice: data.permissionsMatrice && typeof data.permissionsMatrice === 'object' ? data.permissionsMatrice : {},
          montantAdhesion: data.montantAdhesion !== undefined ? data.montantAdhesion : (data.montantCotisation || 0),
          optionsCotisation: Array.isArray(data.optionsCotisation) ? data.optionsCotisation : [],
          lienPaiementExterne: data.lienPaiementExterne || '',
          instructionsPaiement: data.instructionsPaiement || '',
          agendaRequireInstrument: data.agendaRequireInstrument || false,
          agendaEnableMaybeStatus: data.agendaEnableMaybeStatus !== false,
          agendaEnableStageLayout: data.agendaEnableStageLayout !== false,
          agendaEnableRevisionProgram: data.agendaEnableRevisionProgram !== false,
          agendaEnableCarpool: data.agendaEnableCarpool !== false,
          agendaEnableFinance: data.agendaEnableFinance !== false,
          agendaEnableInscriptions: data.agendaEnableInscriptions !== false,
          workshopPollOtherPupitresPolicy: data.workshopPollOtherPupitresPolicy === 'strict' ? 'strict' : 'reconfirm',
          pupitresColors: data.pupitresColors || { Mestre: '#8b2a1a' },
          saisonDebutMois: data.saisonDebutMois !== undefined ? Number(data.saisonDebutMois) : 9,
          exerciceDebutMois: data.exerciceDebutMois !== undefined ? Number(data.exerciceDebutMois) : 1,
          nomenclature: {
            ...((data.nomenclature && typeof data.nomenclature === 'object') ? data.nomenclature : {}),
            ...(normalizeUniverseId(data.universeId) === 'batucada'
              ? { batucada: data.nomenclature?.batucada || { ...DEFAULT_BATUCADA_NOMENCLATURE } }
              : { maracatu: data.nomenclature?.maracatu || { ...DEFAULT_MARACATU_NOMENCLATURE, ...normalizeGroupNomenclature(data.nomenclature, 'maracatu') } }
            )
          },
          nomenclatureAbbr: {
            ...((data.nomenclatureAbbr && typeof data.nomenclatureAbbr === 'object') ? data.nomenclatureAbbr : {}),
            maracatu: data.nomenclatureAbbr?.maracatu || {
              ...DEFAULT_MARACATU_NOMENCLATURE_ABBR,
              ...normalizeGroupNomenclatureAbbr(data.nomenclatureAbbr, 'maracatu')
            }
          },
          nomenclaturePreset: data.nomenclaturePreset || (normalizeUniverseId(data.universeId) === 'batucada' ? 'batucada_standard' : 'traditional_baque_virado'),
          eventTypes: Array.isArray(data.eventTypes) && data.eventTypes.length > 0 
            ? data.eventTypes 
            : ['prestation', 'repetition', 'stage', 'atelier', 'reunion'],
          eventTypeConfigs: data.eventTypeConfigs || {},
          wardrobeMemberMode: data.wardrobeMemberMode || 'personal',
          enabledModules: (() => {
            const raw = data.enabledModules || {};
            return {
              ...DEFAULT_ENABLED_MODULES,
              ...raw,
              // Rétrocompatibilité costumerie <-> vestiaire
              costumerie: raw.costumerie !== undefined ? raw.costumerie : (raw.vestiaire !== undefined ? raw.vestiaire : true),
              // Rétrocompatibilité pédagogie <-> mestre / studioSocial
              pedagogie: raw.pedagogie !== undefined ? raw.pedagogie : !(raw.mestre === false && raw.studioSocial === false),
              // Rétrocompatibilité lutherie <-> logistique
              lutherie: raw.lutherie !== undefined ? raw.lutherie : (raw.logistique !== undefined ? raw.logistique : true),
              // Rétrocompatibilité secrétariat <-> gouvernance
              secretariat: raw.secretariat !== undefined ? raw.secretariat : (raw.gouvernance !== undefined ? raw.gouvernance : true)
            };
          })(),
          memberTabsVisibility: (() => {
            const rawVis = data.memberTabsVisibility || {};
            const rawMod = data.enabledModules || {};
            const effectiveCostumerie = rawMod.costumerie !== undefined ? rawMod.costumerie : (rawMod.vestiaire !== undefined ? rawMod.vestiaire : true);
            return {
              ...DEFAULT_MEMBER_TABS_VISIBILITY,
              ...rawVis,
              // Si non défini, hériter de features.repertoireEleves
              repertoire: rawVis.repertoire !== undefined 
                ? Boolean(rawVis.repertoire) 
                : (data.features?.repertoireEleves === true),
              // Si non défini, hériter de enableIndividualProgression et monParcoursGlobal
              monParcours: rawVis.monParcours !== undefined 
                ? Boolean(rawVis.monParcours) 
                : (data.enableIndividualProgression !== false && rawMod.monParcoursGlobal !== false),
              // Si non défini, hériter du mode vestiaire adhérent et de costumerie
              vestiaire: rawVis.vestiaire !== undefined 
                ? Boolean(rawVis.vestiaire) 
                : (data.wardrobeMemberMode !== 'disabled' && effectiveCostumerie !== false)
            };
          })(),
          features: { ...(data.features || {}), repertoireEleves: data.features?.repertoireEleves === true },
          ecosystemAccess: data.ecosystemAccess ? { ...DEFAULT_ECOSYSTEM_ACCESS, ...data.ecosystemAccess } : DEFAULT_ECOSYSTEM_ACCESS,
          activerPresenceEnLigne: data.activerPresenceEnLigne !== false,
          enableIndividualProgression: data.enableIndividualProgression || false,
          lieuxImportants: Array.isArray(data.lieuxImportants) ? data.lieuxImportants : [],
          defaultLocationsByEventType: data.defaultLocationsByEventType && typeof data.defaultLocationsByEventType === 'object' ? data.defaultLocationsByEventType : {},
          tagNotificationCommentairesEvenement: data.tagNotificationCommentairesEvenement || '',
          lienGoogleFormRecoltePhotos: data.lienRecoltePhotosExternes || data.lienGoogleFormRecoltePhotos || '',
          lienRecoltePhotosExternes: data.lienRecoltePhotosExternes || data.lienGoogleFormRecoltePhotos || '',
          lienDepotForum: data.lienDepotForum || '',
          consignesDepotForum: data.consignesDepotForum || '',
          customDomains: Array.isArray(data.customDomains) ? data.customDomains : [],
          // Bureau dynamique & Direction Artistique (Mestria)
          bureauMembres: Array.isArray(data.bureauMembres) ? data.bureauMembres : [],
          directionArtistique: Array.isArray(data.directionArtistique) ? data.directionArtistique : [],
          afficherMestriaPV: data.afficherMestriaPV || false,
          // Configuration E-mail SaaS
          emailSenderName: data.emailSenderName !== undefined ? data.emailSenderName : '',
          emailReplyTo: data.emailReplyTo !== undefined ? data.emailReplyTo : '',
          emailDeliveryMode: data.emailDeliveryMode || 'ogirador',
          emailConnectionType: data.emailConnectionType || 'api',
          emailApiProvider: data.emailApiProvider || 'brevo',
          smtpHost: data.smtpHost || '',
          smtpPort: data.smtpPort || 587,
          smtpUser: data.smtpUser || '',
          smtpSecure: data.smtpSecure || 'tls',
          customEmailDomain: data.customEmailDomain || '',
          defaultDropUrl: data.defaultDropUrl || '',
          // Vidéo à la une pour le Dashboard
          videoALaUne: data.videoALaUne
            ? { url: data.videoALaUne.url || '', titre: data.videoALaUne.titre || '', active: Boolean(data.videoALaUne.active) }
            : { url: '', titre: '', active: false },
          youtubePlaylists: Array.isArray(data.youtubePlaylists) ? data.youtubePlaylists : [],
          youtubeApiKey: prev.youtubeApiKey || data.youtubeApiKey || ''
        }));
      }
      setLoading(false);
    }, (error) => {
      clearTimeout(safetyTimer);
      console.error("AssociationSettings - Erreur onSnapshot association :", error);
      setLoading(false);
    });

    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, [groupId, isAuthorized]);

  const uploadFileIfNeeded = async (file, existingUrl, path, defaultContentType, clearFn) => {
    if (!(file && file instanceof File)) return existingUrl;
    const docRef = storageRef(storage, path);
    const snapshot = await uploadBytes(docRef, file, { contentType: file.type || defaultContentType });
    clearFn(null);
    return getDownloadURL(snapshot.ref);
  };

  const handleSave = async () => {
    if (!groupId || !isAuthorized) return;

    setSaving(true);
    try {
      const isLogoUpdated = Boolean(logoFile && logoFile instanceof File);
      let finalLogoUrl = formData.branding?.logoUrl || '';
      let finalCombinedLogoUrl = formData.branding?.combinedLogoUrl || '';
      let finalCombinedLogoMaskableUrl = formData.branding?.combinedLogoMaskableUrl || '';

      if (isLogoUpdated) {
        let fileToUpload = logoFile;
        const compressionOptions = { maxSizeMB: 0.3, maxWidthOrHeight: 800, useWebWorker: true };
        try {
          fileToUpload = await imageCompression(logoFile, compressionOptions);
        } catch (compErr) {
          console.warn("Erreur de compression logo, utilisation du fichier d'origine:", compErr);
        }

        const logoStorageRef = storageRef(storage, `associations/${groupId}/logo_${Date.now()}`);
        const snapshot = await uploadBytes(logoStorageRef, fileToUpload, { contentType: fileToUpload.type || 'image/png' });
        finalLogoUrl = await getDownloadURL(snapshot.ref);
        setLogoFile(null);
      }

      // Génération et persistance du Double Sceau Combiné (`brandings/${groupId}/combined-logo.png` + `-maskable.png`)
      if (finalLogoUrl && (isLogoUpdated || !finalCombinedLogoUrl || !finalCombinedLogoMaskableUrl)) {
        const dualSeals = await uploadDualCombinedSealsToStorage(groupId, {
          ...formData,
          nom: formData.nom,
          branding: { ...(formData.branding || {}), logoUrl: finalLogoUrl }
        }, { size: 512, updateFirestore: false, updateMetaTags: true });
        if (dualSeals.combinedLogoUrl) finalCombinedLogoUrl = dualSeals.combinedLogoUrl;
        if (dualSeals.combinedLogoMaskableUrl) finalCombinedLogoMaskableUrl = dualSeals.combinedLogoMaskableUrl;
      }

      let finalPublicHeroImage = formData.publicTheme?.publicHeroImage || '';
      if (heroImageFile && heroImageFile instanceof File) {
        let fileToUpload = heroImageFile;
        const compressionOptions = { maxSizeMB: 1.0, maxWidthOrHeight: 1920, useWebWorker: true };
        try {
          fileToUpload = await imageCompression(heroImageFile, compressionOptions);
        } catch (compErr) {
          console.warn("Erreur de compression image hero, utilisation du fichier d'origine:", compErr);
        }

        const heroStorageRef = storageRef(storage, `associations/${groupId}/public_hero_${Date.now()}`);
        const snapshot = await uploadBytes(heroStorageRef, fileToUpload, { contentType: fileToUpload.type || 'image/jpeg' });
        finalPublicHeroImage = await getDownloadURL(snapshot.ref);
        setHeroImageFile(null);
      }

      let finalDossierProPdfUrl = formData.publicTheme?.dossierProPdfUrl || formData.publicTheme?.dossierPresentationUrl || '';
      let finalDossierPresentationUrl = formData.publicTheme?.dossierPresentationUrl || formData.publicTheme?.dossierProPdfUrl || '';
      if (dossierPresentationFile && dossierPresentationFile instanceof File) {
        const docStorageRef = storageRef(storage, `associations/${groupId}/vitrine/pro_docs/dossier_presentation_${Date.now()}`);
        const snapshot = await uploadBytes(docStorageRef, dossierPresentationFile, { contentType: dossierPresentationFile.type || 'application/pdf' });
        finalDossierPresentationUrl = await getDownloadURL(snapshot.ref);
        finalDossierProPdfUrl = finalDossierPresentationUrl;
        setDossierPresentationFile(null);
      } else if (dossierProPdfFile && dossierProPdfFile instanceof File) {
        const pdfStorageRef = storageRef(storage, `associations/${groupId}/vitrine/dossier_pro_${Date.now()}.pdf`);
        const snapshot = await uploadBytes(pdfStorageRef, dossierProPdfFile, { contentType: dossierProPdfFile.type || 'application/pdf' });
        finalDossierProPdfUrl = await getDownloadURL(snapshot.ref);
        finalDossierPresentationUrl = finalDossierProPdfUrl;
        setDossierProPdfFile(null);
      }

      const finalFicheTechniqueUrl = await uploadFileIfNeeded(ficheTechniqueFile, formData.publicTheme?.ficheTechniqueUrl || '', `associations/${groupId}/vitrine/pro_docs/fiche_technique_${Date.now()}`, 'application/pdf', setFicheTechniqueFile);
      const finalPlanSceneUrl = await uploadFileIfNeeded(planSceneFile, formData.publicTheme?.planSceneUrl || '', `associations/${groupId}/vitrine/pro_docs/plan_scene_${Date.now()}`, 'application/pdf', setPlanSceneFile);
      const finalKitPresseUrl = await uploadFileIfNeeded(kitPresseFile, formData.publicTheme?.kitPresseUrl || '', `associations/${groupId}/vitrine/pro_docs/kit_presse_${Date.now()}`, 'application/zip', setKitPresseFile);
      const finalDroitImageDocUrl = await uploadFileIfNeeded(droitImageFile, formData.droitImageDocUrl || '', `associations/${groupId}/docs/droit_image_${Date.now()}`, 'application/pdf', setDroitImageFile);
      const finalAptitudeMedicaleDocUrl = await uploadFileIfNeeded(aptitudeMedicaleFile, formData.aptitudeMedicaleDocUrl || '', `associations/${groupId}/docs/aptitude_medicale_${Date.now()}`, 'application/pdf', setAptitudeMedicaleFile);

      let finalSignaturePresidentUrl = formData.signaturePresidentUrl || '';
      if (signaturePresidentFile && signaturePresidentFile instanceof File) {
        let compressedFile = signaturePresidentFile;
        if (signaturePresidentFile.type.startsWith('image/')) {
          try {
            compressedFile = await imageCompression(signaturePresidentFile, { maxSizeMB: 0.5, maxWidthOrHeight: 800, useWebWorker: true });
          } catch (e) {
            console.warn("AssociationSettings - Erreur compression signature président :", e);
          }
        }
        const sigRef = storageRef(storage, `associations/${groupId}/signatures/signature_president_${Date.now()}`);
        const snapshot = await uploadBytes(sigRef, compressedFile, { contentType: signaturePresidentFile.type || 'image/png' });
        finalSignaturePresidentUrl = await getDownloadURL(snapshot.ref);
        setSignaturePresidentFile(null);
      }

      let finalSignatureTresorierUrl = formData.signatureTresorierUrl || '';
      if (signatureTresorierFile && signatureTresorierFile instanceof File) {
        let compressedFile = signatureTresorierFile;
        if (signatureTresorierFile.type.startsWith('image/')) {
          try {
            compressedFile = await imageCompression(signatureTresorierFile, { maxSizeMB: 0.5, maxWidthOrHeight: 800, useWebWorker: true });
          } catch (e) {
            console.warn("AssociationSettings - Erreur compression signature trésorier :", e);
          }
        }
        const sigRef = storageRef(storage, `associations/${groupId}/signatures/signature_tresorier_${Date.now()}`);
        const snapshot = await uploadBytes(sigRef, compressedFile, { contentType: signatureTresorierFile.type || 'image/png' });
        finalSignatureTresorierUrl = await getDownloadURL(snapshot.ref);
        setSignatureTresorierFile(null);
      }

      // Assainissement des playlists YouTube de l'association (suppression des lignes sans playlistId ou label vide)
      const cleanYoutubePlaylists = Array.isArray(formData.youtubePlaylists)
        ? formData.youtubePlaylists
            .map((pl) => ({
              id: pl.id || `pl_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
              label: (pl.label || '').trim(),
              playlistId: (pl.playlistId || '').trim()
            }))
            .filter((pl) => pl.label && pl.playlistId)
        : [];

      const { brevoApiKey: rawPublicBrevoKey, ...cleanPublicTheme } = (formData.publicTheme || DEFAULT_PUBLIC_THEME);
      const assocRef = doc(db, 'associations', groupId);
      await setDoc(assocRef, {
        // Champs légaux, administratifs et bancaires (alias historiques inclus)
        ...buildLegalSettingsPayload(formData, { signaturePresidentUrl: finalSignaturePresidentUrl, signatureTresorierUrl: finalSignatureTresorierUrl }),
        universeId: formData.universeId || 'maracatu',
        fieldsConfig: formData.fieldsConfig,
        customCategories: formData.customCategories || DEFAULT_CUSTOM_CATEGORIES,
        instrumentsDisponibles: formData.instrumentsDisponibles,
        linkedInstruments: formData.linkedInstruments || [],
        pupitreSpecialties: sanitizePupitreSpecialtiesForSave(formData.pupitreSpecialties),
        logisticsKits: formData.logisticsKits || [],
        varalCategories: formData.varalCategories,
        sequenceurUrl: formData.sequenceurUrl,
        lienDepotForum: formData.lienDepotForum || '',
        consignesDepotForum: formData.consignesDepotForum || '',
        customDomains: formData.customDomains || [],
        seoTitle: (formData.publicTheme?.seoTitle || '').trim(),
        seoDescription: (formData.publicTheme?.seoDescription || '').trim(),
        combinedLogoUrl: finalCombinedLogoUrl || '', combinedLogoMaskableUrl: finalCombinedLogoMaskableUrl || '', branding: { logoUrl: finalLogoUrl, combinedLogoUrl: finalCombinedLogoUrl || '', combinedLogoMaskableUrl: finalCombinedLogoMaskableUrl || '', colors: formData.branding.colors },
        // Sauvegarde de l'identité visuelle et du contenu de la vitrine publique (sans clé API secrète)
        publicTheme: {
          ...cleanPublicTheme,
          brevoApiKey: deleteField(),
          publicHeroImage: finalPublicHeroImage,
          dossierProPdfUrl: finalDossierProPdfUrl,
          dossierPresentationUrl: finalDossierPresentationUrl,
          ficheTechniqueUrl: finalFicheTechniqueUrl,
          planSceneUrl: finalPlanSceneUrl,
          kitPresseUrl: finalKitPresseUrl
        },
        droitImageDocUrl: finalDroitImageDocUrl,
        aptitudeMedicaleDocUrl: finalAptitudeMedicaleDocUrl,
        majorityFemale: Boolean(formData.majorityFemale ?? formData.majoriteFeminine ?? false),
        majoriteFeminine: Boolean(formData.majorityFemale ?? formData.majoriteFeminine ?? false),
        demanderDroitImage: formData.demanderDroitImage,
        demanderAttestationSante: formData.demanderAttestationSante,
        indemniteKilometrique: formData.indemniteKilometrique,
        adresseLocal: formData.adresseLocal,
        enableCarpoolReimbursement: formData.enableCarpoolReimbursement,
        reimbursementRule: formData.reimbursementRule,
        defaultDepartureLocation: formData.defaultDepartureLocation,
        montantCotisation: formData.montantAdhesion,
        montantAdhesion: formData.montantAdhesion,
        optionsCotisation: formData.optionsCotisation,
        lienPaiementExterne: formData.lienPaiementExterne,
        instructionsPaiement: formData.instructionsPaiement,
        permissionsMatrice: formData.permissionsMatrice,
        pupitresColors: formData.pupitresColors || {},
        saisonDebutMois: Number(formData.saisonDebutMois) || 9,
        exerciceDebutMois: Number(formData.exerciceDebutMois) || 1,
        nomenclature: {
          ...((formData.nomenclature && typeof formData.nomenclature === 'object') ? formData.nomenclature : {}),
          ...(normalizeUniverseId(formData.universeId) === 'batucada'
            ? { batucada: formData.nomenclature?.batucada || DEFAULT_BATUCADA_NOMENCLATURE }
            : { maracatu: formData.nomenclature?.maracatu || formData.nomenclature || DEFAULT_MARACATU_NOMENCLATURE }
          )
        },
        nomenclatureAbbr: {
          ...((formData.nomenclatureAbbr && typeof formData.nomenclatureAbbr === 'object') ? formData.nomenclatureAbbr : {}),
          maracatu: formData.nomenclatureAbbr?.maracatu || DEFAULT_MARACATU_NOMENCLATURE_ABBR
        },
        nomenclaturePreset: formData.nomenclaturePreset || (normalizeUniverseId(formData.universeId) === 'batucada' ? 'batucada_standard' : 'traditional_baque_virado'),
        agendaEnableInscriptions: formData.agendaEnableInscriptions !== undefined ? formData.agendaEnableInscriptions : true,
        agendaEnableCarpool: formData.agendaEnableCarpool !== undefined ? formData.agendaEnableCarpool : true,
        agendaEnableFinance: formData.agendaEnableFinance !== undefined ? formData.agendaEnableFinance : true,
        agendaEnableStageLayout: formData.agendaEnableStageLayout !== undefined ? formData.agendaEnableStageLayout : true,
        agendaEnableMaybeStatus: formData.agendaEnableMaybeStatus !== undefined ? formData.agendaEnableMaybeStatus : true,
        agendaEnableRevisionProgram: formData.agendaEnableRevisionProgram !== undefined ? formData.agendaEnableRevisionProgram : true,
        workshopPollOtherPupitresPolicy: formData.workshopPollOtherPupitresPolicy === 'strict' ? 'strict' : 'reconfirm',
        eventTypes: formData.eventTypes || [],
        eventTypeConfigs: formData.eventTypeConfigs || {},
        wardrobeMemberMode: formData.wardrobeMemberMode || 'personal',
        enabledModules: formData.enabledModules || DEFAULT_ENABLED_MODULES,
        memberTabsVisibility: formData.memberTabsVisibility || DEFAULT_MEMBER_TABS_VISIBILITY,
        features: {
          ...(formData.features || {}),
          repertoireEleves: Boolean(formData.memberTabsVisibility?.repertoire)
        },
        ecosystemAccess: formData.ecosystemAccess || DEFAULT_ECOSYSTEM_ACCESS,
        activerPresenceEnLigne: formData.activerPresenceEnLigne !== false,
        enableIndividualProgression: formData.enableIndividualProgression || false,
        lieuxImportants: formData.lieuxImportants || [],
        defaultLocationsByEventType: formData.defaultLocationsByEventType || {},
        tagNotificationCommentairesEvenement: formData.tagNotificationCommentairesEvenement || '',
        lienGoogleFormRecoltePhotos: formData.lienRecoltePhotosExternes || formData.lienGoogleFormRecoltePhotos || '',
        lienRecoltePhotosExternes: formData.lienRecoltePhotosExternes || formData.lienGoogleFormRecoltePhotos || '',
        // Bureau officiel juridique dynamique & Direction Artistique
        bureauMembres: formData.bureauMembres || [],
        directionArtistique: formData.directionArtistique || [],
        afficherMestriaPV: formData.afficherMestriaPV || false,
        // Configuration E-mail SaaS (Non-sensible)
        emailSenderName: formData.emailSenderName || '',
        emailReplyTo: formData.emailReplyTo || '',
        emailDeliveryMode: formData.emailDeliveryMode || 'ogirador',
        emailConnectionType: formData.emailConnectionType || 'api',
        emailApiProvider: formData.emailApiProvider || 'brevo',
        smtpHost: formData.smtpHost || '',
        smtpPort: formData.smtpPort || 587,
        smtpUser: formData.smtpUser || '',
        smtpSecure: formData.smtpSecure || 'tls',
        customEmailDomain: formData.customEmailDomain || '',
        defaultDropUrl: formData.defaultDropUrl ? formData.defaultDropUrl.trim() : '', hasFramaspaceApi: Boolean((formData.framaspaceUrl || formData.cloudRootUrl || '').trim() && (formData.framaspaceUsername || '').trim() && (formData.framaspaceAppPassword || '').trim()),
        // Sauvegarde de la vidéo à la une du Dashboard
        videoALaUne: {
          url: formData.videoALaUne?.url || '',
          titre: formData.videoALaUne?.titre || '',
          active: Boolean(formData.videoALaUne?.active)
        },
        // Registre des playlists YouTube de l'association (clé API isolée dans credentials)
        youtubePlaylists: cleanYoutubePlaylists,
        youtubeApiKey: deleteField()
      }, { merge: true });

      const credentialsRef = doc(db, 'associations', groupId, 'private_settings', 'credentials');
      await setDoc(credentialsRef, {
        helloAssoSignatureKey: formData.helloAssoSignatureKey || '',
        emailProviderApiKey: formData.emailProviderApiKey || '',
        brevoApiKey: (rawPublicBrevoKey || formData.emailProviderApiKey || '').trim(),
        brevoListId: formData.brevoListId || '',
        smtpPassword: formData.smtpPassword || '',
        framaspaceUrl: formData.framaspaceUrl || '',
        framaspaceUsername: formData.framaspaceUsername || '',
        framaspaceAppPassword: formData.framaspaceAppPassword || '',
        youtubeApiKey: (formData.youtubeApiKey || '').trim()
      }, { merge: true });

      // Migration automatique en lot des catégories historiques 'debutant' / 'confirme' des profils membres dans Firestore
      await batchMigrateUserCategories(db, groupId, formData.customCategories || DEFAULT_CUSTOM_CATEGORIES);

      // Notification Toast de succès sans redirection pour permettre l'édition en continu
      showToast(t('associationSettings.successMsg') || "✅ Configuration de la vitrine enregistrée avec succès !");
    } catch (err) {
      console.error("AssociationSettings - Erreur de sauvegarde :", err);
      alert("Erreur lors de la sauvegarde des réglages : " + (err.message || err));
    } finally {
      setUploadingLogo(false);
      setSaving(false);
    }
  };

  /**
   * Génère et synchronise immédiatement le Sceau Combiné officiel vers Firebase Storage et Firestore.
   */
  const handleSyncCombinedSeal = useCallback(async () => {
    if (!groupId) return null;
    const logoUrl = formData.branding?.logoUrl || formData.logoUrl;
    if (!logoUrl) {
      showToast("⚠️ Veuillez d'abord téléverser un logo officiel pour générer le sceau combiné.");
      return null;
    }

    try {
      setSaving(true);
      const dual = await uploadDualCombinedSealsToStorage(groupId, {
        nom: formData.nom || '',
        branding: { ...(formData.branding || {}), logoUrl }
      }, { size: 512, updateFirestore: true, updateMetaTags: true });

      if (dual.combinedLogoUrl || dual.combinedLogoMaskableUrl) {
        setFormData(prev => ({
          ...prev,
          branding: {
            ...(prev.branding || {}),
            ...(dual.combinedLogoUrl ? { combinedLogoUrl: dual.combinedLogoUrl } : {}),
            ...(dual.combinedLogoMaskableUrl ? { combinedLogoMaskableUrl: dual.combinedLogoMaskableUrl } : {})
          }
        }));
        showToast("✅ Sceaux combinés (PC + icône plein écran Android) synchronisés !");
      }
      return dual.combinedLogoUrl || null;
    } catch (err) {
      console.warn("Erreur lors de la synchronisation manuelle du sceau :", err);
      return null;
    } finally {
      setSaving(false);
    }
  }, [groupId, formData, showToast]);

  return {
    formData,
    handleChange,
    logoFile,
    setLogoFile,
    heroImageFile,
    setHeroImageFile,
    dossierProPdfFile,
    setDossierProPdfFile,
    dossierPresentationFile,
    setDossierPresentationFile,
    ficheTechniqueFile,
    setFicheTechniqueFile,
    planSceneFile,
    setPlanSceneFile,
    kitPresseFile,
    setKitPresseFile,
    droitImageFile,
    setDroitImageFile,
    aptitudeMedicaleFile,
    setAptitudeMedicaleFile,
    signaturePresidentFile,
    setSignaturePresidentFile,
    signatureTresorierFile,
    setSignatureTresorierFile,
    uploadingLogo,
    saving,
    loading,
    toastMessage,
    setToastMessage,
    showToast,
    handleSave,
    handleSyncCombinedSeal
  };
}
