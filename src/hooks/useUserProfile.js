import { useState, useEffect } from 'react';
import { doc, setDoc, updateDoc, collection, query, where, onSnapshot } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { db, auth } from '../firebase';
import { useAvatarUpload } from './useAvatarUpload';
import { forceUpdateAndClearCache } from '../utils/pwaUtils';
import useConfirm from './useConfirm';
import { useAgendaToast } from './useAgendaToast';
import { notifyMembersByTag } from '../utils/inAppNotificationService';
import { sanitizeUserDocPayload } from '../utils/firestoreUtils';
import { useProfilePushActions } from './useProfilePushActions';
import { getUniverseDefaultInstruments } from '../constants/universeDefaults';
import { buildProfileVehicleFields } from '../utils/carpoolBulkyUtils';
import { resolveProfileSaveInstrumentFields, resolveMemberArtisticProfile } from '../utils/memberArtisticProfileUtils';
import { buildProfileFormData } from '../utils/userProfileFormUtils';
import { DEFAULT_FIELDS_CONFIG } from './useAssociationSettings';
export { DEFAULT_FIELDS_CONFIG };

export const DEFAULT_INSTRUMENTS = getUniverseDefaultInstruments('maracatu');

export function useUserProfile(user, profileData, t) {
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(() => buildProfileFormData(profileData));

  const [saving, setSaving] = useState(false);
  const { uploadAvatar, compressAndPrepareFile, isCompressing, isUploading } = useAvatarUpload();
  const [myInstruments, setMyInstruments] = useState([]);
  const [loadingInst, setLoadingInst] = useState(true);
  const [droitImageDocUrl, setDroitImageDocUrl] = useState('');
  const [aptitudeMedicaleDocUrl, setAptitudeMedicaleDocUrl] = useState('');
  const [universe, setUniverse] = useState(profileData?.universe || 'maracatu');
  const [fieldsConfig, setFieldsConfig] = useState(null);
  const [instrumentsDisponibles, setInstrumentsDisponibles] = useState(DEFAULT_INSTRUMENTS);
  const [linkedInstruments, setLinkedInstruments] = useState([]);
  const [tagsDisponibles, setTagsDisponibles] = useState([]);
  const [demanderDroitImage, setDemanderDroitImage] = useState(false);
  const [demanderAttestationSante, setDemanderAttestationSante] = useState(false);

  const [selectedImage, setSelectedImage] = useState(null);
  const [showEditor, setShowEditor] = useState(false);

  const {
    notificationPermission,
    isSubscribingPush,
    handleEnableNotifications,
    handleDisableNotifications
  } = useProfilePushActions(user, profileData);

  const handleStartEdit = () => {
    setFormData(buildProfileFormData(profileData));
    setIsEditing(true);
  };

  // Synchronisation de la configuration des champs pour l'association du membre
  useEffect(() => {
    if (!profileData?.groupId) {
      setFieldsConfig(DEFAULT_FIELDS_CONFIG);
      setInstrumentsDisponibles(DEFAULT_INSTRUMENTS);
      return;
    }

    const assocRef = doc(db, 'associations', profileData.groupId);
    const unsubscribe = onSnapshot(assocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.universe) {
          setUniverse(data.universe.toLowerCase().trim());
        }
        setDemanderDroitImage(data.demanderDroitImage || false);
        setDemanderAttestationSante(data.demanderAttestationSante || false);
        if (data.fieldsConfig) {
          setFieldsConfig({ ...DEFAULT_FIELDS_CONFIG, ...data.fieldsConfig });
        } else {
          setFieldsConfig(DEFAULT_FIELDS_CONFIG);
        }
        if (Array.isArray(data.instrumentsDisponibles)) {
          setInstrumentsDisponibles(data.instrumentsDisponibles);
        } else {
          setInstrumentsDisponibles(getUniverseDefaultInstruments(data.universe || 'maracatu'));
        }
        if (Array.isArray(data.linkedInstruments)) {
          setLinkedInstruments(data.linkedInstruments);
        } else {
          setLinkedInstruments([]);
        }
        if (Array.isArray(data.tagsDisponibles)) {
          setTagsDisponibles(data.tagsDisponibles);
        } else {
          setTagsDisponibles([]);
        }
        setDroitImageDocUrl(data.droitImageDocUrl || '');
        setAptitudeMedicaleDocUrl(data.aptitudeMedicaleDocUrl || '');
      }
      setLoadingInst(false);
    }, (error) => {
      console.error('UserProfile - Erreur onSnapshot fieldsConfig :', error);
      setFieldsConfig(DEFAULT_FIELDS_CONFIG);
      setInstrumentsDisponibles(DEFAULT_INSTRUMENTS);
      setLinkedInstruments([]);
      setTagsDisponibles([]);
      setLoadingInst(false);
    });

    return () => unsubscribe();
  }, [profileData?.groupId]);

  // Synchronisation de la liste des instruments de l'utilisateur
  useEffect(() => {
    if (!profileData?.groupId || !user?.uid) {
      setMyInstruments([]);
      setLoadingInst(false);
      return;
    }

    const inventoryRef = collection(db, 'inventory');
    const q = query(inventoryRef, where('groupId', '==', profileData.groupId));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const fetched = [];
      querySnapshot.forEach((docItem) => {
        fetched.push({
          id: docItem.id,
          ...docItem.data()
        });
      });
      setMyInstruments(fetched);
      setLoadingInst(false);
    }, (error) => {
      console.error('UserProfile - Erreur onSnapshot inventory :', error);
      setLoadingInst(false);
    });

    return () => unsubscribe();
  }, [profileData?.groupId, user?.uid]);

  const [validationError, setValidationError] = useState('');

  const isFieldVisible = (key) => {
    if (!fieldsConfig) return true;
    const cfg = fieldsConfig[key];
    return cfg ? (cfg.enabled && cfg.filledBy === 'member') : true;
  };

  const isFieldRequired = (key) => {
    if (!fieldsConfig) return false;
    const cfg = fieldsConfig[key];
    return cfg ? (cfg.enabled && cfg.filledBy === 'member' && Boolean(cfg.isRequired)) : false;
  };

  const getMissingRequiredFields = () => {
    if (!fieldsConfig) return [];
    const missing = [];
    Object.keys(fieldsConfig).forEach((key) => {
      if (!isFieldRequired(key)) return;
      if (key === 'telephone' && (!formData.telephone || !formData.telephone.trim()) && (!formData.phone || !formData.phone.trim())) missing.push('telephone');
      if (key === 'surnom' && (!formData.surnom || !formData.surnom.trim())) missing.push('surnom');
      if (key === 'adresse' && (!formData.adresse || !formData.adresse.trim()) && (!formData.adresseRue || !formData.adresseRue.trim())) missing.push('adresse');
      if (key === 'tailleTshirt' && (!formData.tailleTshirt || !formData.tailleTshirt.trim())) missing.push('tailleTshirt');
      if (key === 'taillePantalon' && (!formData.taillePantalon || !formData.taillePantalon.trim())) missing.push('taillePantalon');
      if (key === 'lateralite' && (!formData.lateralite || !formData.lateralite.trim())) missing.push('lateralite');
      if (key === 'dateNaissance' && (!formData.dateNaissance || !formData.dateNaissance.trim())) missing.push('dateNaissance');
      if (key === 'droitImage' && demanderDroitImage && (formData.droitImage === undefined || formData.droitImage === null)) missing.push('droitImage');
      if (key === 'aptitudeMedicale' && demanderAttestationSante && (formData.aptitudeMedicale === undefined || formData.aptitudeMedicale === null)) missing.push('aptitudeMedicale');
    });
    return missing;
  };

  const handlePhotoSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const base64 = await compressAndPrepareFile(file);
      if (base64) {
        setSelectedImage(base64);
        setShowEditor(true);
      }
    } catch (err) {
      console.error('UserProfile - Erreur sélection photo :', err);
      showToast(t('profileUi.imageProcessError'), 'error');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleEditorComplete = async (processedBase64) => {
    setShowEditor(false);
    setSelectedImage(null);
    if (!user?.uid) return;

    try {
      await uploadAvatar(user.uid, processedBase64);
      showToast(t('common.saveSuccess'), 'success');
    } catch (err) {
      console.error("UserProfile - Erreur d'upload de photo :", err);
      showToast(t('common.saveError'), 'error');
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSave = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!user?.uid) return;

    const existingVoeux = Array.isArray(profileData?.voeuxInstruments)
      ? profileData.voeuxInstruments.filter(Boolean)
      : [profileData?.voeuPrincipal, profileData?.voeuSecondaire, profileData?.voeuTertiaire].filter(Boolean);

    const cleanVoeux = (Array.isArray(formData.voeuxInstruments) && formData.voeuxInstruments.length > 0)
      ? formData.voeuxInstruments.filter(Boolean)
      : existingVoeux;

    if (getMissingRequiredFields().length > 0) {
      const errMsg = t('profileUi.fillRequiredFieldsError');
      setValidationError(errMsg);
      showToast(errMsg, 'error');
      return;
    }

    setValidationError('');
    setSaving(true);
    try {
      const isPrivileged = Boolean(
        profileData?.role === 'mestre' ||
        profileData?.role === 'admin' ||
        profileData?.role === 'super-admin' ||
        profileData?.isSystemAdmin === true
      );

      const {
        pratiquePercussion: resolvedPratiquePercussion,
        instrument: resolvedInstrument,
        instrumentPrincipal: resolvedInstrumentPrincipal
      } = resolveProfileSaveInstrumentFields({
        profileData,
        formData,
        cleanVoeux,
        isPrivileged
      });

      const updatePayload = {
        prenom: formData.prenom,
        nom: formData.nom,
        onboardingCompleted: true,
        instrument: resolvedInstrument,
        instrumentPrincipal: resolvedInstrumentPrincipal,
        instrumentSecondaire: profileData?.instrumentSecondaire || formData.instrumentSecondaire || '',
        pratiquePercussion: resolvedPratiquePercussion,
        pratiqueDanse: Boolean(formData.pratiqueDanse),
        estAncienMembre: formData.estAncienMembre !== undefined ? Boolean(formData.estAncienMembre) : Boolean(profileData?.estAncienMembre),
        voeuxInstruments: cleanVoeux,
        souhaiteChangerInstrument: Boolean(formData.souhaiteChangerInstrument),
        volontaireAncienInstrument: Boolean(formData.volontaireAncienInstrument),
        accordRenfortAncienInstrument: Boolean(formData.volontaireAncienInstrument),
        voeuPrincipal: cleanVoeux[0] || '',
        voeuSecondaire: cleanVoeux[1] || '',
        voeuTertiaire: cleanVoeux[2] || '',
        instrumentsJoues: Array.from(new Set(
          [
            resolvedInstrument !== 'En attente' ? resolvedInstrument : null,
            profileData?.instrumentSecondaire || formData.instrumentSecondaire,
            ...(formData.instrumentsJoues || [])
          ]
            .map((i) => (i ? i.trim() : ''))
            .filter((i) => i && i.toLowerCase() !== 'autre' && i.toLowerCase() !== 'mestre' && i.toLowerCase() !== 'danse' && i.toLowerCase() !== 'en attente' && i.toLowerCase() !== 'en_attente')
        )),
        telephone: isFieldVisible('telephone') ? (formData.telephone || formData.phone || '').trim() : (profileData?.telephone || profileData?.phone || ''),
        phone: isFieldVisible('telephone') ? (formData.telephone || formData.phone || '').trim() : (profileData?.phone || profileData?.telephone || ''),
        adresse: isFieldVisible('adresse') ? (formData.adresse || formData.adresseRue || '') : (profileData?.adresse || ''),
        adresseRue: isFieldVisible('adresse') ? (formData.adresseRue || formData.adresse || '') : (profileData?.adresseRue || ''),
        adresseCP: isFieldVisible('adresse') ? (formData.adresseCP || formData.adresseCodePostal || '') : (profileData?.adresseCP || ''),
        adresseVille: isFieldVisible('adresse') ? (formData.adresseVille || '') : (profileData?.adresseVille || ''),
        surnom: isFieldVisible('surnom') ? formData.surnom : (profileData?.surnom || ''),
        tailleTshirt: isFieldVisible('tailleTshirt') ? formData.tailleTshirt : (profileData?.tailleTshirt || 'M'),
        taillePantalon: isFieldVisible('taillePantalon') ? formData.taillePantalon : (profileData?.taillePantalon || 'M'),
        lateralite: isFieldVisible('lateralite') ? formData.lateralite : (profileData?.lateralite || 'droitier'),
        dateNaissance: isFieldVisible('dateNaissance') ? formData.dateNaissance : (profileData?.dateNaissance || ''),
        genre: formData.genre,
        afficherTelephone: Boolean(formData.afficherTelephone),
        afficherVille: Boolean(formData.afficherVille),
        afficherDateNaissance: Boolean(formData.afficherDateNaissance),
        visibiliteAdresse: formData.afficherVille ? 'ville' : 'masquee',
        publierTelephone: Boolean(formData.afficherTelephone),
        publierDateNaissance: Boolean(formData.afficherDateNaissance),
        dietaryRestrictions: Array.isArray(formData.dietaryRestrictions) ? formData.dietaryRestrictions : [],
        allergies: formData.allergies ? formData.allergies.trim() : '',
        niveauxParInstrument: formData.niveauxParInstrument || {},
        ...buildProfileVehicleFields(formData, profileData),
        iban: formData.iban ? formData.iban.trim().toUpperCase() : (profileData?.iban || '')
      };

      if (demanderDroitImage) {
        updatePayload.droitImage = formData.droitImage;
        if (formData.droitImage) {
          if (!profileData?.droitImage || !profileData?.dateSignatureDroitImage) {
            updatePayload.dateSignatureDroitImage = new Date().toISOString();
          }
        } else {
          updatePayload.dateSignatureDroitImage = null;
        }
      }

      if (demanderAttestationSante) {
        updatePayload.aptitudeMedicale = formData.aptitudeMedicale;
        if (formData.aptitudeMedicale) {
          if (!profileData?.aptitudeMedicale || !profileData?.dateSignatureAttestationSante) {
            updatePayload.dateSignatureAttestationSante = new Date().toISOString();
          }
        } else {
          updatePayload.dateSignatureAttestationSante = null;
        }
      }

      const userRef = doc(db, 'users', user.uid);
      const sanitizedPayload = sanitizeUserDocPayload(updatePayload);
      await setDoc(userRef, sanitizedPayload, { merge: true });

      const prevInsts = (profileData?.instrumentsJoues || []).slice().sort();
      const nextInsts = (updatePayload.instrumentsJoues || []).slice().sort();
      const hasInstsChanged = JSON.stringify(prevInsts) !== JSON.stringify(nextInsts);
      const hasVoeuxChanged = cleanVoeux.length > 0 && JSON.stringify(cleanVoeux) !== JSON.stringify(existingVoeux);
      const hasOrientationChanged = updatePayload.souhaiteChangerInstrument && !profileData?.souhaiteChangerInstrument;

      if ((hasInstsChanged || hasVoeuxChanged || hasOrientationChanged) && profileData?.groupId) {
        try {
          const userName = `${formData.prenom || profileData?.prenom || ''} ${formData.nom || profileData?.nom || ''}`.trim() || user?.displayName || t('onboardingUi.defaultMemberName');
          const chosenList = (updatePayload.instrumentsJoues || cleanVoeux || []).join(', ');
          notifyMembersByTag({
            groupId: profileData.groupId,
            tags: ['Mestre', 'mestre', 'Direction'],
            title: t('profileUi.notifChoicesUpdatedTitle'),
            message: t('profileUi.notifChoicesUpdatedBody', {
              name: userName,
              choices: chosenList || t('profileUi.newChoicesFallback')
            }),
            targetUrl: '/app?pole=mestre&tab=mestre-orientation',
            icon: '🥁'
          }).catch((err) => console.warn('useUserProfile - Notification vœux mestre ignorée :', err));
        } catch (notifErr) {
          console.warn('useUserProfile - Erreur notification mestre :', notifErr);
        }
      }

      showToast(t('userProfile.successMsg'), 'success');
      setIsEditing(false);
    } catch (error) {
      console.error('UserProfile - Erreur lors de la sauvegarde :', error);
      showToast(t('userProfile.errorMsg'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('UserProfile - Erreur déconnexion :', error);
    }
  };

  const handleForceUpdate = async () => {
    const isOk = await confirm({
      title: t('profileUi.forceUpdateTitle'),
      message: t('pwa.confirmForceUpdate'),
      confirmText: t('profileUi.forceUpdateConfirmBtn'),
      cancelText: t('common.cancel'),
      variant: 'warning'
    });
    if (isOk) {
      forceUpdateAndClearCache();
    }
  };

  const handlePurgeObsoleteInstruments = async () => {
    if (!user?.uid) return;
    setSaving(true);
    try {
      const userRef = doc(db, 'users', user.uid);
      const cleanInsts = (profileData?.instrumentsJoues || [])
        .map((i) => (i ? i.trim() : ''))
        .filter((i) => i && i.toLowerCase() !== 'autre' && i.toLowerCase() !== 'mestre');

      const cleanPrimary = (profileData?.instrument || '').toLowerCase() === 'mestre' || (profileData?.instrument || '').toLowerCase() === 'autre'
        ? 'Autre'
        : (profileData?.instrument || 'Autre');

      await updateDoc(userRef, {
        instrumentsJoues: cleanInsts,
        instrument: cleanPrimary
      });
      showToast(t('profileUi.purgeInstrumentsSuccess'), 'success');
      forceUpdateAndClearCache();
    } catch (err) {
      console.error('Erreur lors de la réinitialisation des instruments :', err);
      showToast(t('profileUi.purgeInstrumentsError'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const hasValidatedPercussion = resolveMemberArtisticProfile({ ...profileData, ...formData }).hasValidatedPercussion;
  const isInstrumentsValid = hasValidatedPercussion ? true : Boolean(
    (formData.voeuPrincipal && formData.voeuPrincipal.trim()) ||
    resolveMemberArtisticProfile(formData).isPureDancer
  );

  return {
    isEditing,
    setIsEditing,
    formData,
    setFormData,
    saving,
    uploadingPhoto: isUploading || isCompressing,
    myInstruments,
    loadingInst,
    droitImageDocUrl,
    aptitudeMedicaleDocUrl,
    universe,
    fieldsConfig,
    instrumentsDisponibles,
    linkedInstruments,
    tagsDisponibles,
    demanderDroitImage,
    demanderAttestationSante,
    selectedImage,
    setSelectedImage,
    showEditor,
    setShowEditor,
    notificationPermission,
    isSubscribingPush,
    toast,
    clearToast,
    handleStartEdit,
    handleEnableNotifications,
    handleDisableNotifications,
    isFieldVisible,
    isFieldRequired,
    getMissingRequiredFields,
    validationError,
    isInstrumentsValid,
    handlePhotoSelected,
    handleEditorComplete,
    handleChange,
    handleSave,
    handleDisconnect,
    handleForceUpdate,
    handlePurgeObsoleteInstruments
  };
}
