import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, query, where, onSnapshot, doc, addDoc } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { getUniverseDefaultInstruments } from '../../constants/universeDefaults';
import { approvePendingMember, assignMemberCasting } from '../../services/memberLifecycleService';
import PendingMemberOneClickApproval from '../admin/PendingMemberOneClickApproval';
import { useTranslation } from '../LanguageContext';
import { useTerminologyContext } from '../TerminologyContext';
import CordelCard from '../CordelCard';
import CordelButton from '../CordelButton';
import XiloAvatar from '../XiloAvatar';
import { useConfirm } from '../../context/ConfirmContext';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import { buildCastingExportCsv, triggerCastingCsvDownload } from './mestreCastingCsvUtils';
import { sanitizeMemberDanseWishes } from './mestreCastingSanitizer';
import { filterPublicPercussionInstruments, computePupitresList, resolvePupitreForInstrument as resolvePupitreCanonical } from '../../utils/tagUtils';
import {
  getCustomCategories,
  OFFICIAL_CASTING_CATEGORIES,
  sanitizeCastingCategories
} from '../../utils/categoryUtils';
import { getInstrumentIconPath } from '../../utils/instrumentUtils';
import {
  resolvePupitreSpecialtiesMap,
  buildMemberPupitreRolesPatch
} from '../../utils/pupitreSpecialtiesUtils';
import { buildMemberInstrumentValidationPatch } from '../../utils/memberInstrumentAssignmentUtils';
import { resolveMemberArtisticProfile, isValidPercussionInstrument } from '../../utils/memberArtisticProfileUtils';
import CastingAssignmentModal from './CastingAssignmentModal';
import CastingPupitreRolesInline from './CastingPupitreRolesInline';
import {
  CastingInstrumentLevelSelect,
  CastingDanceLevelSelect
} from './CastingLevelSelects';
import MestreVocalSynthesisPanel from './MestreVocalSynthesisPanel';
import { isActiveMember } from '../../utils/memberUtils';

/**
 * Composant MestreOrientationCasting
 * Tableau de bord "Orientation & Casting" pour le Mestre.
 * Permet la validation à 1-clic des vœux d'instruments et la gestion des pupitres.
 */
