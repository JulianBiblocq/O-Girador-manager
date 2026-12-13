import React, { useState, useEffect, useRef } from 'react';
import { collection, query, where, onSnapshot, doc, updateDoc, addDoc, getDocs } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import {
  persistStudioSocialTags,
  persistStudioSocialLexique,
  persistStudioSocialMentions
} from '../utils/studioSocialLexiqueActions';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { useTranslation } from './LanguageContext';
import { XiloMegaphone } from './XiloIcons';
import useConfirm from '../hooks/useConfirm';
import { getSocialVideoThumbnail } from '../utils/videoUtils';
import { getStudioLexiqueDefaultsForUniverse } from '../config/studioSocialConfig';
import { renderStudioSocialCanvas } from '../utils/studioSocialCanvasRenderer';
import { resolveIntlLocale } from '../utils/standaloneI18n';
import { useAgendaToast } from '../hooks/useAgendaToast';
import AgendaToastBanner from './agenda/AgendaToastBanner';
import StudioTextToolbar from './studio/StudioTextToolbar';
import { DEFAULT_STUDIO_LEXIQUE, DEFAULT_STUDIO_MENTIONS } from './studio/StudioQuickChips';
import StudioMultiPhotoManager from './studio/StudioMultiPhotoManager';
import StudioSocialPreview from './studio/StudioSocialPreview';

