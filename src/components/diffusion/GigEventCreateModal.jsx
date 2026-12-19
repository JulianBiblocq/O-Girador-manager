import React, { useState, useEffect } from 'react';
import { collection, addDoc, doc, updateDoc, serverTimestamp, onSnapshot, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import EventCreateForm from '../agenda/EventCreateForm';
import DiffusionModalShell from './DiffusionModalShell';
import EmailStatusBanner from './EmailStatusBanner';
import GigEventCreateShield from './GigEventCreateShield';
import { useTranslation } from '../LanguageContext';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import { normalizeSetlistArray } from '../../utils/setlistItemNormalizer';
import { getTodayIsoDate, isPastIsoDate } from '../../utils/gigPaymentDateUtils';
import { buildAgendaPrefillFromGig, resolveGigStatusAfterAgendaLink } from '../../utils/gigEventPrefillUtils';
import { findOrRepairLinkedEventId } from '../../services/gigAgendaSyncService';

const BASE_EVENT_FORM = {
  titre: '', type: 'prestation', date: '', dateFin: '', lieu: '',
  horairesPassages: '', horaireCovoiturage: '', niveauRequis: 'tous', niveauDanseRequis: 'aucun',
  lienDocument: '', distanceAllerRetourKm: '', lienSocial: '', imageUrl: '',
  requiresValidation: false, montantRecette: '', montantDepense: '',
  budgetRecettes: [], budgetDepenses: [], dateLimiteInscription: '',
  includesPercussion: false, includesDance: false, enableCarpool: true,
  description: '', setlist: [], status: 'a_confirmer', isOption: true, isPublic: false,
  sendPushNotification: true, activerRecolteMedias: true
};

const CREATE_CONFIG = {
  agendaEnableCarpool: true,
  agendaEnableInscriptions: true,
  agendaEnableFinance: true,
  agendaEnableAdresse: true,
  agendaEnableOrdreDuJour: true,
  agendaEnableRecurrence: false
};

const DEFAULT_EVENT_TYPES = ['prestation', 'repetition', 'stage', 'atelier', 'reunion'];

/**
 * Modale d'intégration du formulaire officiel de création d'événement de l'Agenda (EventCreateForm),
 * pré-remplie depuis un dossier Diffusion avec bouclier anti-doublon filtré par `groupId`.
 * La configuration de l'association est reçue en prop (aucun second `onSnapshot` si elle est fournie).
 */
export default function GigEventCreateModal({
  isOpen,
  onClose,
  gig,
  groupId,
  associationSettings = null,
  onSuccess,
  onOpenAgendaEvent
}) {
  const { t } = useTranslation();
  const { feedback, showFeedback } = useFeedbackBanner(6000);
  const [saving, setSaving] = useState(false);
  const [existingEventId, setExistingEventId] = useState(gig?.eventId || null);
  const [checkingExisting, setCheckingExisting] = useState(false);
  const [fetchedSettings, setFetchedSettings] = useState(null);
  const [formData, setFormData] = useState(BASE_EVENT_FORM);
  const hasProvidedSettings = Boolean(associationSettings && Object.keys(associationSettings).length > 0);
  const assoc = hasProvidedSettings ? associationSettings : (fetchedSettings || {});

  // Détection anti-doublon filtrée par `groupId` + nettoyage automatique d'un `eventId` orphelin
  useEffect(() => {
    if (!isOpen || !gig?.id) return undefined;
    let isMounted = true;
    const effectiveGroupId = String(gig.groupId || groupId || '').trim();
    const checkExistingEvent = async () => {
      setCheckingExisting(true);
      try {
        let foundId = await findOrRepairLinkedEventId(db, { gig, groupId: effectiveGroupId });
        if (!foundId && effectiveGroupId) {
          const eventsRef = collection(db, 'events');
          const snap1 = await getDocs(query(eventsRef, where('groupId', '==', effectiveGroupId), where('gigId', '==', gig.id)));
          const snap2 = snap1.empty
            ? await getDocs(query(eventsRef, where('groupId', '==', effectiveGroupId), where('createdFromGigId', '==', gig.id)))
            : snap1;
          if (!snap2.empty) {
            foundId = snap2.docs[0].id;
            await updateDoc(doc(db, 'gigs_pipeline', gig.id), { eventId: foundId });
          }
        }
        if (isMounted) setExistingEventId(foundId || null);
      } catch (err) {
        console.warn('GigEventCreateModal - Erreur détection doublon :', err);
      } finally {
        if (isMounted) setCheckingExisting(false);
      }
    };
    checkExistingEvent();
    return () => { isMounted = false; };
  }, [gig?.id, gig?.eventId, gig?.groupId, groupId, isOpen]);

  // Repli : lecture unique de la configuration uniquement si `associationSettings` n'est pas fourni par le parent
  useEffect(() => {
    if (hasProvidedSettings || !groupId || !isOpen) return undefined;
    const unsub = onSnapshot(doc(db, 'associations', groupId), (docSnap) => {
      if (docSnap.exists()) setFetchedSettings(docSnap.data());
    }, (err) => console.warn('GigEventCreateModal - Erreur lecture configuration association :', err));
    return () => unsub();
  }, [hasProvidedSettings, groupId, isOpen]);

  useEffect(() => {
    if (!gig) return;
    const prefill = buildAgendaPrefillFromGig(gig, getTodayIsoDate(), t('diffusion.event.budgetLine'));
    setFormData({
      ...BASE_EVENT_FORM,
      ...prefill.formData
    });
  }, [gig?.id, isOpen]);

  if (!isOpen || !gig) return null;

  const isPastEventDate = isPastIsoDate(formData.date, getTodayIsoDate());

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!groupId) return showFeedback(t('diffusion.event.errorNoGroup'), 'error');
    if (!formData.titre.trim()) return showFeedback(t('diffusion.event.errorNoTitle'), 'error');
    if (!formData.date) return showFeedback(t('diffusion.event.errorNoDate'), 'error');

    setSaving(true);
    try {
      const docRef = await addDoc(collection(db, 'events'), {
        groupId: gig.groupId || groupId,
        titre: formData.titre.trim(),
        type: 'prestation',
        date: formData.date,
        dateFin: formData.dateFin || '',
        lieu: formData.lieu?.trim() || '',
        horairesPassages: formData.horairesPassages?.trim() || '',
        horaireCovoiturage: formData.horaireCovoiturage?.trim() || '',
        niveauRequis: formData.niveauRequis || 'tous',
        niveauDanseRequis: formData.niveauDanseRequis || 'aucun',
        lienDocument: formData.lienDocument?.trim() || '',
        distanceAllerRetourKm: parseFloat(formData.distanceAllerRetourKm) || 0,
        status: formData.status || (formData.isOption ? 'a_confirmer' : 'confirme'),
        isOption: Boolean(formData.isOption),
        isPublic: isPastEventDate ? false : Boolean(formData.isPublic),
        sendPushNotification: isPastEventDate ? false : (formData.sendPushNotification !== false),
        activerRecolteMedias: isPastEventDate ? false : (formData.activerRecolteMedias !== false),
        montantRecette: parseFloat(formData.montantRecette) || 0,
        budgetRecettes: Array.isArray(formData.budgetRecettes) ? formData.budgetRecettes : [],
        budgetDepenses: Array.isArray(formData.budgetDepenses) ? formData.budgetDepenses : [],
        dateLimiteInscription: formData.dateLimiteInscription || '',
        description: formData.description?.trim() || '',
        setlist: normalizeSetlistArray(formData.setlist),
        inscriptions: [],
        gigId: gig.id,
        createdFromGigId: gig.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      const nextGigStatus = resolveGigStatusAfterAgendaLink(gig.status);
      const gigPatch = { eventId: docRef.id, updatedAt: serverTimestamp() };
      if (nextGigStatus && nextGigStatus !== gig.status) {
        gigPatch.status = nextGigStatus;
      }
      await updateDoc(doc(db, 'gigs_pipeline', gig.id), gigPatch);
      setExistingEventId(docRef.id);
      if (onSuccess) onSuccess(gig.id);
      onClose();
    } catch (err) {
      console.error('GigEventCreateModal - Erreur création événement dans events :', err);
      showFeedback(t('diffusion.event.errorSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openAgendaEvent = () => {
    onClose();
    if (typeof onOpenAgendaEvent === 'function') onOpenAgendaEvent(existingEventId);
  };

  return (
    <DiffusionModalShell icon="📅" title={t('diffusion.event.modalTitle')} maxWidth="max-w-3xl" onClose={onClose} closeDisabled={saving}>
      <EmailStatusBanner feedback={feedback} />
      {existingEventId ? (
        <GigEventCreateShield
          existingEventId={existingEventId}
          onOpenAgendaEvent={openAgendaEvent}
          onClose={onClose}
        />
      ) : checkingExisting ? (
        <div className="py-16 text-center text-xs font-bold text-stone-400 uppercase tracking-widest animate-pulse">
          {t('diffusion.event.checking')}
        </div>
      ) : (
        <>
          {isPastEventDate && (
            <div className="p-3 rounded border border-[var(--color-cordel-ocre)]/60 bg-amber-50/80 text-xs text-amber-950 font-semibold leading-relaxed">
              🗂️ {t('diffusion.event.pastSilentBanner')}
            </div>
          )}
          <EventCreateForm
          formData={formData}
          setFormData={setFormData}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
          handleCloseForm={onClose}
          saving={saving}
          dressCodes={assoc.dressCodes || []}
          createConfig={CREATE_CONFIG}
          rawCreateConfig={assoc.eventTypeConfigs || {}}
          associationEventTypes={Array.isArray(assoc.eventTypes) && assoc.eventTypes.length > 0 ? assoc.eventTypes : DEFAULT_EVENT_TYPES}
          adresseLocal={assoc.adresseLocal || ''}
          lieuxImportants={Array.isArray(assoc.lieuxImportants) ? assoc.lieuxImportants : []}
          defaultLocationsByEventType={assoc.defaultLocationsByEventType || {}}
          eventTypeConfigs={assoc.eventTypeConfigs || {}}
          t={t}
          groupId={gig.groupId || groupId}
        />
        </>
      )}
    </DiffusionModalShell>
  );
}