export default function MestreOrientationCasting({ user, profileData, _onNavigateToMember }) {
  const { t } = useTranslation();
  const { hasDanceSection, universeId } = useTerminologyContext();
  const defaultUniverseInstruments = useMemo(() => getUniverseDefaultInstruments(universeId), [universeId]);
  const { prompt } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [instrumentsDisponibles, setInstrumentsDisponibles] = useState(defaultUniverseInstruments);
  const [linkedInstruments, setLinkedInstruments] = useState([]);
  const [customCategories, setCustomCategories] = useState(OFFICIAL_CASTING_CATEGORIES);
  const [searchTerm, setSearchTerm] = useState('');
  const [showPendingOnly, setShowPendingOnly] = useState(false);
  const [saving, setSaving] = useState(false);
  const [associationSettings, setAssociationSettings] = useState({});
  const [selectedPupitreFilter, setSelectedPupitreFilter] = useState(null);
  const [selectedMemberForAssignment, setSelectedMemberForAssignment] = useState(null);
  const [activeSubTab, setActiveSubTab] = useState('pupitres'); // 'pupitres' | 'vocal'

  const groupId = profileData?.groupId || null;

  // Synchronisation en temps réel de la liste des membres avec assainissement des anciens vœux "Danse"
  useEffect(() => {
    const hasAuthUid = Boolean(user?.uid || profileData?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuthUid) {
      setMembers([]);
      setLoading(false);
      return;
    }

    const usersRef = collection(db, 'users');
    const q = query(usersRef, where('groupId', '==', groupId));

    const unsubscribeUsers = onSnapshot(q, (snapshot) => {
      const fetched = [];
      snapshot.forEach((docSnap) => {
        const rawData = docSnap.data();
        const memberId = docSnap.id;
        const sanitized = sanitizeMemberDanseWishes(rawData, memberId);
        fetched.push({
          id: memberId,
          ...sanitized
        });
      });
      setMembers(fetched);
      setLoading(false);
    }, (error) => {
      console.error("MestreOrientationCasting - Erreur de fetch des utilisateurs :", error);
      setLoading(false);
    });

    return () => unsubscribeUsers();
  }, [groupId]);

  // Synchronisation en temps réel des instruments configurés et liés de l'association
  useEffect(() => {
    const hasAuthUid = Boolean(user?.uid || profileData?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!groupId || !hasAuthUid) return;

    const assocRef = doc(db, 'associations', groupId);
    const unsubscribeAssoc = onSnapshot(assocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (Array.isArray(data.instrumentsDisponibles) && data.instrumentsDisponibles.length > 0) {
          setInstrumentsDisponibles(data.instrumentsDisponibles);
        } else if (Array.isArray(data.instrumentsActifs) && data.instrumentsActifs.length > 0) {
          setInstrumentsDisponibles(data.instrumentsActifs);
        } else {
          setInstrumentsDisponibles([]);
        }

        if (Array.isArray(data.linkedInstruments)) {
          setLinkedInstruments(data.linkedInstruments);
        } else {
          setLinkedInstruments([]);
        }

        setCustomCategories(sanitizeCastingCategories(getCustomCategories(data)));
        setAssociationSettings(data);
      }
    }, (error) => {
      console.error("MestreOrientationCasting - Erreur de chargement des instruments :", error);
    });

    return () => unsubscribeAssoc();
  }, [groupId]);

  // Détection sémantique unifiée via le résolveur artistique SSOT
  const isDanseMember = (m) => resolveMemberArtisticProfile(m, { hasDanceSection }).practicesDance;

  const hasActiveDanseAssignment = (m) => {
    if (!m || !hasDanceSection) return false;
    if (m.niveauDanse === 'aucun') return false;
    return resolveMemberArtisticProfile(m, { hasDanceSection }).practicesDance;
  };

  // Détermine si un membre pratique ou souhaite pratiquer la percussion (exclut les danseurs purs)
  const isPercussionistMember = (m) => {
    if (!m || m.pratiquePercussion === false) return false;
    const artistic = resolveMemberArtisticProfile(m, { hasDanceSection });
    if (artistic.isPureDancer) return false;
    return m.pratiquePercussion === true || artistic.hasValidatedPercussion || artistic.hasActivePercussionWishes;
  };

  // Filtrer les membres actifs (exclure les membres archivés et inactifs)
  const activeMembers = useMemo(() => {
    return members.filter(m => isActiveMember(m) && m.statutActuel !== 'inactive');
  }, [members]);

  // Décompte global en temps réel des danseurs actifs
  const dancersCount = useMemo(() => {
    return activeMembers.filter(isDanseMember).length;
  }, [activeMembers]);

  // Décompte des profils vocaux disponibles
  const vocalProfilesCount = useMemo(() => {
    return activeMembers.filter(m => Boolean(m.vocalProfile?.lowestSolidNote || m.vocalProfile?.vocalProfile?.lowestSolidNote)).length;
  }, [activeMembers]);

  // Liste des percussions de base configurées dans l'association (hors Danse, Mestre)
  const basePercussions = useMemo(() => {
    const raw = (Array.isArray(instrumentsDisponibles) && instrumentsDisponibles.length > 0)
      ? instrumentsDisponibles
      : defaultUniverseInstruments;
    return filterPublicPercussionInstruments(raw);
  }, [instrumentsDisponibles, defaultUniverseInstruments]);

  // Liste consolidée des pupitres de l'association (lie Agbê & Mineiro, Caixa & Tarol...)
  const pupitresList = useMemo(() => {
    return computePupitresList(basePercussions, linkedInstruments);
  }, [basePercussions, linkedInstruments]);

  const specialtiesMap = useMemo(() => {
    return resolvePupitreSpecialtiesMap(associationSettings);
  }, [associationSettings]);

  // Résout le nom du pupitre associé à un instrument (gère les liaisons et équivalences)
  const resolvePupitreForInstrument = useCallback((instName) => {
    return resolvePupitreCanonical(instName, pupitresList, linkedInstruments);
  }, [pupitresList, linkedInstruments]);

  // Liste consolidée de tous les pupitres configurés dans l'association pour l'attribution universelle
  const allAssociationPupitres = useMemo(() => {
    const list = [...pupitresList];
    (instrumentsDisponibles || []).forEach(inst => {
      if (inst && typeof inst === 'string') {
        const clean = inst.trim();
        const resolved = resolvePupitreForInstrument(clean);
        if (!list.includes(clean) && !list.includes(resolved)) {
          list.push(clean);
        }
      }
    });
    return list;
  }, [pupitresList, instrumentsDisponibles, resolvePupitreForInstrument]);

  // Résout l'instrument de la saison précédente pour un membre (aide à la reconduction)
  const resolvePreviousSeasonInstrument = useCallback((m) => {
    if (!m) return null;
    const inst = m.instrumentPrincipal || m.instrument;
    if (inst && inst !== 'En attente' && inst.trim() !== '') return inst;
    if (m.instrumentSecondaire && m.instrumentSecondaire !== 'En attente' && m.instrumentSecondaire.trim() !== '') return m.instrumentSecondaire;
    if (m.instrumentSaison && m.instrumentSaison !== 'En attente' && m.instrumentSaison.trim() !== '') return m.instrumentSaison;
    return null;
  }, []);

  // Pupitres combinés (groupes liés + instruments configurés seuls + Danse tout au bout)
  const displayPupitres = useMemo(() => {
    const result = [];
    const usedInstruments = new Set();

    // 1. Groupes d'instruments liés configurés (ex: "Agbê & Mineiro", "Caixa & Tarol")
    (linkedInstruments || []).forEach((group, idx) => {
      const groupInsts = Array.isArray(group.instruments)
        ? group.instruments
        : (Array.isArray(group) ? group : [group.inst1, group.inst2].filter(Boolean));
      if (groupInsts.length > 0) {
        const name = group.name && group.name.trim() ? group.name.trim() : groupInsts.join(' + ');
        result.push({
          id: `linked-${idx}-${name}`,
          name: name,
          subTitle: group.name ? groupInsts.join(' + ') : '',
          isGroup: true,
          instruments: groupInsts
        });
        groupInsts.forEach(i => usedInstruments.add(String(i).toLowerCase().trim()));
      }
    });

    // 2. Instruments autonomes configurés dans l'association (exclut Danse et rôle Mestre)
    (basePercussions || []).forEach(inst => {
      const lower = String(inst).toLowerCase().trim();
      if (!usedInstruments.has(lower)) {
        result.push({
          id: `single-${inst}`,
          name: inst,
          subTitle: '',
          isGroup: false,
          instruments: [inst]
        });
      }
    });

    // 3. Placer le pupitre Danse TOUT AU BOUT
    result.push({
      id: 'single-Danse',
      name: 'Danse',
      displayName: t('pedagogy.tabDanse'),
      subTitle: t('mestre.casting.filterDanceSection'),
      isGroup: false,
      instruments: ['Danse']
    });

    return result;
  }, [linkedInstruments, basePercussions, t]);

  // Calcul en temps réel des quotas d'effectifs par pupitre
  const quotasByPupitre = useMemo(() => {
    const counts = {};
    displayPupitres.forEach(pupitre => {
      counts[pupitre.id] = { primary: 0, secondary: 0 };
    });

    activeMembers.forEach(member => {
      const rawMain = member.instrument || member.instrumentPrincipal || '';
      const resolvedMain = resolvePupitreForInstrument(rawMain).toLowerCase().trim();
      const mainInst = rawMain.toLowerCase().trim();

      const rawSec = member.instrumentSecondaire || '';
      const resolvedSec = resolvePupitreForInstrument(rawSec).toLowerCase().trim();
      const secInst = rawSec.toLowerCase().trim();

      const allMemberInsts = [
        member.instrument,
        member.instrumentPrincipal,
        member.instrumentSecondaire,
        ...(Array.isArray(member.instrumentsJoues) ? member.instrumentsJoues : []),
        ...(Array.isArray(member.voeuxInstruments) ? member.voeuxInstruments : []),
        member.voeuPrincipal
      ].filter(Boolean).map(i => resolvePupitreForInstrument(i).toLowerCase().trim());

      displayPupitres.forEach(pupitre => {
        if (pupitre.name.toLowerCase() === 'danse') {
          if (isDanseMember(member)) {
            // primary : total de tous les membres inscrits à la danse
            counts[pupitre.id].primary += 1;
            // secondary : décompte des polyvalents (ceux qui jouent également un instrument de percussion)
            const isPolyvalent = isPercussionistMember(member) && mainInst !== 'danse' && mainInst !== '';
            if (isPolyvalent) {
              counts[pupitre.id].secondary += 1;
            }
          }
        } else {
          const pupNameLower = pupitre.name.toLowerCase().trim();
          const matchMain = (pupNameLower === resolvedMain) || (pupNameLower === mainInst) || pupitre.instruments.some(i => {
            const clean = i.toLowerCase().trim();
            return clean === mainInst || clean === resolvedMain || (mainInst && (mainInst.includes(clean) || clean.includes(mainInst)));
          });
          const matchSec = (pupNameLower === resolvedSec) || (pupNameLower === secInst) || pupitre.instruments.some(i => {
            const clean = i.toLowerCase().trim();
            return clean === secInst || clean === resolvedSec || (secInst && (secInst.includes(clean) || clean.includes(secInst)));
          });
          const matchOther = !rawMain && !rawSec && allMemberInsts.some(inst => {
            return inst === pupNameLower || pupitre.instruments.some(i => {
              const clean = i.toLowerCase().trim();
              return clean === inst || (inst && (inst.includes(clean) || clean.includes(inst)));
            });
          });

          if (matchMain || matchOther) {
            counts[pupitre.id].primary += 1;
          } else if (matchSec) {
            counts[pupitre.id].secondary += 1;
          }
        }
      });
    });

    return counts;
  }, [activeMembers, displayPupitres, resolvePupitreForInstrument]);

  // Détermine si un membre a un vœu réellement EN ATTENTE de traitement par le Mestre
  const hasPendingWishForMestre = (m) => {
    const wishesList = Array.isArray(m.voeuxInstruments) && m.voeuxInstruments.length > 0
      ? m.voeuxInstruments.filter(Boolean)
      : [m.voeuPrincipal, m.voeuSecondaire, m.voeuTertiaire].filter(Boolean);

    const hasPercussionWishes = wishesList.some(w => {
      const wishLower = w.toLowerCase().trim();
      return wishLower !== 'danse' && wishLower !== 'chant';
    });

    const inst = (m.instrument || m.instrumentPrincipal || '').toLowerCase().trim();
    const hasAssignedPercussion = inst && inst !== 'danse' && inst !== 'chant' && inst !== 'en attente';

    // Règle Danse : si le membre a une affectation Danse active (niveau débutant ou confirmé),
    // il n'est en attente que s'il a explicitement formulé un vœu de percussion non encore satisfait.
    if (hasActiveDanseAssignment(m)) {
      if (!hasAssignedPercussion && hasPercussionWishes) return true;
      if (hasAssignedPercussion && m.souhaiteChangerInstrument && hasPercussionWishes) return true;
      return false;
    }

    const artistic = resolveMemberArtisticProfile(m, { hasDanceSection });
    if (artistic.isPureDancer) return false;
    if (!isPercussionistMember(m)) return false;

    const isUnassigned = !artistic.hasValidatedPercussion;
    const hasFormulatedWishes = artistic.hasActivePercussionWishes;
    const wantsChange = Boolean(m.souhaiteChangerInstrument);
    const isLegacyDirectChoice = isUnassigned && !hasFormulatedWishes && m.estAncienMembre !== false;

    if (isUnassigned && hasFormulatedWishes) return true;
    if (isLegacyDirectChoice) return true;
    if (!isUnassigned && wantsChange && hasFormulatedWishes) return true;

    return false;
  };

  // Détermine si un percussionniste n'a pas encore d'instrument attribué
  const isUnassignedForMestre = (m) => {
    const artistic = resolveMemberArtisticProfile(m, { hasDanceSection });
    if (artistic.isPureDancer || hasActiveDanseAssignment(m)) return false;
    if (!isPercussionistMember(m)) return false;
    return !artistic.hasValidatedPercussion;
  };

  // Tri des membres du tableau
  const sortedMembers = useMemo(() => {
    const list = [...activeMembers];

    const needsAttention = (m) => {
      return isUnassignedForMestre(m) || hasPendingWishForMestre(m);
    };

    return list.sort((a, b) => {
      const aPriority = needsAttention(a) ? 0 : 1;
      const bPriority = needsAttention(b) ? 0 : 1;

      if (aPriority !== bPriority) {
        return aPriority - bPriority;
      }

      const nameA = `${a.prenom || ''} ${a.nom || ''}`.toLowerCase();
      const nameB = `${b.prenom || ''} ${b.nom || ''}`.toLowerCase();
      return nameA.localeCompare(nameB);
    });
  }, [activeMembers]);

  // Membres filtrés selon la recherche, le pupitre cliqué et le filtre de vœux en attente
  const filteredMembers = useMemo(() => {
    let list = sortedMembers;

    // 1. Filtrage sur vœux en attente uniquement
    if (showPendingOnly) {
      list = list.filter(m => {
        return isUnassignedForMestre(m) || hasPendingWishForMestre(m);
      });
    }

    // 2. Filtrage par pupitre sélectionné (y compris Danse)
    if (selectedPupitreFilter) {
      if (selectedPupitreFilter === 'single-Danse' || selectedPupitreFilter.toLowerCase() === 'danse') {
        list = list.filter(isDanseMember);
      } else {
        const targetPupitre = displayPupitres.find(p => p.id === selectedPupitreFilter || p.name.toLowerCase() === selectedPupitreFilter.toLowerCase());
        if (targetPupitre) {
          list = list.filter(m => {
            const rawMain = m.instrument || m.instrumentPrincipal || '';
            const resolvedMain = resolvePupitreForInstrument(rawMain).toLowerCase().trim();
            const mainInst = rawMain.toLowerCase().trim();

            const rawSec = m.instrumentSecondaire || '';
            const resolvedSec = resolvePupitreForInstrument(rawSec).toLowerCase().trim();
            const secInst = rawSec.toLowerCase().trim();

            const allMemberInsts = [
              m.instrument,
              m.instrumentPrincipal,
              m.instrumentSecondaire,
              ...(Array.isArray(m.instrumentsJoues) ? m.instrumentsJoues : []),
              ...(Array.isArray(m.voeuxInstruments) ? m.voeuxInstruments : []),
              m.voeuPrincipal
            ].filter(Boolean).map(i => resolvePupitreForInstrument(i).toLowerCase().trim());

            const targetNameLower = targetPupitre.name.toLowerCase().trim();
            const matchMain = (targetNameLower === resolvedMain) || (targetNameLower === mainInst) || targetPupitre.instruments.some(i => {
              const clean = i.toLowerCase().trim();
              return clean === mainInst || clean === resolvedMain || (mainInst && (mainInst.includes(clean) || clean.includes(mainInst)));
            });
            const matchSec = (targetNameLower === resolvedSec) || (targetNameLower === secInst) || targetPupitre.instruments.some(i => {
              const clean = i.toLowerCase().trim();
              return clean === secInst || clean === resolvedSec || (secInst && (secInst.includes(clean) || clean.includes(secInst)));
            });
            const matchAggregated = allMemberInsts.some(inst => {
              return inst === targetNameLower || targetPupitre.instruments.some(i => {
                const clean = i.toLowerCase().trim();
                return clean === inst || (inst && (inst.includes(clean) || clean.includes(inst)));
              });
            });

            return matchMain || matchSec || matchAggregated;
          });
        }
      }
    }

    // 3. Recherche textuelle inclusive (reconnaît noms, instruments, danse et niveaux)
    if (!searchTerm.trim()) return list;
    const term = searchTerm.toLowerCase().trim();
    return list.filter(m => {
      const fullName = `${m.prenom || ''} ${m.nom || ''}`.toLowerCase();
      const surnom = (m.surnom || '').toLowerCase();
      const inst = (m.instrument || '').toLowerCase();
      const secInst = (m.instrumentSecondaire || '').toLowerCase();
      const v1 = (m.voeuPrincipal || '').toLowerCase();
      const v2 = (m.voeuSecondaire || '').toLowerCase();
      const v3 = (m.voeuTertiaire || '').toLowerCase();
      
      const isDanse = isDanseMember(m);
      const danseNiv = (m.niveauDanse || '').toLowerCase();
      const matchesDanse = isDanse && (term.includes('dans') || danseNiv.includes(term) || (term.includes('debut') && danseNiv.includes('debut')) || (term.includes('confirm') && danseNiv.includes('confirm')));

      return fullName.includes(term) || surnom.includes(term) || inst.includes(term) || secInst.includes(term) || v1.includes(term) || v2.includes(term) || v3.includes(term) || matchesDanse;
    });
  }, [sortedMembers, searchTerm, showPendingOnly, selectedPupitreFilter, displayPupitres, resolvePupitreForInstrument]);

  // Fonctions de sauvegarde inline (via callable manageMemberLifecycle)
  const handleUpdateMainInstrument = async (memberId, newInstrument) => {
    setSaving(true);
    try {
      const member = members.find((m) => m.id === memberId) || {};
      const updatePayload = {
        ...buildMemberInstrumentValidationPatch({ memberDoc: member, nextPrimary: newInstrument, specialtiesMap, clearWishes: false }),
        souhaiteChangerInstrument: false
      };
      await assignMemberCasting({ groupId, targetUserId: memberId, updates: updatePayload });
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, ...updatePayload } : m)));
    } catch (err) {
      console.error(err);
      showToast(t('mestre.casting.errSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateMainLevel = async (memberId, newLevel) => {
    setSaving(true);
    try {
      await assignMemberCasting({ groupId, targetUserId: memberId, updates: { niveauMusique: newLevel, niveau: newLevel } });
      setMembers(prev => prev.map(m => m.id === memberId ? { ...m, niveauMusique: newLevel, niveau: newLevel } : m));
    } catch (err) {
      console.error(err);
      showToast(t('mestre.casting.errSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSecondaryInstrument = async (memberId, newInstrument) => {
    setSaving(true);
    try {
      const member = members.find(m => m.id === memberId);
      const mainInst = member?.instrumentPrincipal || member?.instrument || '';
      const saisonInst = member?.instrumentSaison || '';
      const updatePayload = {
        instrumentSecondaire: newInstrument,
        instrumentsJoues: Array.from(new Set([mainInst, newInstrument, saisonInst].filter(Boolean)))
      };
      if (newInstrument) {
        const officialCats = sanitizeCastingCategories(customCategories);
        const confirmeCategory = officialCats.length > 1 ? officialCats[1] : (officialCats[0] || 'La référence');
        updatePayload[`niveauxParInstrument.${newInstrument}`] = confirmeCategory;
      }
      await assignMemberCasting({ groupId, targetUserId: memberId, updates: updatePayload });
      setMembers(prev => prev.map(m => m.id === memberId ? {
        ...m, ...updatePayload,
        niveauxParInstrument: { ...(m.niveauxParInstrument || {}), ...(newInstrument ? { [newInstrument]: updatePayload[`niveauxParInstrument.${newInstrument}`] } : {}) }
      } : m));
    } catch (err) {
      console.error(err);
      showToast(t('mestre.casting.errSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSecondaryLevel = async (memberId, instName, newLevel) => {
    if (!instName) return;
    setSaving(true);
    try {
      await assignMemberCasting({ groupId, targetUserId: memberId, updates: { [`niveauxParInstrument.${instName}`]: newLevel } });
      setMembers(prev => prev.map(m => m.id === memberId ? { ...m, niveauxParInstrument: { ...(m.niveauxParInstrument || {}), [instName]: newLevel } } : m));
    } catch (err) {
      console.error(err);
      showToast(t('mestre.casting.errSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSaisonInstrument = async (memberId, newInstrument) => {
    setSaving(true);
    try {
      const member = members.find(m => m.id === memberId);
      const mainInst = member?.instrumentPrincipal || member?.instrument || '';
      const secInst = member?.instrumentSecondaire || '';
      const updatePayload = {
        instrumentSaison: newInstrument,
        instrumentsJoues: Array.from(new Set([mainInst, secInst, newInstrument].filter(Boolean)))
      };
      await assignMemberCasting({ groupId, targetUserId: memberId, updates: updatePayload });
      setMembers(prev => prev.map(m => m.id === memberId ? { ...m, ...updatePayload } : m));
    } catch (err) {
      console.error(err);
      showToast(t('mestre.casting.errSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSaisonLevel = async (memberId, instName, newLevel) => {
    if (!instName) return;
    setSaving(true);
    try {
      await assignMemberCasting({ groupId, targetUserId: memberId, updates: { [`niveauxParInstrument.${instName}`]: newLevel } });
      setMembers(prev => prev.map(m => m.id === memberId ? { ...m, niveauxParInstrument: { ...(m.niveauxParInstrument || {}), [instName]: newLevel } } : m));
    } catch (err) {
      console.error(err);
      showToast(t('mestre.casting.errSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSecoursInstrument = async (member, instrumentName) => {
    if (!instrumentName) return;
    setSaving(true);
    try {
      const currentList = [...(member.dispoSecoursInstruments || [])];
      const mainInst = member.instrumentPrincipal || member.instrument;
      if (member.disponibleSecours && mainInst && !currentList.includes(mainInst)) {
        currentList.push(mainInst);
      }
      const newList = currentList.includes(instrumentName)
        ? currentList.filter(inst => inst !== instrumentName)
        : [...currentList, instrumentName];
      await assignMemberCasting({ groupId, targetUserId: member.id, updates: { dispoSecoursInstruments: newList, disponibleSecours: false } });
    } catch (err) {
      console.error(err);
      showToast(t('mestre.casting.errSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePupitreRoles = async (member, pupitreName, nextRoles) => {
    if (!member?.id || !pupitreName) return;
    setSaving(true);
    try {
      const payload = buildMemberPupitreRolesPatch(member, pupitreName, nextRoles, specialtiesMap);
      await assignMemberCasting({ groupId, targetUserId: member.id, updates: payload });
      setMembers((prev) => prev.map((m) => (m.id === member.id ? { ...m, ...payload } : m)));
    } catch (err) {
      console.error(err);
      showToast(t('mestre.casting.errSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApprovePendingMember = async (memberId, assignedPupitre) => {
    if (!memberId) return;
    setSaving(true);
    try {
      const res = await approvePendingMember({ groupId, targetUserId: memberId, assignedPupitre });
      if (res?.patch) {
        setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, ...res.patch } : m)));
      }
    } catch (err) {
      console.error("MestreOrientationCasting - Erreur validation 1 clic :", err);
      showToast(t('mestre.casting.errValidatingOrientation'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateDanseStatusAndLevel = async (memberId, value) => {
    setSaving(true);
    try {
      const payload = (value === 'aucun' || !value)
        ? { pratiqueDanse: false, niveauDanse: 'aucun' }
        : { pratiqueDanse: true, niveauDanse: value };
      await assignMemberCasting({ groupId, targetUserId: memberId, updates: payload });
      setMembers(prev => prev.map(m => m.id === memberId ? { ...m, ...payload } : m));
    } catch (err) {
      console.error(err);
      showToast(t('mestre.casting.errSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSendPM = async (member) => {
    const msg = await prompt({
      title: t('mestriaUi.pmTitle'),
      message: t('mestriaUi.pmMessage', { name: member.prenom }),
      placeholder: t('mestriaUi.pmPlaceholder', { name: member.prenom }),
      confirmLabel: t('common.send'),
      cancelLabel: t('common.cancel'),
      multiline: true,
      variant: 'vert',
      badge: t('mestriaUi.pmBadge', { name: member.prenom })
    });
    if (msg && msg.trim() && user?.uid) {
      try {
        await addDoc(collection(db, 'private_messages'), {
          senderId: user.uid,
          recipientId: member.id,
          content: msg.trim(),
          timestamp: new Date().toISOString(),
          read: false,
          groupId: groupId || member.groupId || ''
        });
        showToast(t('mestre.casting.msgSentSuccess'), 'success');
      } catch (err) {
        console.error(err);
        showToast(t('mestre.casting.errSendingMsg'), 'error');
      }
    }
  };

  // Validation directe à 1-clic d'un vœu d'instrument par le Mestre
  const handleQuickValidate = async (member, wishInstrument) => {
    if (!wishInstrument) return;
    setSaving(true);
    try {
      const targetPupitre = resolvePupitreForInstrument(wishInstrument) || wishInstrument;
      const updatePayload = {
        ...buildMemberInstrumentValidationPatch({ memberDoc: member, nextPrimary: targetPupitre, specialtiesMap, clearWishes: true }),
        instrumentDeclare: ''
      };
      await assignMemberCasting({ groupId, targetUserId: member.id, updates: updatePayload });
      setMembers((prev) => prev.map((m) => (m.id === member.id ? { ...m, ...updatePayload } : m)));
    } catch (err) {
      console.error("MestreOrientationCasting - Erreur de validation rapide du vœu :", err);
      showToast(t('mestre.casting.errValidatingOrientation'), 'error');
    } finally {
      setSaving(false);
    }
  };

  // Sauvegarde complète de l'affectation depuis CastingAssignmentModal
  const handleSaveModalAssignment = async (memberId, assignmentData) => {
    setSaving(true);
    try {
      const targetPupitre = resolvePupitreForInstrument(assignmentData.instrumentPrincipal) || assignmentData.instrumentPrincipal;
      const member = members.find((m) => m.id === memberId) || {};
      const updatePayload = {
        ...buildMemberInstrumentValidationPatch({
          memberDoc: member,
          nextPrimary: targetPupitre,
          nextSecondary: assignmentData.instrumentSecondaire,
          explicitPrimaryRoles: assignmentData.primaryRoles,
          explicitSecondaryRoles: assignmentData.secondaryRoles,
          specialtiesMap,
          clearWishes: true
        }),
        ...(targetPupitre ? { instrumentDeclare: '' } : {})
      };

      if (assignmentData.niveauMusique && assignmentData.niveauMusique !== 'aucun') {
        updatePayload.niveauMusique = assignmentData.niveauMusique;
        updatePayload.niveau = assignmentData.niveauMusique;
      }

      const effectiveSec = updatePayload.instrumentSecondaire || '';
      if (effectiveSec && assignmentData.niveauSecondaire && assignmentData.niveauSecondaire !== 'aucun') {
        updatePayload.niveauxParInstrument = {
          ...(member.niveauxParInstrument || {}),
          [effectiveSec]: assignmentData.niveauSecondaire
        };
      }

      // Disponibilité en secours
      const currentSecours = member?.dispoSecoursInstruments || [];
      let updatedSecours = [...currentSecours];
      if (targetPupitre) {
        if (assignmentData.dispoSecours) {
          if (!updatedSecours.includes(targetPupitre)) updatedSecours.push(targetPupitre);
        } else {
          updatedSecours = updatedSecours.filter((i) => i !== targetPupitre);
        }
      }
      if (effectiveSec) {
        if (assignmentData.dispoSecoursSec) {
          if (!updatedSecours.includes(effectiveSec)) updatedSecours.push(effectiveSec);
        } else {
          updatedSecours = updatedSecours.filter((i) => i !== effectiveSec);
        }
      }
      updatePayload.dispoSecoursInstruments = updatedSecours;
      updatePayload.disponibleSecours = false;

      await assignMemberCasting({ groupId, targetUserId: memberId, updates: updatePayload });
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, ...updatePayload } : m)));
      setSelectedMemberForAssignment(null);
    } catch (err) {
      console.error("MestreOrientationCasting - Erreur de sauvegarde affectation :", err);
      showToast(t('mestre.casting.errSave'), 'error');
    } finally {
      setSaving(false);
    }
  };

  // Exporter en CSV les affectations et vœux des membres
  const handleExportCSV = () => {
    const listToExport = filteredMembers.length > 0 ? filteredMembers : activeMembers;
    if (listToExport.length === 0) {
      showToast(t('mestre.casting.noMembersToExport'), 'info');
      return;
    }
    const csvContent = buildCastingExportCsv({
      members: listToExport,
      hasDanceSection,
      isPercussionistMember,
      isDanseMember,
      resolvePupitreForInstrument,
      t
    });
    triggerCastingCsvDownload(csvContent, universeId);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-8 gap-3">
        <div className="animate-spin text-2xl">⏳</div>
        <p className="text-xs font-bold text-cordel-wood uppercase tracking-wider">
          {t('mestre.casting.loadingCastingTable')}
        </p>
      </div>
    );
  }

  const unassignedCount = activeMembers.filter(m => isUnassignedForMestre(m)).length;
  const wishCount = activeMembers.filter(m => hasPendingWishForMestre(m)).length;
  const pendingMembersCount = activeMembers.filter(m => isUnassignedForMestre(m) || hasPendingWishForMestre(m)).length;

  return (
    <div className="flex flex-col gap-5 text-left select-none">
      {/* En-tête Cordel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-dashed border-cordel-master-dark/30 pb-3">
        <div>
          <h2 className="panel-title text-xl font-black uppercase tracking-wider text-cordel-wood flex items-center gap-2">
            <span>🎭</span>
            <span>{t('mestre.casting.orientationCastingTitle')}</span>
          </h2>
          <p className="text-xs font-semibold text-cordel-master-dark/80 mt-0.5">
            {t('mestre.casting.orientationCastingSubtitle')}
          </p>
        </div>

        {/* Badges d'état rapide */}
        <div className="flex items-center gap-2 flex-wrap">
          {unassignedCount > 0 && (
            <span className="theme-stamp-badge theme-stamp-badge-wood text-[9px]">
              ⚠️ {unassignedCount} {t('mestre.casting.unassignedBadge')}{unassignedCount > 1 ? 's' : ''}
            </span>
          )}
          {wishCount > 0 && (
            <span className="theme-stamp-badge theme-stamp-badge-dark text-[9px]">
              ✨ {wishCount} {t('mestre.casting.wishesFormulatedBadge')}
            </span>
          )}
        </div>
      </div>

      {/* Sélecteur de sous-onglets : Pupitres & Quotas vs Synthèse Vocale */}
      <div className="flex items-center gap-2 border-b-2 border-cordel-master-dark/20 pb-2">
        <button
          type="button"
          onClick={() => setActiveSubTab('pupitres')}
          className={`px-3 py-1.5 rounded-sm font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
            activeSubTab === 'pupitres'
              ? 'bg-cordel-wood text-white shadow-xs'
              : 'bg-white/60 dark:bg-black/20 text-cordel-master-dark border border-cordel-master-dark/20 hover:bg-white/80'
          }`}
        >
          <span>🎭</span>
          <span>{t('mestre.casting.subTabPupitres')}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('vocal')}
          className={`px-3 py-1.5 rounded-sm font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
            activeSubTab === 'vocal'
              ? 'bg-cordel-wood text-white shadow-xs'
              : 'bg-white/60 dark:bg-black/20 text-cordel-master-dark border border-cordel-master-dark/20 hover:bg-white/80'
          }`}
        >
          <span>🎤</span>
          <span>{t('mestre.casting.subTabVocal')}</span>
          {vocalProfilesCount > 0 && (
            <span className="bg-amber-600 text-white text-[9px] px-1.5 py-0.2 rounded-full font-black">
              {vocalProfilesCount}
            </span>
          )}
        </button>
      </div>

      {activeSubTab === 'vocal' ? (
        <MestreVocalSynthesisPanel members={activeMembers} />
      ) : (
        <>
          {/* 1. Jauges des Quotas (Bandeau visuel interactif des pupitres) */}
          <CordelCard data-tour="mestre-orientation-gauges" variant="default" useExtremeBorder={false} className="flex flex-col gap-3">
        <h3 className="font-bold text-xs uppercase tracking-wider text-cordel-wood border-b border-dashed border-cordel-master-dark/15 pb-1 flex items-center justify-between">
          <span>{t('mestre.casting.quotasEffectifsHeading')}</span>
          <span className="text-[9px] text-cordel-master-dark/70 font-semibold normal-case">{selectedPupitreFilter ? t('mestriaUi.quotaFilterActiveHint') : t('mestriaUi.quotaRealtimeHint')}</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {displayPupitres.map(pupitre => {
            const quota = quotasByPupitre[pupitre.id] || { primary: 0, secondary: 0 };
            const isLow = quota.primary === 0;
            const iconInst = pupitre.name || pupitre.instruments[0];
            const isDanse = pupitre.name.toLowerCase() === 'danse';
            const isSelected = selectedPupitreFilter === pupitre.id;

            return (
              <div
                key={`quota-${pupitre.id}`}
                onClick={() => {
                  setSelectedPupitreFilter(prev => prev === pupitre.id ? null : pupitre.id);
                  setShowPendingOnly(false);
                }}
                className={`p-2.5 rounded border flex flex-col justify-between transition-all cursor-pointer select-none hover:scale-[1.02] active:scale-[0.98] ${
                  isSelected
                    ? 'ring-2 ring-cordel-wood bg-amber-100/90 dark:bg-amber-900/50 border-cordel-wood shadow-md'
                    : isLow
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-dashed border-amber-400/80 text-amber-950 dark:text-amber-200'
                      : 'bg-white/50 dark:bg-black/20 border-dashed border-cordel-master-dark/20 text-cordel-master-dark'
                }`}
                title={t('mestriaUi.clickToFilterPupitre', { name: pupitre.displayName || pupitre.name })}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <img
                        src={getInstrumentIconPath(iconInst)}
                        alt={pupitre.displayName || pupitre.name}
                        className="w-4 h-4 object-contain shrink-0 dark:invert"
                      />
                      <span className="text-[10px] font-extrabold truncate" title={pupitre.displayName || pupitre.name}>{pupitre.displayName || pupitre.name}</span>
                    </div>
                    {pupitre.isGroup && (
                      <span className="theme-stamp-badge theme-stamp-badge-wood text-[7.5px] px-1 py-0.2 shrink-0">
                        {t('mestre.casting.linkedBadge')}
                      </span>
                    )}
                    {isSelected && (
                      <span className="text-[7.5px] bg-cordel-wood text-white px-1 rounded font-black">
                        {t('mestre.casting.activeBadge')}
                      </span>
                    )}
                  </div>
                  {pupitre.subTitle && (
                    <span className="text-[8.5px] font-semibold text-cordel-wood block truncate mb-1" title={pupitre.subTitle}>
                      {pupitre.subTitle}
                    </span>
                  )}
                </div>

                <div className="flex items-baseline justify-between mt-1">
                  <div className="flex items-baseline gap-1">
                    <span className="font-black text-lg text-cordel-wood">{quota.primary}</span>
                    <span className="text-[8px] font-extrabold uppercase opacity-70">{isDanse ? t('mestriaUi.quotaDancersUnit') : t('mestriaUi.quotaPrimaryShort')}</span>
                  </div>
                  {quota.secondary > 0 && (
                    <span className="text-[9px] font-bold text-cordel-master-dark/80 bg-white/60 dark:bg-black/30 px-1 py-0.5 rounded border border-cordel-master-dark/15">+{quota.secondary} {isDanse ? t('mestriaUi.quotaVersatileShort') : t('mestriaUi.quotaSecondaryShort')}</span>
                  )}
                </div>

                {isLow && (
                  <span className="text-[7.5px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 mt-1 block">
                    {t('mestre.casting.emptyRosterBadge')}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </CordelCard>

      {/* 2. Tableau d'Affectation */}
      <CordelCard data-tour="mestre-orientation-table" variant="default" useExtremeBorder={false} className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-dashed border-cordel-master-dark/15 pb-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-xs uppercase tracking-wider text-cordel-wood">
              {t('mestre.casting.assignmentTableHeading')}
            </h3>
            {/* Filtre Tous / Vœux en attente / Section Danse */}
            <div className="flex items-center gap-1.5 text-xs flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setShowPendingOnly(false);
                  setSelectedPupitreFilter(null);
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${!showPendingOnly && !selectedPupitreFilter ? 'bg-cordel-wood text-white shadow-xs' : 'bg-white/60 dark:bg-black/20 text-cordel-master-dark border border-cordel-master-dark/20'}`}
              >
                {t('mestre.casting.filterAllCount')}{activeMembers.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPendingOnly(true);
                  setSelectedPupitreFilter(null);
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${showPendingOnly ? 'bg-amber-600 text-white shadow-xs' : 'bg-amber-100 text-amber-900 border border-amber-300'}`}
              >
                <span>{t('mestre.casting.filterPendingWishes')}</span>
                {pendingMembersCount > 0 && (
                  <span className="bg-red-500 text-white text-[8px] px-1.5 py-0.2 rounded-full font-black">
                    {pendingMembersCount}
                  </span>
                )}
              </button>
              {hasDanceSection && (
              <button
                type="button"
                onClick={() => {
                  setSelectedPupitreFilter(prev => prev === 'single-Danse' ? null : 'single-Danse');
                  setShowPendingOnly(false);
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${selectedPupitreFilter === 'single-Danse' ? 'bg-[var(--color-cordel-vert,#2d6a4f)] text-white shadow-xs' : 'bg-emerald-50 text-emerald-900 border border-emerald-300'}`}
              >
                <span>{t('mestre.casting.filterDanceSection')}</span>
                <span className="bg-emerald-700 text-white text-[8px] px-1.5 py-0.2 rounded-full font-black">
                  {dancersCount}
                </span>
              </button>
              )}
            </div>
          </div>

          {/* Search bar & Export CSV button */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="w-full sm:w-52">
              <input
                type="text"
                placeholder={t('mestre.casting.searchMemberPlaceholder')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="theme-input w-full text-xs py-1 px-2.5"
              />
            </div>

            <CordelButton
              type="button"
              variant="wood"
              onClick={handleExportCSV}
              className="text-[10px] py-1 px-2.5 shrink-0 flex items-center gap-1 font-bold shadow-xs cursor-pointer"
              title={t('mestre.casting.exportCsvTitle')}
            >
              <span>{t('mestre.casting.exportCsvBtn')}</span>
            </CordelButton>
          </div>
        </div>

        {/* Data Table */}
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[650px]">
            <thead>
              <tr className="border-b-2 border-dashed border-cordel-master-dark/20 text-[9.5px] uppercase tracking-wider font-extrabold text-cordel-wood">
                <th className="py-2 px-2">{t('mestre.casting.thMember')}</th>
                <th className="py-2 px-2">{t('mestre.casting.thMasteredInst')}</th>
                <th data-tour="mestre-orientation-assignment" className="py-2 px-2">{t('mestre.casting.thSeasonOrientation')}</th>
                {hasDanceSection && (
                  <th className="py-2 px-2 text-right">{t('mestre.casting.thDanceAndLevel')}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed divide-cordel-master-dark/15">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={hasDanceSection ? 4 : 3} className="py-6 text-center text-xs font-bold text-cordel-master-dark/60 italic">
                    {t('mestre.casting.noMembersFoundSearch')}
                  </td>
                </tr>
              ) : (
                filteredMembers.map((m) => {
                   const name = `${m.prenom || ''} ${m.nom || ''}`.trim() || 'Sans Nom';
                  const isPercussionist = isPercussionistMember(m);
                  const isUnassigned = isPercussionist && isUnassignedForMestre(m);
                  
                  const mainInst = m.instrumentPrincipal || m.instrument;
                  const isLegacySecours = m.disponibleSecours && !m.dispoSecoursInstruments;
                  const isDispoMain = (m.dispoSecoursInstruments || []).includes(mainInst) || isLegacySecours;
                  const _isAssigned = isPercussionist && !isUnassigned;
                  const rawWishes = (Array.isArray(m.voeuxInstruments) && m.voeuxInstruments.length > 0)
                    ? m.voeuxInstruments.map(w => typeof w === 'string' ? w : w?.instrument)
                    : [m.voeuPrincipal, m.voeuSecondaire, m.voeuTertiaire];
                  const wishesList = rawWishes.filter(w => w && typeof w === 'string' && !w.toLowerCase().includes('danse'));
                  const hasWishes = isPercussionist && wishesList.length > 0;

                  return (
                    <tr
                      key={`member-row-${m.id}`}
                      className={`hover:bg-cordel-bg-light/80 transition-colors border-b border-dashed border-cordel-master-dark/10 ${
                        isUnassigned
                          ? 'bg-amber-100/40 dark:bg-amber-950/20 border-l-4 border-l-amber-500'
                          : 'bg-white/40 dark:bg-black/10'
                      }`}
                    >
                      {/* 1. Nom / Avatar & MP */}
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-2.5">
                          <XiloAvatar src={m.photoURL} name={name} size={36} />
                          <div className="flex flex-col">
                            <span className="font-extrabold text-xs text-cordel-master-dark flex items-center gap-1 flex-wrap">
                              {name}
                              {m.isNew && (
                                <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded bg-amber-500 text-white border border-encre-noire animate-pulse shadow-xs" title={t('mestriaUi.postTrialPendingTitle')}>{t('mestriaUi.postTrialBadge')}</span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleSendPM(m)}
                                className="text-[10px] font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 px-1 py-0.5 rounded flex items-center gap-0.5 transition-colors cursor-pointer ml-1"
                                title={t('mestriaUi.sendPrivateMsgTo', { name: m.prenom })}
                              >
                                {t('mestre.casting.privateMsgBtn')}
                              </button>
                            </span>
                            {m.surnom && (
                              <span className="text-[10px] font-semibold text-cordel-wood italic">
                                "{m.surnom}"
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 2. Instrument Maîtrisé & Secours */}
                      <td className="py-2.5 px-2">
                        <div className="flex flex-col gap-1.5 text-left">
                          <div className="flex flex-col gap-1">
                            <span className="text-[9px] font-black uppercase text-cordel-master-dark opacity-60">{t('mestre.casting.primaryInstrumentLabel')}</span>
                            <div className="flex items-center gap-1">
                              {(() => {
                                const artistic = resolveMemberArtisticProfile(m, { hasDanceSection });
                                if (artistic.isPureDancer) {
                                  return (
                                    <span className="text-xs font-bold text-cordel-master-dark/50 px-2 py-1" title={t('mestre.casting.filterDanceSection')}>
                                      —
                                    </span>
                                  );
                                }
                                const resolvedMain = isValidPercussionInstrument(m.instrumentPrincipal || m.instrument)
                                  ? resolvePupitreForInstrument(m.instrumentPrincipal || m.instrument)
                                  : '';
                                return (
                                  <select
                                    value={resolvedMain}
                                    onChange={(e) => handleUpdateMainInstrument(m.id, e.target.value)}
                                    disabled={saving}
                                    className="theme-input text-[10px] py-1 bg-white min-w-[130px] font-bold"
                                  >
                                    <option value="">{t('mestre.casting.optionNone')}</option>
                                    {resolvedMain && !allAssociationPupitres.includes(resolvedMain) && (
                                      <option value={resolvedMain}>{resolvedMain}</option>
                                    )}
                                    {allAssociationPupitres.map(pup => (
                                      <option key={`main-${pup}`} value={pup}>{pup}</option>
                                    ))}
                                  </select>
                                );
                              })()}
                              
                              {(m.instrumentPrincipal || m.instrument) && (m.instrumentPrincipal || m.instrument) !== 'En attente' && (
                                <CastingInstrumentLevelSelect
                                  value={m.niveauMusique || m.niveau || 'aucun'}
                                  onChange={(val) => handleUpdateMainLevel(m.id, val)}
                                  disabled={saving}
                                  customCategories={customCategories}
                                  placeholderLabel={t('mestre.casting.optionLevelShort')}
                                />
                              )}
                            </div>
                            
                            {/* Secours Main Inst */}
                            {mainInst && mainInst !== 'En attente' && mainInst.toLowerCase() !== 'danse' && (
                              <label className="flex items-center gap-1.5 cursor-pointer opacity-80 hover:opacity-100 transition-opacity w-max">
                                <input
                                  type="checkbox"
                                  checked={isDispoMain}
                                  onChange={() => handleToggleSecoursInstrument(m, mainInst)}
                                  disabled={saving}
                                  className="w-2.5 h-2.5 accent-cordel-wood cursor-pointer"
                                />
                                <span className="text-[9px] font-semibold text-cordel-master-dark/70 uppercase">
                                  {t('mestre.casting.reliefAvailableBadge')}
                                </span>
                              </label>
                            )}

                            {/* Sous-rôles dynamiques pour le pupitre principal */}
                            <CastingPupitreRolesInline
                              member={m}
                              pupitreName={mainInst}
                              specialtiesMap={specialtiesMap}
                              onToggleRole={handleUpdatePupitreRoles}
                              disabled={saving}
                              contextKey="main"
                            />
                          </div>

                          <div className="flex flex-col gap-1 pt-1 border-t border-dashed border-cordel-master-dark/10">
                            <span className="text-[9px] font-black uppercase text-cordel-master-dark opacity-60">{t('mestre.casting.secondInstrumentHistoryLabel')}</span>
                            <div className="flex items-center gap-1">
                              {(() => {
                                const resolvedSec = resolvePupitreForInstrument(m.instrumentSecondaire);
                                return (
                                  <select
                                    value={resolvedSec}
                                    onChange={(e) => handleUpdateSecondaryInstrument(m.id, e.target.value)}
                                    disabled={saving}
                                    className="theme-input text-[10px] py-1 bg-white min-w-[130px]"
                                  >
                                    <option value="">{t('mestre.casting.optionNone')}</option>
                                    {resolvedSec && !pupitresList.includes(resolvedSec) && (
                                      <option value={resolvedSec}>{resolvedSec}</option>
                                    )}
                                    {pupitresList.map(pup => (
                                      <option key={`sec-hist-${pup}`} value={pup}>{pup}</option>
                                    ))}
                                  </select>
                                );
                              })()}
                              {m.instrumentSecondaire && m.instrumentSecondaire !== 'En attente' && (
                                <CastingInstrumentLevelSelect
                                  value={m.niveauxParInstrument?.[m.instrumentSecondaire] || 'aucun'}
                                  onChange={(val) => handleUpdateSecondaryLevel(m.id, m.instrumentSecondaire, val)}
                                  disabled={saving}
                                  customCategories={customCategories}
                                  placeholderLabel={t('mestre.casting.optionLevelShort')}
                                />
                              )}
                            </div>

                            {/* Secours 2nd Historic */}
                            {m.instrumentSecondaire && m.instrumentSecondaire !== 'En attente' && m.instrumentSecondaire.toLowerCase() !== 'danse' && (
                              <label className="flex items-center gap-1.5 cursor-pointer opacity-80 hover:opacity-100 transition-opacity w-max">
                                <input
                                  type="checkbox"
                                  checked={(m.dispoSecoursInstruments || []).includes(m.instrumentSecondaire)}
                                  onChange={() => handleToggleSecoursInstrument(m, m.instrumentSecondaire)}
                                  disabled={saving}
                                  className="w-2.5 h-2.5 accent-cordel-wood cursor-pointer"
                                />
                                <span className="text-[9px] font-semibold text-cordel-master-dark/70 uppercase">
                                  {t('mestre.casting.reliefAvailableBadge')}
                                </span>
                              </label>
                            )}

                            {/* Sous-rôles dynamiques pour le 2ème instrument historique */}
                            <CastingPupitreRolesInline
                              member={m}
                              pupitreName={m.instrumentSecondaire}
                              specialtiesMap={specialtiesMap}
                              onToggleRole={handleUpdatePupitreRoles}
                              disabled={saving}
                              contextKey="sec"
                            />
                          </div>
                        </div>
                      </td>

                      {/* 3. Vœux, Pupitre déclaré & Validation 1 clic */}
                      <td className="py-2.5 px-2">
                        <div className="flex flex-col gap-2 items-start">
                          {(m.isNew === true || m.status === 'pending' || m.statutActuel === 'pending') ? (
                            <PendingMemberOneClickApproval
                              member={m}
                              pupitresList={allAssociationPupitres}
                              associationSettings={associationSettings}
                              saving={saving}
                              onApprove={handleApprovePendingMember}
                              compact={true}
                            />
                          ) : Boolean(m.instrumentDeclare) ? (
                            <button
                              type="button"
                              onClick={() => handleQuickValidate(m, m.instrumentDeclare)}
                              disabled={saving}
                              className="text-[9.5px] font-black text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-400 px-2 py-0.5 rounded flex items-center gap-1 cursor-pointer"
                              title={t('mestriaUi.confirmDeclaredPupitreTitle', { pupitre: m.instrumentDeclare })}
                            >{t('mestriaUi.declaredPupitreChip', { pupitre: m.instrumentDeclare })}</button>
                          ) : null}
                          {/* Suggestions de Vœux ou Badge neutre "Sans vœux" & Bouton Reconduire */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {hasWishes ? (
                              <div className="flex items-center gap-1 flex-wrap">
                                <span className="text-[9px] font-black uppercase text-cordel-master-dark opacity-60">
                                  {t('mestre.casting.currentWishesColon')}
                                </span>
                                {wishesList.map((wish, idx) => (
                                  <button
                                    key={`${wish}-${idx}`}
                                    type="button"
                                    onClick={() => handleQuickValidate(m, wish)}
                                    disabled={saving}
                                    className="text-[10px] font-bold bg-white/80 dark:bg-black/20 border border-cordel-wood/40 hover:bg-cordel-wood hover:text-white transition-all px-2 py-0.5 rounded cursor-pointer flex items-center gap-1 shadow-xs"
                                    title={t('mestriaUi.validateAndAssignTo', { wish })}
                                  >
                                    <span className="text-[8.5px] font-black opacity-75">{idx + 1}.</span>
                                    <span>{wish}</span>
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-stone-200/80 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-300 dark:border-stone-700 select-none" title={t('mestriaUi.noWishesPendingTitle')}>{t('mestriaUi.noWishesBadge')}</span>
                            )}


                            {/* Raccourci 1-clic : Reconduire l'instrument de la saison précédente */}
                            {(() => {
                              const prevInst = resolvePreviousSeasonInstrument(m);
                              if (prevInst && (m.estAncienMembre || !m.isNew || m.souhaiteChangerInstrument || isUnassigned)) {
                                return (
                                  <button
                                    type="button"
                                    onClick={() => handleQuickValidate(m, prevInst)}
                                    disabled={saving}
                                    className="text-[9.5px] font-black text-emerald-800 dark:text-emerald-200 bg-emerald-100 dark:bg-emerald-950/50 hover:bg-emerald-200 border border-emerald-500/40 px-2 py-0.5 rounded flex items-center gap-1 shadow-2xs cursor-pointer transition-all"
                                    title={t('mestriaUi.renewPreviousSeasonTitle', { instrument: prevInst })}
                                  >
                                    <span>🔄</span>
                                    <span>{t('mestriaUi.renewShortBtn', { instrument: prevInst })}</span>
                                  </button>
                                );
                              }
                              return null;
                            })()}
                          </div>

                          {/* Sélecteur direct universel pour TOUS les membres + Bouton Gérer */}
                          <div data-tour="mestre-orientation-assignment" className="flex items-center gap-1.5 flex-wrap w-full max-w-[260px]">
                            <select
                              value=""
                              onChange={(e) => {
                                if (e.target.value) handleQuickValidate(m, e.target.value);
                              }}
                              disabled={saving}
                              className="theme-input text-[10px] py-1 px-1.5 bg-white dark:bg-black/30 font-bold border-cordel-master-dark/30 hover:border-encre-noire transition-all cursor-pointer flex-1 min-w-[130px]"
                              title={t('mestriaUi.directAssignPupitreTitle')}
                            >
                              <option value="">{t('mestriaUi.directAssignPupitreOption')}</option>
                              {allAssociationPupitres.map(pup => (
                                <option key={`quick-${m.id}-${pup}`} value={pup}>{pup}</option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() => setSelectedMemberForAssignment(m)}
                              disabled={saving}
                              className="text-[10px] font-black uppercase text-encre-noire dark:text-cordel-bg bg-cordel-bg-light hover:bg-amber-100 dark:hover:bg-neutral-800 border border-encre-noire/40 px-2 py-1 rounded shadow-2xs cursor-pointer flex items-center gap-1 transition-all shrink-0"
                              title={t('mestriaUi.openAssignmentModalTitle')}
                            >
                              <span>⚙️</span>
                              <span>{t('mestriaUi.manageBtn')}</span>
                            </button>
                          </div>

                          {!(m.poursuiteInstrumentPrincipal !== false && mainInst && mainInst !== 'En attente' && mainInst.toLowerCase() !== 'danse' && !hasWishes && !m.souhaiteChangerInstrument) && (
                            <div className="flex flex-col gap-1 pt-1 border-t border-dashed border-cordel-master-dark/20 w-full max-w-[180px]">
                              <span className="text-[9px] font-black uppercase text-cordel-master-dark opacity-60">
                                {t('mestre.casting.seasonLearningColon')}
                              </span>
                              {(() => {
                                const resolvedSaison = resolvePupitreForInstrument(m.instrumentSaison);
                                return (
                                  <select
                                    value={resolvedSaison}
                                    onChange={(e) => handleUpdateSaisonInstrument(m.id, e.target.value)}
                                    disabled={saving}
                                    className="theme-input text-[10px] py-1 bg-white w-full"
                                  >
                                    <option value="">{t('mestre.casting.optionNone')}</option>
                                    {resolvedSaison && !pupitresList.includes(resolvedSaison) && (
                                      <option value={resolvedSaison}>{resolvedSaison}</option>
                                    )}
                                    {pupitresList.map(pup => (
                                      <option key={`saison-${pup}`} value={pup}>{pup}</option>
                                    ))}
                                  </select>
                                );
                              })()}
                              
                              {m.instrumentSaison && (
                                <CastingInstrumentLevelSelect
                                  value={m.niveauxParInstrument?.[m.instrumentSaison] || 'aucun'}
                                  onChange={(val) => handleUpdateSaisonLevel(m.id, m.instrumentSaison, val)}
                                  disabled={saving}
                                  customCategories={customCategories}
                                  placeholderLabel={t('mestre.casting.optionLevelFull')}
                                  className="theme-input text-[10px] py-0.5 bg-white w-full text-cordel-master-dark/80"
                                />
                              )}

                              {/* Secours Apprentissage */}
                              {m.instrumentSaison && m.instrumentSaison.toLowerCase() !== 'danse' && (
                                <label className="flex items-center gap-1.5 cursor-pointer opacity-80 hover:opacity-100 transition-opacity w-max">
                                  <input
                                    type="checkbox"
                                    checked={(m.dispoSecoursInstruments || []).includes(m.instrumentSaison)}
                                    onChange={() => handleToggleSecoursInstrument(m, m.instrumentSaison)}
                                    disabled={saving}
                                    className="w-2.5 h-2.5 accent-cordel-wood cursor-pointer"
                                  />
                                  <span className="text-[9px] font-semibold text-cordel-master-dark/70 uppercase">
                                    {t('mestre.casting.reliefAvailableBadge')}
                                  </span>
                                </label>
                              )}

                              {/* Sous-rôles dynamiques pour l'apprentissage de la saison */}
                              <CastingPupitreRolesInline
                                member={m}
                                pupitreName={m.instrumentSaison}
                                specialtiesMap={specialtiesMap}
                                onToggleRole={handleUpdatePupitreRoles}
                                disabled={saving}
                                contextKey="saison"
                              />
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 4. Danse & Niveau */}
                      {hasDanceSection && (
                      <td className="py-2.5 px-2 text-right">
                        <CastingDanceLevelSelect
                          member={m}
                          onChange={(val) => handleUpdateDanseStatusAndLevel(m.id, val)}
                          disabled={saving}
                          customCategories={customCategories}
                          notEnrolledLabel={t('mestre.casting.danceNotEnrolled')}
                        />
                      </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </CordelCard>
        </>
      )}

      {/* Modale d'affectation universelle du Mestre */}
      <CastingAssignmentModal
        isOpen={Boolean(selectedMemberForAssignment)}
        onClose={() => setSelectedMemberForAssignment(null)}
        member={selectedMemberForAssignment}
        pupitresList={allAssociationPupitres}
        customCategories={customCategories}
        onSave={handleSaveModalAssignment}
        saving={saving}
        resolvePupitreForInstrument={resolvePupitreForInstrument}
        specialtiesMap={specialtiesMap}
        associationSettings={associationSettings}
      />
      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}