export default function StudioSocial({ groupId, branding, onBack, role, isSystemAdmin, user, profileData, onNavigateToView }) {
  const { t, locale } = useTranslation();
  const intlLocale = resolveIntlLocale(locale);
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast(4200);
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [varalImages, setVaralImages] = useState([]);
  
  // Collection ordonnée des photos de la publication réseaux
  const [mediaList, setMediaList] = useState([]);
  const backgroundImageUrl = mediaList[0]?.url || '';
  
  // Vidéo sociale & miniature
  const [socialVideoUrl, setSocialVideoUrl] = useState('');
  const [savingVideoUrl, setSavingVideoUrl] = useState(false);
  
  const [hashtags, setHashtags] = useState('#OGirador');
  const [publicationText, setPublicationText] = useState('');
  const [copySuccess, setCopySuccess] = useState(false);
  const [imageCopied, setImageCopied] = useState(false);
  const [canvasError, setCanvasError] = useState(false);
  
  const canvasRef = useRef(null);
  const textareaRef = useRef(null);

  const isAuthorized = role === 'mestre' || role === 'super-admin' || role === 'admin' || role === 'bureau' || isSystemAdmin === true;

  const [availableSocialTags, setAvailableSocialTags] = useState([]);
  const [newSocialTag, setNewSocialTag] = useState('');
  const [editingTagIdx, setEditingTagIdx] = useState(null);
  const [editingTagValue, setEditingTagValue] = useState('');

  // États pour les chips de vocabulaire, mentions et équivalences de l'association
  const [studioLexique, setStudioLexique] = useState(DEFAULT_STUDIO_LEXIQUE);
  const [studioMentions, setStudioMentions] = useState(DEFAULT_STUDIO_MENTIONS);
  const [studioEquivalences, setStudioEquivalences] = useState([]);
  const [newLexiqueTerm, setNewLexiqueTerm] = useState('');
  const [newMention, setNewMention] = useState('');

  // Récupérer social tags, lexique et mentions from Firestore associations/{groupId}
  useEffect(() => {
    if (!groupId || !(Boolean(auth?.currentUser?.uid) || isDemoMode())) return;
    const assocRef = doc(db, 'associations', groupId);
    const unsubscribe = onSnapshot(assocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const universeDefaults = getStudioLexiqueDefaultsForUniverse(data.universeId || data.universe || 'maracatu');

        // 1. Si la configuration structurée studioLexiqueConfig existe
        if (data.studioLexiqueConfig) {
          const cfg = data.studioLexiqueConfig;
          setStudioMentions(Array.isArray(cfg.mentions) && cfg.mentions.length > 0 ? cfg.mentions : universeDefaults.mentionsObjects);
          if (Array.isArray(cfg.equivalences) && cfg.equivalences.length > 0) {
            setStudioEquivalences(cfg.equivalences);
            const activeChips = cfg.equivalences
              .filter((eq) => eq.activeChip !== false)
              .map((eq) => eq.preferred || eq.recommande)
              .filter(Boolean);
            setStudioLexique(activeChips.length > 0 ? activeChips : universeDefaults.lexique);
          } else {
            setStudioEquivalences(universeDefaults.equivalences);
            setStudioLexique(universeDefaults.lexique);
          }
          setAvailableSocialTags(Array.isArray(cfg.hashtags) && cfg.hashtags.length > 0 ? cfg.hashtags : universeDefaults.hashtags);
        } else {
          // 2. Repli rétrocompatible sur les champs individuels ou les presets d'univers
          setAvailableSocialTags(Array.isArray(data.studioSocialTags) && data.studioSocialTags.length > 0 ? data.studioSocialTags : universeDefaults.hashtags);
          setStudioLexique(Array.isArray(data.studioLexique) && data.studioLexique.length > 0 ? data.studioLexique : universeDefaults.lexique);
          setStudioMentions(Array.isArray(data.studioMentions) && data.studioMentions.length > 0 ? data.studioMentions : universeDefaults.mentions);
          setStudioEquivalences(universeDefaults.equivalences);
        }
      }
    }, (err) => {
      console.error("StudioSocial - Erreur snapshot tags :", err);
    });
    return () => unsubscribe();
  }, [groupId]);

  // Synchroniser hashtags state when availableSocialTags changes
  useEffect(() => {
    const defaultTags = ['#OGirador', ...availableSocialTags].join(' ');
    setHashtags(defaultTags);
  }, [availableSocialTags]);

  // 1. Récupérer Events
  useEffect(() => {
    if (!groupId || !(Boolean(auth?.currentUser?.uid) || isDemoMode())) {
      setEvents([]);
      return;
    }
    const eventsRef = collection(db, 'events');
    const q = query(eventsRef, where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const fetchedEvents = [];
      querySnapshot.forEach((doc) => {
        fetchedEvents.push({ id: doc.id, ...doc.data() });
      });
      // Trier events: upcoming first chronologically, then past descending
      const now = new Date();
      const upcoming = fetchedEvents
        .filter(e => new Date(e.date) >= now)
        .sort((a, b) => new Date(a.date) - new Date(b.date));
      const past = fetchedEvents
        .filter(e => new Date(e.date) < now)
        .sort((a, b) => new Date(b.date) - new Date(a.date));
      
      setEvents([...upcoming, ...past]);
    }, (err) => {
      console.error("StudioSocial - Erreur snapshot événements :", err);
    });
    return () => unsubscribe();
  }, [groupId]);

  // Auto-select event from URL query parameter
  useEffect(() => {
    if (events.length === 0) return;
    const searchParams = new URLSearchParams(window.location.search);
    const urlEventId = searchParams.get('eventId');
    if (urlEventId) {
      const ev = events.find(x => x.id === urlEventId);
      if (ev) {
        setSelectedEvent(ev);
        setSocialVideoUrl(ev.socialVideoUrl || ev.videoUrl || '');
        const thumb = ev.socialThumbnailUrl || (ev.socialVideoUrl ? getSocialVideoThumbnail(ev.socialVideoUrl) : null);
        if (ev.imageUrl || thumb) {
          const posterUrl = ev.imageUrl || thumb;
          setMediaList([{
            id: `evt_${Date.now()}`,
            url: posterUrl,
            name: `Affiche : ${ev.titre || 'Événement'}`,
            source: 'event',
            isCover: true,
            isUploading: false
          }]);
        } else {
          setMediaList([]);
        }
      }
    }
  }, [events]);

  // 2. Récupérer Varal Images (Tous les médias visuels du Varal et des galeries d'événements)
  useEffect(() => {
    if (!groupId || !(Boolean(auth?.currentUser?.uid) || isDemoMode())) {
      setVaralImages([]);
      return;
    }
    const docsRef = collection(db, 'documents');
    const q = query(docsRef, where('groupId', '==', groupId));
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const fetchedDocs = [];
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const candidateUrl = data.fileUrl || data.url || data.imageUrl || data.photoUrl || data.visuelAnimeUrl || '';
        
        // Détecter si le document est une image ou contient une URL d'image exploitable
        const isExplicitImage = data.type === 'image' || data.typeDoc === 'image';
        const hasImageExt = /\.(jpg|jpeg|png|gif|webp|svg)(\?.*)?$/i.test(candidateUrl);
        const isStorageImage = candidateUrl.includes('firebasestorage.googleapis.com') && 
          !candidateUrl.includes('.pdf') && 
          !candidateUrl.includes('.mp3') && 
          !candidateUrl.includes('.wav') && 
          !candidateUrl.includes('.mp4');

        if (candidateUrl && (isExplicitImage || hasImageExt || isStorageImage)) {
          fetchedDocs.push({
            id: docSnap.id,
            titre: data.titre || data.nom || 'Photo Varal',
            fileUrl: candidateUrl,
            categorie: data.categorie || data.categoryId || 'Varal',
            dateAjout: data.dateAjout || data.date || ''
          });
        }
      });

      // Compléter avec les affiches et visuels des événements
      events.forEach((ev) => {
        if (ev.imageUrl && !fetchedDocs.some(d => d.fileUrl === ev.imageUrl)) {
          fetchedDocs.push({
            id: `evt-img-${ev.id}`,
            titre: `Affiche : ${ev.titre || 'Événement'}`,
            fileUrl: ev.imageUrl,
            categorie: 'Événements',
            dateAjout: ev.dateDebut || ev.date || ''
          });
        }
      });

      fetchedDocs.sort((a, b) => new Date(b.dateAjout || 0) - new Date(a.dateAjout || 0));
      setVaralImages(fetchedDocs);
    }, (err) => {
      console.error("StudioSocial - Erreur snapshot images varal :", err);
    });
    return () => unsubscribe();
  }, [groupId, events]);

  // 3. Gérer Event selection change
  const handleEventChange = (e) => {
    const eventId = e.target.value;
    const ev = events.find(x => x.id === eventId);
    setSelectedEvent(ev || null);
    setSocialVideoUrl(ev?.socialVideoUrl || ev?.videoUrl || '');
    
    if (ev) {
      const thumb = ev.socialThumbnailUrl || (ev.socialVideoUrl ? getSocialVideoThumbnail(ev.socialVideoUrl) : null);
      const posterUrl = ev.imageUrl || thumb;
      if (posterUrl) {
        setMediaList([{
          id: `evt_${Date.now()}`,
          url: posterUrl,
          name: `Affiche : ${ev.titre || 'Événement'}`,
          source: 'event',
          isCover: true,
          isUploading: false
        }]);
      } else {
        setMediaList([]);
      }
    } else {
      setMediaList([]);
    }

    const defaultTags = ['#OGirador', ...availableSocialTags].join(' ');
    setHashtags(defaultTags);
  };

  /**
   * Sauvegarde le lien vidéo et sa miniature générée automatiquement dans Firestore
   */
  const handleSaveVideoUrl = async () => {
    if (!selectedEvent?.id) return;
    setSavingVideoUrl(true);
    try {
      const cleanUrl = socialVideoUrl.trim();
      const thumbnailUrl = getSocialVideoThumbnail(cleanUrl);
      const eventRef = doc(db, 'events', selectedEvent.id);

      const updatePayload = {
        socialVideoUrl: cleanUrl,
        socialThumbnailUrl: thumbnailUrl || null
      };

      // Si aucune affiche visuelle n'existait, utiliser la miniature vidéo générée
      if (thumbnailUrl && !selectedEvent.imageUrl) {
        updatePayload.imageUrl = thumbnailUrl;
      }

      await updateDoc(eventRef, updatePayload);

      // Mettre à jour l'événement local sélectionné
      setSelectedEvent(prev => prev ? { ...prev, ...updatePayload } : null);

      if (thumbnailUrl) {
        setMediaList(prev => {
          if (!prev.some(m => m.url === thumbnailUrl)) {
            return [{
              id: `video_thumb_${Date.now()}`,
              url: thumbnailUrl,
              name: t('studio.communication.miniatureVideo'),
              source: 'event',
              isCover: prev.length === 0,
              isUploading: false
            }, ...prev];
          }
          return prev;
        });
      }
    } catch (err) {
      console.error("StudioSocial - Erreur sauvegarde vidéo :", err);
      showToast(t('studio.communication.erreurLorsDeLEnregistrement'), 'error');
    } finally {
      setSavingVideoUrl(false);
    }
  };

  const handleAddSocialTag = async (e) => {
    e.preventDefault();
    if (!newSocialTag.trim()) return;
    let tag = newSocialTag.trim();
    if (!tag.startsWith('#')) {
      tag = '#' + tag;
    }
    if (tag.toLowerCase() === '#ogirador') {
      showToast(t('studio.communication.leTagOgiradorEstFixe'), 'info');
      return;
    }
    if (availableSocialTags.includes(tag)) {
      showToast(t('studio.communication.ceTagExisteDeja'), 'info');
      return;
    }
    const updatedTags = [...availableSocialTags, tag];
    try {
      await persistStudioSocialTags({ groupId, hashtags: updatedTags, mentions: studioMentions, equivalences: studioEquivalences });
      setNewSocialTag('');
    } catch (err) {
      console.error("Erreur ajout tag social :", err);
      showToast(t('studio.communication.erreurLorsDeLAjout'), 'error');
    }
  };

  const handleUpdateSocialTag = async (idx, _oldTag) => {
    if (!editingTagValue.trim()) return;
    let tag = editingTagValue.trim();
    if (!tag.startsWith('#')) {
      tag = '#' + tag;
    }
    if (tag.toLowerCase() === '#ogirador') {
      showToast(t('studio.communication.studioSocial_leTagOgiradorEstFixe'), 'info');
      return;
    }
    const tagMatches = availableSocialTags.some((tagItem, i) => {
      const existing = typeof tagItem === 'string' ? tagItem : (tagItem?.tag || tagItem?.label || '');
      return i !== idx && existing.toLowerCase() === tag.toLowerCase();
    });
    if (tagMatches) {
      showToast(t('studio.communication.ceTagExisteDeja'), 'info');
      return;
    }
    const updatedTags = [...availableSocialTags];
    updatedTags[idx] = tag;
    try {
      await persistStudioSocialTags({ groupId, hashtags: updatedTags, mentions: studioMentions, equivalences: studioEquivalences });
      setEditingTagIdx(null);
      setEditingTagValue('');
    } catch (err) {
      console.error("Erreur modification tag social :", err);
      showToast(t('studio.communication.erreurLorsDeLaModification'), 'error');
    }
  };

  const handleDeleteSocialTag = async (tagToDelete) => {
    const tagStr = typeof tagToDelete === 'string' ? tagToDelete : (tagToDelete?.tag || tagToDelete?.label || '');
    if (tagStr.toLowerCase() === '#ogirador') {
      showToast(t('studio.communication.leTagOgiradorEstFixe2'), 'info');
      return;
    }
    const ok = await confirm({
      title: t('studioVaralUi.deleteTagTitle'),
      message: t('studioVaralUi.deleteTagConfirmMsg', { tag: tagStr }),
      confirmText: t('studioVaralUi.confirmYesDelete'),
      cancelText: t('common.cancel'),
      variant: 'danger'
    });
    if (!ok) return;
    const updatedTags = availableSocialTags.filter((tagItem) => {
      const current = typeof tagItem === 'string' ? tagItem : (tagItem?.tag || tagItem?.label || '');
      return current !== tagStr;
    });
    try {
      await persistStudioSocialTags({ groupId, hashtags: updatedTags, mentions: studioMentions, equivalences: studioEquivalences });
    } catch (err) {
      console.error("Erreur suppression tag social :", err);
      showToast(t('studio.communication.erreurLorsDeLaSuppression'), 'error');
    }
  };

  // Gestion des mots-clés du lexique pour l'administrateur
  const handleAddLexiqueTerm = async (e) => {
    e.preventDefault();
    const term = newLexiqueTerm.trim().toLowerCase();
    if (!term || !groupId) return;
    const alreadyExists = studioLexique.some((lexTerm) => {
      const label = typeof lexTerm === 'string' ? lexTerm : (lexTerm?.preferred || lexTerm?.recommande || lexTerm?.term || '');
      return label.toLowerCase() === term;
    });
    if (alreadyExists) {
      showToast(t('studio.communication.ceMotExisteDejaDans'), 'info');
      return;
    }
    const updated = [...studioLexique, term];
    try {
      await persistStudioSocialLexique({ groupId, studioLexique: updated });
      setStudioLexique(updated);
      setNewLexiqueTerm('');
    } catch (err) {
      console.error("Erreur ajout terme lexique :", err);
      showToast(t('studio.communication.studioSocial_erreurLorsDeLAjout'), 'error');
    }
  };

  const handleDeleteLexiqueTerm = async (termToDelete) => {
    if (!groupId) return;
    const targetLabel = typeof termToDelete === 'string'
      ? termToDelete
      : (termToDelete?.preferred || termToDelete?.recommande || termToDelete?.term || '');
    const updated = studioLexique.filter((lexTerm) => {
      const label = typeof lexTerm === 'string' ? lexTerm : (lexTerm?.preferred || lexTerm?.recommande || lexTerm?.term || '');
      return label !== targetLabel;
    });
    try {
      await persistStudioSocialLexique({ groupId, studioLexique: updated });
      setStudioLexique(updated);
    } catch (err) {
      console.error("Erreur suppression terme lexique :", err);
    }
  };

  // Gestion des mentions sociales pour l'administrateur
  const handleAddMention = async (e) => {
    e.preventDefault();
    let mention = newMention.trim();
    if (!mention || !groupId) return;
    if (!mention.startsWith('@')) {
      mention = '@' + mention;
    }
    const alreadyExists = studioMentions.some((m) => {
      const h = typeof m === 'object' && m !== null ? m.handle : m;
      return h?.toLowerCase() === mention.toLowerCase();
    });
    if (alreadyExists) {
      showToast(t('studio.communication.cetteMentionExisteDeja'), 'info');
      return;
    }

    const hasObjects = studioMentions.some((m) => typeof m === 'object' && m !== null);
    const newEntry = hasObjects
      ? { id: `m_${Date.now()}`, handle: mention, label: mention.replace(/^@/, '') }
      : mention;

    const updated = [...studioMentions, newEntry];
    try {
      await persistStudioSocialMentions({ groupId, mentions: updated, equivalences: studioEquivalences, hashtags: availableSocialTags });
      setStudioMentions(updated);
      setNewMention('');
    } catch (err) {
      console.error("Erreur ajout mention :", err);
      showToast(t('studio.communication.erreurLorsDeLAjout2'), 'error');
    }
  };

  const handleDeleteMention = async (mentionToDelete) => {
    if (!groupId) return;
    const targetKey = typeof mentionToDelete === 'object' && mentionToDelete !== null
      ? (mentionToDelete.id || mentionToDelete.handle)
      : mentionToDelete;

    const updated = studioMentions.filter((m) => {
      const key = typeof m === 'object' && m !== null ? (m.id || m.handle) : m;
      return key !== targetKey;
    });

    try {
      await persistStudioSocialMentions({ groupId, mentions: updated, equivalences: studioEquivalences, hashtags: availableSocialTags });
      setStudioMentions(updated);
    } catch (err) {
      console.error("Erreur suppression mention :", err);
    }
  };

  // Synchroniser selectedEvent avec la liste des événements en temps réel
  useEffect(() => {
    if (!selectedEvent || events.length === 0) return;
    const freshEvent = events.find(x => x.id === selectedEvent.id);
    if (freshEvent && freshEvent.imageUrl !== selectedEvent.imageUrl) {
      setSelectedEvent(freshEvent);
    }
  }, [events, selectedEvent]);

  // 7. Auto build publication text
  useEffect(() => {
    if (!selectedEvent) {
      setPublicationText('');
      return;
    }

    const dateObj = new Date(selectedEvent.date);
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    let dateStr = dateObj.toLocaleDateString(intlLocale, options);
    
    if (selectedEvent.horairesPassages) {
      dateStr += ` (${selectedEvent.horairesPassages})`;
    } else {
      const hours = String(dateObj.getHours()).padStart(2, '0');
      const minutes = String(dateObj.getMinutes()).padStart(2, '0');
      if (hours !== '00' || minutes !== '00') {
        dateStr += ` ${t('studioVaralUi.atTimePrefix')} ${hours}h${minutes}`;
      }
    }

    let text = `${selectedEvent.titre || ''}\n`;
    text += `📅 ${dateStr}\n`;
    if (selectedEvent.lieu) {
      text += `📍 ${selectedEvent.lieu}\n`;
    }
    if (selectedEvent.lienSocial) {
      text += `🔗 ${t('studioVaralUi.eventLinkPrefix')} ${selectedEvent.lienSocial}\n`;
    }
    if (hashtags) {
      text += `\n${hashtags}`;
    }
    setPublicationText(text);
  }, [selectedEvent, hashtags, intlLocale, t]);

  // 10. Draw Canvas Function (délégué au moteur extrait)
  const drawCanvas = () => renderStudioSocialCanvas({
    canvas: canvasRef.current,
    selectedEvent,
    backgroundImageUrl,
    logoUrl: branding?.logoUrl,
    intlLocale,
    defaultEventLabel: t('studioVaralUi.defaultEventLabel'),
    atTimePrefix: t('studioVaralUi.atTimePrefix'),
    onCanvasError: setCanvasError
  });

  // 11. Redraw on options changes
  useEffect(() => {
    drawCanvas();
  }, [selectedEvent, backgroundImageUrl, branding?.logoUrl, hashtags, intlLocale]);

  // 12. Copy generated text to clipboard
  const handleCopyText = async () => {
    if (!publicationText) return;
    try {
      await navigator.clipboard.writeText(publicationText);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2500);
    } catch (err) {
      console.error("StudioSocial - Erreur copie :", err);
    }
  };

  // 13. Download visual fallback
  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      const link = document.createElement('a');
      const cleanTitle = (selectedEvent?.titre || 'publication').toLowerCase().replace(/[^a-z0-9]/g, '_');
      link.download = `pub_${cleanTitle}.jpg`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("StudioSocial - Erreur téléchargement :", err);
      showToast(t('studio.communication.erreurDeTelechargementVousPouvez'), 'error');
    }
  };

  // 14. Native Share using Web Share API
  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.toBlob(async (blob) => {
      if (!blob) {
        showToast(t('studio.communication.generationDeLImageImpossible'), 'error');
        return;
      }
      
      const cleanTitle = (selectedEvent?.titre || 'publication').toLowerCase().replace(/[^a-z0-9]/g, '_');
      const file = new File([blob], `pub_${cleanTitle}.jpg`, { type: 'image/jpeg' });
      
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: selectedEvent?.titre || t('studioSocial.shareTitle') || 'Nouvelle publication',
            text: publicationText
          });
        } catch (err) {
          if (err.name !== 'AbortError') {
            console.error("Partage natif échoué :", err);
            handleDownload();
          }
        }
      } else {
        handleDownload();
      }
    }, 'image/jpeg', 0.95);
  };

  // 15. Direct Image Copy to Clipboard (Clipboard API)
  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!navigator.clipboard || !window.ClipboardItem) {
      showToast(t('studio.communication.votreNavigateurNePrendPas'), 'info');
      return;
    }

    canvas.toBlob(async (blob) => {
      if (!blob) {
        showToast(t('studio.communication.extractionDeLImageImpossible'), 'error');
        return;
      }
      try {
        if (typeof window === 'undefined' || typeof window.ClipboardItem === 'undefined') {
          throw new Error(t('studio.communication.votreNavigateurNeSupportePas'));
        }
        await navigator.clipboard.write([
          new window.ClipboardItem({ 'image/png': blob })
        ]);
        setImageCopied(true);
        setTimeout(() => setImageCopied(false), 2500);
      } catch (err) {
        console.error("StudioSocial - Erreur copie image :", err);
        showToast(t('studioVaralUi.clipboardImageError', { error: err.message || err }), 'error');
      }
    }, 'image/png');
  };

  const [sendingValidation, setSendingValidation] = useState(false);

  // 16. Envoi pour validation collaborative vers le Forum (Porte-Voix)
  const handleSendForValidation = async () => {
    if (!selectedEvent && !publicationText) {
      showToast(t('studio.communication.veuillezSelectionnerUnEvenementOu'), 'info');
      return;
    }
    setSendingValidation(true);

    try {
      const canvas = canvasRef.current;
      let uploadedVisualUrl = '';

      // 1. Export du Canvas en Blob et téléversement sécurisé dans Firebase Storage
      // Stockage sous documents/{groupId}/studio_validation/... pour cloisonnement SaaS
      if (canvas) {
        try {
          const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
          if (blob) {
            const cleanTitle = (selectedEvent?.titre || 'publication').toLowerCase().replace(/[^a-z0-9]/g, '_');
            const storagePath = `documents/${groupId}/studio_validation/${cleanTitle}_${Date.now()}.png`;
            const storageRef = ref(storage, storagePath);
            const snap = await uploadBytes(storageRef, blob);
            uploadedVisualUrl = await getDownloadURL(snap.ref);
          }
        } catch (canvasErr) {
          console.warn("StudioSocial - Image canvas non exportable, repli sur image existante :", canvasErr);
        }
      }

      const mediaUrls = mediaList.map(m => m.url).filter(Boolean);
      const visualUrl = uploadedVisualUrl || mediaUrls[0] || selectedEvent?.imageUrl || '';

      if (!groupId) throw new Error("Association introuvable : impossible de soumettre la publication.");
      let targetChannelId = `${groupId}_bureau`;
      try {
        const channelsRef = collection(db, 'forum_channels');
        const qChan = query(channelsRef, where('groupId', '==', groupId));
        const chanSnap = await getDocs(qChan);
        const channelsList = [];
        chanSnap.forEach(d => channelsList.push({ id: d.id, ...d.data() }));

        const validationChan = channelsList.find(c => {
          const n = (c.name || '').toLowerCase();
          return n === 'validation comm' || n === 'validation' || n.includes('validation');
        });
        const bureauCaChan = channelsList.find(c => ['bureau', 'ca'].includes((c.name || '').toLowerCase()));
        const privateChan = channelsList.find(c => Array.isArray(c.readRoles) && !c.readRoles.includes('all') && c.readRoles.length > 0);
        const generalChan = channelsList.find(c => ['général', 'general'].includes((c.name || '').toLowerCase()));
        const fallbackChan = channelsList[0];

        targetChannelId = validationChan?.id || bureauCaChan?.id || privateChan?.id || generalChan?.id || fallbackChan?.id || `${groupId}_bureau`;
      } catch (cErr) {
        console.warn("StudioSocial - Erreur recherche salon forum :", cErr);
        targetChannelId = `${groupId}_bureau`;
      }

      const nowIso = new Date().toISOString();
      const authorName = profileData ? `${profileData.prenom || ''} ${profileData.nom || ''}`.trim() : (user?.displayName || 'Membre');
      const eventTitle = selectedEvent?.titre || 'Publication Réseaux';

      let messageHtml = `<p><strong>Proposition de publication réseaux sociaux</strong>`;
      if (mediaUrls.length > 1) {
        messageHtml += ` <em>(${mediaUrls.length} photos)</em></p>`;
        messageHtml += `<div style="display:flex; flex-wrap:wrap; gap:8px; margin: 12px 0;">`;
        mediaUrls.forEach((url, i) => {
          messageHtml += `<a href="${url}" target="_blank" rel="noopener noreferrer"><img src="${url}" alt="Photo ${i + 1}" style="width:120px; height:120px; object-fit:cover; border-radius:6px; border:2px solid #181716;" /></a>`;
        });
        messageHtml += `</div>`;
      } else if (visualUrl) {
        messageHtml += `</p><p><img src="${visualUrl}" alt="Visuel proposition" style="max-width:100%; max-height:400px; object-fit:contain; border-radius:6px; border:2px solid #181716;" /></p>`;
      } else {
        messageHtml += `</p>`;
      }
      messageHtml += `<p><strong>Texte & Hashtags proposés :</strong></p><pre style="white-space:pre-wrap; font-family:inherit; background:#fbf9f4; padding:8px; border:1px solid #ccc; border-radius:4px;">${publicationText}</pre>`;

      // Création du sujet dans le salon privé du Forum avec structure validationData
      const threadDocRef = await addDoc(collection(db, 'forum'), {
        titre: `[Validation Comm'] ${eventTitle}`,
        categorie: 'Général',
        groupId,
        channelId: targetChannelId,
        auteurId: user?.uid || 'system',
        auteurNom: authorName,
        dateCreation: nowIso,
        derniereModification: nowIso,
        isPinned: true,
        validationData: {
          eventId: selectedEvent?.id || null,
          eventTitre: eventTitle,
          statut: 'en_attente',
          redacteurId: user?.uid || 'system',
          redacteurNom: authorName,
          visuelUrl: visualUrl,
          mediaUrls: mediaUrls.length > 0 ? mediaUrls : (visualUrl ? [visualUrl] : []),
          texte: publicationText,
          dateSoumission: nowIso
        },
        reponses: [
          {
            auteurId: user?.uid || 'system',
            auteurNom: authorName,
            message: messageHtml,
            dateCreation: nowIso
          }
        ]
      });

      // Mise à jour de l'événement dans Firestore uniquement si sélectionné
      if (selectedEvent?.id) {
        const eventRef = doc(db, 'events', selectedEvent.id);
        const eventUpdate = {
          statutPublication: 'en_attente',
          publicationTexte: publicationText,
          publicationVisuelUrl: visualUrl,
          publicationMediaUrls: mediaUrls,
          publicationValidationThreadId: threadDocRef.id,
          publicationRedacteurId: user?.uid || 'system',
          publicationDateSoumission: nowIso
        };

        await updateDoc(eventRef, eventUpdate);

        // Mettre à jour l'événement local sélectionné
        setSelectedEvent(prev => prev ? { ...prev, ...eventUpdate } : null);
      }

      showToast(t('studio.communication.propositionSoumisePourValidationLe'), 'success');
    } catch (err) {
      console.error("StudioSocial - Erreur lors de l'envoi pour validation:", err);
      showToast(t('studioVaralUi.validationSubmitError', { error: err.message || err }), 'error');
    } finally {
      setSendingValidation(false);
    }
  };

  const handleBack = () => {
    // Effacer eventId from URL parameters
    const newUrl = window.location.pathname;
    window.history.replaceState({}, document.title, newUrl);
    if (onBack) onBack();
  };

  return (
    <div className="flex flex-col gap-4 w-full max-w-none text-left font-sans py-3">
      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
      {/* Header bar */}
      <div className="flex justify-between items-center border-b-2 border-dashed border-cordel-master-dark/30 pb-2 select-none">
        <CordelButton variant="default" onClick={handleBack} className="px-3 py-1 text-xs">
          ← {t('studio.communication.retour')}
        </CordelButton>
        <span className="panel-title text-base font-extrabold tracking-wider text-cordel-wood uppercase flex items-center gap-1.5">
          <XiloMegaphone size={16} /> {t('studio.communication.studioSocial')}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mt-2 items-start">
        {/* Left Side: Parameters */}
        <div className="md:col-span-7 flex flex-col gap-4">
          <CordelCard variant="default" useExtremeBorder={true} className="p-5 flex flex-col gap-4">
            {/* Event Selector */}
            <div className="flex flex-col gap-1">
              <div className="flex justify-between items-center">
                <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
                  {t('studio.communication.selectionnerUnEvenement')}
                </label>
                {selectedEvent && (
                  <span className={`theme-stamp-badge text-[8px] rotate-0 font-bold ${
                    selectedEvent.statutPublication === 'approuve'
                      ? 'theme-stamp-badge-vert'
                      : selectedEvent.statutPublication === 'en_attente'
                      ? 'theme-stamp-badge-ocre'
                      : 'theme-stamp-badge-dark'
                  }`}>
                    {selectedEvent.statutPublication === 'approuve'
                      ? t('studio.communication.approuve')
                      : selectedEvent.statutPublication === 'en_attente'
                      ? t('studioVaralUi.statusPendingValidation')
                      : t('studioVaralUi.statusDraft')}
                  </span>
                )}
              </div>
              <select
                onChange={handleEventChange}
                value={selectedEvent?.id || ""}
                className="theme-input w-full font-bold bg-cordel-bg-light"
              >
                <option value="" disabled>
                  {t('studio.communication.choisissezUnEvenement')}
                </option>
                {events.map((ev) => {
                  const evDate = new Date(ev.date);
                  const isPast = evDate < new Date();
                  const formattedDate = evDate.toLocaleDateString(intlLocale, { day: '2-digit', month: '2-digit', year: 'numeric' });
                  return (
                    <option key={ev.id} value={ev.id}>
                      {isPast ? `${t('studio.communication.passe')} ` : "📅 "} {ev.titre} - {formattedDate}
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedEvent && (
              <>
                {/* Champ optionnel : Lien Vidéo (YouTube...) */}
                <div className="flex flex-col gap-1.5 p-3 bg-cordel-bg-light border border-dashed border-cordel-master-dark/20 rounded-[5px]">
                  <label className="text-[10px] uppercase font-extrabold tracking-wider text-cordel-master-dark flex items-center justify-between">
                    <span>🎬 {t('studio.communication.video')}</span>
                    {socialVideoUrl && getSocialVideoThumbnail(socialVideoUrl) && (
                      <span className="text-[9px] text-green-700 font-extrabold px-1.5 py-0.5 bg-green-100 border border-green-400 rounded select-none">
                        {t('studio.communication.miniatureYoutubeDetectee')}
                      </span>
                    )}
                  </label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="url"
                      value={socialVideoUrl}
                      onChange={(e) => setSocialVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="theme-input text-xs font-bold flex-1 bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleSaveVideoUrl}
                      disabled={savingVideoUrl || !socialVideoUrl.trim()}
                      className="px-3 py-1.5 bg-cordel-wood text-white text-xs font-bold rounded-[3px_5px] shadow-[1px_1px_0px_0px_#181716] hover:brightness-105 active:translate-x-[0.5px] active:translate-y-[0.5px] cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {savingVideoUrl ? "..." : (t('common.save') || "Enregistrer")}
                    </button>
                  </div>
                  <p className="text-[9.5px] font-semibold text-cordel-master-dark/70 italic">
                    {t('studio.communication.laMiniatureVideoSeraAutomatiquement')}
                  </p>
                </div>

                {/* Gestionnaire multi-photos avec glisser-déposer, Varal et affiche événement */}
                <StudioMultiPhotoManager
                  groupId={groupId}
                  mediaList={mediaList}
                  setMediaList={setMediaList}
                  selectedEvent={selectedEvent}
                  varalImages={varalImages}
                />

                {/* Hashtags Input */}
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
                    {t('studioSocial.hashtagsLabel') || "Hashtags"}
                  </label>
                  <input
                    type="text"
                    value={hashtags}
                    onChange={(e) => setHashtags(e.target.value)}
                    className="theme-input w-full disabled:opacity-50"
                    placeholder={t('studio.communication.exMaracatuMusique')}
                  />
                </div>

                {/* Interface de Gestion des Tags, Lexique et Mentions pour l'Administrateur */}
                {isAuthorized && (
                  <div className="mt-2 pt-3.5 border-t border-dashed border-cordel-master-dark/15 flex flex-col gap-3">
                    {/* Raccourci vers le gestionnaire complet du Lexique */}
                    {onNavigateToView && (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-amber-50/80 border border-amber-800/30 rounded text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="text-base">⚙️</span>
                          <span className="font-bold text-amber-950">
                            {t('studio.communication.gestionCompleteDuLexiqueMentions')}
                          </span>
                        </div>
                        <CordelButton
                          variant="ocre"
                          size="small"
                          onClick={() => onNavigateToView('studio-lexique')}
                          className="text-[10px] font-black uppercase tracking-wider py-1 px-2.5"
                        >
                          {t('studio.communication.ouvrirLOngletLexique')}
                        </CordelButton>
                      </div>
                    )}

                    {/* 1. Gestion des hashtags */}
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-cordel-wood">
                        {t('studio.communication.hashtagsParDefautDeL')}
                      </span>
                      
                      <div className="flex gap-1.5 flex-wrap items-center">
                        <span className="bg-neutral-200 border border-encre-noire/30 px-2 py-0.5 rounded text-[11px] font-semibold text-neutral-600 select-none">
                          {t('studioVaralUi.fixedTagOgirador')}
                        </span>
                        {availableSocialTags.map((tag, idx) => {
                          const isEditing = editingTagIdx === idx;
                          const tagStr = typeof tag === 'string' ? tag : (tag?.tag || tag?.label || String(tag));
                          return (
                            <div key={idx} className="flex items-center gap-1 bg-cordel-bg-light border border-encre-noire/35 px-2 py-0.5 rounded text-[11px]">
                              {isEditing ? (
                                <div className="flex items-center gap-1 select-none">
                                  <input
                                    type="text"
                                    value={editingTagValue}
                                    onChange={(e) => setEditingTagValue(e.target.value)}
                                    className="border border-encre-noire px-1 py-0.5 rounded text-[10px] w-24 bg-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateSocialTag(idx, tagStr)}
                                    className="text-[var(--color-cordel-vert,#2d6a4f)] hover:brightness-75 font-extrabold"
                                    title={t('studio.communication.enregistrer')}
                                  >
                                    ✓
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingTagIdx(null);
                                      setEditingTagValue('');
                                    }}
                                    className="text-neutral-500 hover:text-neutral-700 font-bold"
                                    title={t('studio.communication.annuler')}
                                  >
                                    ✕
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <span className="font-bold text-encre-noire">{tagStr}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingTagIdx(idx);
                                      setEditingTagValue(tagStr);
                                    }}
                                    className="text-cordel-wood hover:brightness-75 font-semibold ml-1 cursor-pointer"
                                    title={t('studio.communication.modifier')}
                                  >
                                    ✏️
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSocialTag(tagStr)}
                                    className="text-[var(--color-cordel-rouge,#8b2a1a)] hover:brightness-75 font-bold ml-0.5 cursor-pointer"
                                    title={t('studio.communication.supprimer')}
                                  >
                                    ✕
                                  </button>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <form onSubmit={handleAddSocialTag} className="flex gap-2 mt-1 items-center">
                        <input
                          type="text"
                          placeholder={t('studio.communication.nouveauTagExMusique')}
                          value={newSocialTag}
                          onChange={(e) => setNewSocialTag(e.target.value)}
                          className="theme-input text-xs py-1 px-2 flex-1"
                        />
                        <button
                          type="submit"
                          disabled={!newSocialTag.trim()}
                          className="text-[10px] font-black uppercase tracking-wider bg-cordel-secondary text-white px-3 py-1.5 rounded-[4px] border border-encre-noire cursor-pointer hover:brightness-95 disabled:opacity-50"
                        >
                          {t('studio.communication.ajouterTag')}
                        </button>
                      </form>
                    </div>

                    {/* 2. Gestion des mots-clés du lexique rapide */}
                    <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed border-cordel-master-dark/10">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-amber-900">
                        {t('studio.communication.lexiqueDInsertionRapidePersonnalisable')}
                      </span>
                      <div className="flex gap-1.5 flex-wrap items-center">
                        {studioLexique.map((term, idx) => {
                          const isObj = typeof term === 'object' && term !== null;
                          const termLabel = isObj ? (term.preferred || term.recommande || term.term || '') : String(term || '');
                          const key = isObj ? (term.id || termLabel || idx) : `${termLabel}-${idx}`;
                          if (!termLabel) return null;
                          return (
                            <div key={key} className="flex items-center gap-1 bg-amber-50 border border-amber-900/30 px-2 py-0.5 rounded text-[11px]">
                              <span className="font-bold text-amber-950">{termLabel}</span>
                              <button
                                type="button"
                                onClick={() => handleDeleteLexiqueTerm(term)}
                                className="text-[var(--color-cordel-rouge,#8b2a1a)] hover:brightness-75 font-bold ml-0.5 cursor-pointer"
                                title={`Supprimer "${termLabel}" du lexique`}
                              >
                                ✕
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      <form onSubmit={handleAddLexiqueTerm} className="flex gap-2 mt-0.5 items-center">
                        <input
                          type="text"
                          placeholder={t('studio.communication.nouveauMotExMaracatu')}
                          value={newLexiqueTerm}
                          onChange={(e) => setNewLexiqueTerm(e.target.value)}
                          className="theme-input text-xs py-1 px-2 flex-1"
                        />
                        <button
                          type="submit"
                          disabled={!newLexiqueTerm.trim()}
                          className="text-[10px] font-black uppercase tracking-wider bg-amber-800 text-white px-3 py-1.5 rounded-[4px] border border-encre-noire cursor-pointer hover:brightness-95 disabled:opacity-50"
                        >
                          {t('studio.communication.ajouterMot')}
                        </button>
                      </form>
                    </div>

                    {/* 3. Gestion des mentions sociales */}
                    <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed border-cordel-master-dark/10">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-blue-900">
                        {t('studio.communication.mentionsDeComptesPersonnalisablesAdmin')}
                      </span>
                      <div className="flex gap-1.5 flex-wrap items-center">
                        {studioMentions.map((mention, idx) => {
                          const isObj = typeof mention === 'object' && mention !== null;
                          const handle = isObj ? (mention.handle || '') : String(mention || '');
                          const label = isObj && mention.label ? mention.label : handle;
                          const key = isObj ? (mention.id || mention.handle || idx) : `${handle}-${idx}`;

                          if (!handle && !label) return null;

                          return (
                            <div key={key} className="flex items-center gap-1 bg-blue-50 border border-blue-900/30 px-2 py-0.5 rounded text-[11px]">
                              <span className="font-bold text-blue-950">{label}</span>
                              {isObj && mention.label && mention.handle && mention.label !== mention.handle && (
                                <span className="text-[10px] text-blue-900/70 font-mono">({handle})</span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteMention(mention)}
                                className="text-[var(--color-cordel-rouge,#8b2a1a)] hover:brightness-75 font-bold ml-0.5 cursor-pointer"
                                title={`Supprimer "${label || handle}" des mentions`}
                              >
                                ✕
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      <form onSubmit={handleAddMention} className="flex gap-2 mt-0.5 items-center">
                        <input
                          type="text"
                          placeholder={t('studio.communication.nouvelleMentionExNom_partenaire')}
                          value={newMention}
                          onChange={(e) => setNewMention(e.target.value)}
                          className="theme-input text-xs py-1 px-2 flex-1"
                        />
                        <button
                          type="submit"
                          disabled={!newMention.trim()}
                          className="text-[10px] font-black uppercase tracking-wider bg-blue-900 text-white px-3 py-1.5 rounded-[4px] border border-encre-noire cursor-pointer hover:brightness-95 disabled:opacity-50"
                        >
                          {t('studio.communication.ajouterMention')}
                        </button>
                      </form>
                    </div>
                  </div>
                )}
              </>
            )}
          </CordelCard>

          {selectedEvent && (
            <CordelCard variant="default" useExtremeBorder={true} className="p-5 flex flex-col gap-2">
              <div className="flex justify-between items-center">
                <span className="text-[10px] uppercase font-bold tracking-wider text-cordel-master-dark">
                  📝 {t('studio.communication.texteDeLaPublication')}
                </span>
                {selectedEvent.statutPublication && (
                  <span className="text-[9.5px] font-bold text-cordel-master-dark/70">
                    {t('studio.communication.statut')} <strong className="text-encre-noire capitalize">{selectedEvent.statutPublication.replace('_', ' ')}</strong>
                  </span>
                )}
              </div>

              {/* Barre d'outils typographique Unicode, Palette d'émoticônes & Guide */}
              <StudioTextToolbar
                textareaRef={textareaRef}
                text={publicationText}
                onChange={setPublicationText}
                lexique={studioLexique}
                mentions={studioMentions}
                equivalences={studioEquivalences}
                onNavigateToLexique={onNavigateToView ? () => onNavigateToView('studio-lexique') : undefined}
              />

              <textarea
                ref={textareaRef}
                value={publicationText}
                onChange={(e) => setPublicationText(e.target.value)}
                rows={7}
                placeholder={t('studio.communication.redigezOuPersonnalisezVotreLegende')}
                className="theme-input w-full font-mono text-xs p-3 leading-relaxed border border-encre-noire bg-cordel-bg-light rounded-b -mt-2"
              />
              <div className="flex justify-end">
                <CordelButton
                  variant="ocre"
                  onClick={handleCopyText}
                  className="text-xs px-4 py-2 flex items-center gap-1.5"
                >
                  📋 {copySuccess ? (t('studioSocial.copySuccess') || "Copié !") : (t('studioSocial.copyBtn') || "Copier le texte")}
                </CordelButton>
              </div>
            </CordelCard>
          )}
        </div>

        {/* Right Side: Preview & Export interactif (Insta, Facebook, Canvas) */}
        <div className="md:col-span-5 flex flex-col gap-4 items-center">
          <StudioSocialPreview
            mediaList={mediaList}
            branding={branding}
            selectedEvent={selectedEvent}
            publicationText={publicationText}
            canvasRef={canvasRef}
            canvasError={canvasError}
            imageCopied={imageCopied}
            sendingValidation={sendingValidation}
            isUploading={mediaList.some(m => m.isUploading)}
            onDownload={handleDownload}
            onCopyImage={handleCopyImage}
            onShare={handleShare}
            onSendForValidation={handleSendForValidation}
          />
        </div>
      </div>
    </div>
  );
}
