import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { collection, query, where, onSnapshot, doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { isDemoMode } from '../demo/demoManager';
import CordelCard from './CordelCard';
import CordelButton from './CordelButton';
import { useTerminologie } from '../hooks/useTerminologie';
import { useTerminologyContext } from './TerminologyContext';
import { useTranslation } from './LanguageContext';
import { XiloPeople } from './XiloIcons';
import { useInstrumentColor } from '../hooks/useInstrumentColor';
import ImageLightboxModal from './ImageLightboxModal';
import { formatTagGender, getTagId } from '../utils/tagUtils';
import useHardwareBack from '../hooks/useHardwareBack';
import { useAvatarUpload } from '../hooks/useAvatarUpload';
import { useAgendaToast } from '../hooks/useAgendaToast';
import AgendaToastBanner from './agenda/AgendaToastBanner';
import TrombinoscopeSectionsGrid from './trombinoscope/TrombinoscopeSectionsGrid';
import TrombinoscopeFilterBar from './trombinoscope/TrombinoscopeFilterBar';
import MemberDetailModal from './trombinoscope/MemberDetailModal';
import {
  distributeTrombinoscopeMembers,
  isRenfortMember,
  isDefaultMemberBadge
} from '../utils/trombinoscopeUtils';
import { resolvePupitreDisplayName } from '../utils/trombinoscopeMultiUniverseHelper';
import { useTenantContext } from '../context/TenantContext';
import useGroupContext from '../hooks/useGroupContext';
import {
  resolveAssociationGroupId,
  getAssociationGroupVariants,
  matchesAssociationTenant
} from '../hooks/useAssociationMembers';
import { isActiveMember, isMemberCaOrBureau } from '../utils/memberUtils';

const CordelImageEditor = React.lazy(() => import('./CordelImageEditor'));

export default function Trombinoscope({ user, profileData, groupId: propGroupId, onBack, onContactUser }) {
  const { t, locale } = useTranslation();
  const { tRole, majoriteFeminine } = useTerminologie();
  const { toast, showToast, clearToast } = useAgendaToast();
  const tenantCtx = useTenantContext();
  const groupCtx = useGroupContext(profileData);

  const currentGroupId = useMemo(() => resolveAssociationGroupId({
    propGroupId,
    profileData,
    tenantGroupId: tenantCtx?.groupId,
    storedGroupId: groupCtx?.groupId
  }), [propGroupId, profileData, tenantCtx?.groupId, groupCtx?.groupId]);

  const { hasDanceSection, universeId } = useTerminologyContext();
  const { getColorForInstrument } = useInstrumentColor(currentGroupId);
  const [members, setMembers] = useState([]);
  const [tagsDisponibles, setTagsDisponibles] = useState([]);
  const [instrumentsDisponibles, setInstrumentsDisponibles] = useState([]);
  const [fieldsConfig, setFieldsConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [showEditor, setShowEditor] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [selectedMember, setSelectedMember] = useState(null);

  const fileInputRef = useRef(null);
  const { uploadAvatar, compressAndPrepareFile, isCompressing } = useAvatarUpload();

  useHardwareBack(showEditor, () => setShowEditor(false));
  useHardwareBack(!!lightboxPhoto, () => setLightboxPhoto(null));
  useHardwareBack(!!selectedMember, () => setSelectedMember(null));

  const [linkedInstruments, setLinkedInstruments] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterInstrument, setFilterInstrument] = useState('all');
  const [filterTag, setFilterTag] = useState('all');

  const isViewerAdmin = profileData?.role === 'mestre' || profileData?.role === 'super-admin' || profileData?.isSystemAdmin === true;
  const canSeePushStatus = isViewerAdmin || isMemberCaOrBureau(profileData);

  const getPupitreName = useCallback(
    (inst) => resolvePupitreDisplayName(inst, { linkedInstruments, universeId, instrumentsDisponibles }),
    [linkedInstruments, universeId, instrumentsDisponibles]
  );

  // Charger les étiquettes et instruments de l'association
  useEffect(() => {
    const hasAuthUid = Boolean(user?.uid || profileData?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!currentGroupId || !hasAuthUid) {
      setTagsDisponibles([]);
      setLinkedInstruments([]);
      setInstrumentsDisponibles([]);
      return;
    }
    const loadAssocData = async () => {
      try {
        const assocRef = doc(db, 'associations', currentGroupId);
        let docSnap = await getDoc(assocRef);
        if (!docSnap.exists() && currentGroupId.toLowerCase() !== currentGroupId) {
          docSnap = await getDoc(doc(db, 'associations', currentGroupId.toLowerCase()));
        }
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (Array.isArray(data.tagsDisponibles)) setTagsDisponibles(data.tagsDisponibles);
          const rawInsts = Array.isArray(data.instrumentsDisponibles) && data.instrumentsDisponibles.length > 0
            ? data.instrumentsDisponibles
            : (Array.isArray(data.instrumentsActifs) ? data.instrumentsActifs : []);
          setInstrumentsDisponibles(rawInsts);
          if (Array.isArray(data.linkedInstruments)) {
            const normalized = data.linkedInstruments.map((link) => {
              if (Array.isArray(link)) return { name: '', instruments: link };
              if (link && typeof link === 'object') {
                if (Array.isArray(link.instruments)) return { name: link.name || '', instruments: link.instruments };
                if (link.inst1 && link.inst2) return { name: link.name || '', instruments: [link.inst1, link.inst2] };
              }
              return null;
            }).filter(Boolean);
            setLinkedInstruments(normalized);
          } else {
            setLinkedInstruments([]);
          }
          if (data.fieldsConfig) setFieldsConfig(data.fieldsConfig);
        }
      } catch (err) {
        console.error('Trombinoscope - Erreur chargement config association :', err);
      }
    };
    loadAssocData();
  }, [currentGroupId, user?.uid, profileData?.uid]);

  // Écoute en temps réel des adhérents du groupe actif (Cloisonnement strict multi-tenant)
  useEffect(() => {
    const hasAuthUid = Boolean(user?.uid || profileData?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!currentGroupId || !hasAuthUid) {
      setMembers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const usersRef = collection(db, 'users');
    const groupVariants = getAssociationGroupVariants(currentGroupId);
    const q = query(usersRef, where('groupId', 'in', groupVariants));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const fetchedMembers = [];
      const currentUserId = user?.uid;
      const canonicalLower = currentGroupId.toLowerCase();

      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (!matchesAssociationTenant(data, currentGroupId, docSnap.id)) {
          return;
        }

        const cleanData = { ...data };
        if (!isViewerAdmin && docSnap.id !== currentUserId) {
          delete cleanData.adresse;
          delete cleanData.adresseRue;
          delete cleanData.adresseCP;
          delete cleanData.adressePhysique;
        }
        fetchedMembers.push({
          id: docSnap.id,
          ...cleanData,
          photoURL: (currentUserId && docSnap.id === currentUserId) ? (cleanData.photoURL || user?.photoURL) : cleanData.photoURL || null
        });
      });

      const userBelongsToGroup = String(profileData?.groupId || '').trim().toLowerCase() === canonicalLower;
      if (fetchedMembers.length === 0 && userBelongsToGroup && user) {
        fetchedMembers.push({
          id: user?.uid || 'temp',
          prenom: profileData?.prenom || t('trombiUi.youFallback'),
          nom: profileData?.nom || '',
          email: user?.email || '',
          photoURL: profileData?.photoURL || user?.photoURL || null,
          role: profileData?.role || 'membre',
          tags: profileData?.tags || [],
          statutActuel: profileData?.statutActuel || 'active',
          dateNaissance: profileData?.dateNaissance || '',
          afficherDateNaissance: profileData?.afficherDateNaissance,
          publierDateNaissance: profileData?.publierDateNaissance
        });
      }

      setMembers(fetchedMembers);
      setLoading(false);
    }, (err) => {
      console.error('Trombinoscope - Erreur Firestore :', err);
      setError(t('trombinoscope.error'));
      setMembers([]);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentGroupId, user, profileData, isViewerAdmin, t]);

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const base64 = await compressAndPrepareFile(file);
      if (base64) {
        setSelectedImage(base64);
        setShowEditor(true);
      }
    } catch (err) {
      console.error('Trombinoscope - Erreur sélection photo :', err);
      showToast(t('trombiUi.photoReadError'), 'error');
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const handleEditorComplete = async (processedBase64) => {
    setShowEditor(false);
    setSelectedImage(null);
    if (!user?.uid) return;

    try {
      const downloadURL = await uploadAvatar(user.uid, processedBase64);
      setMembers((prev) => prev.map((m) => (m.id === user.uid ? { ...m, photoURL: downloadURL } : m)));
      showToast(t('trombiUi.photoUpdatedSuccess'), 'success');
    } catch (err) {
      console.error("Trombinoscope - Erreur d'upload de photo :", err);
      showToast(t('common.saveError'), 'error');
    }
  };

  const availableFilterTags = useMemo(() => {
    const list = [];
    const seen = new Set();

    const addTag = (id, label) => {
      const key = String(id).toLowerCase().replace(/\./g, '').trim();
      if (!seen.has(key) && !isDefaultMemberBadge(id) && !isDefaultMemberBadge(label)) {
        seen.add(key);
        list.push({ id, label });
      }
    };

    addTag('Bureau', `🏛️ ${t('trombiUi.tagBureau')}`);
    addTag('C.A.', `📜 ${t('trombiUi.tagBoard')}`);

    (tagsDisponibles || []).forEach((tagItem) => {
      const id = getTagId(tagItem);
      const label = formatTagGender(tagItem, null, majoriteFeminine, tagsDisponibles);
      if (id) addTag(id, label);
    });

    return list;
  }, [tagsDisponibles, majoriteFeminine, t]);

  const { pupitreSections, regularByPupitre, renfortsList, totalFilteredCount } = useMemo(
    () => distributeTrombinoscopeMembers(members, {
      searchQuery,
      filterInstrument,
      filterTag,
      hasDanceSection,
      universeId,
      instrumentsDisponibles,
      linkedInstruments
    }),
    [members, searchQuery, filterInstrument, filterTag, hasDanceSection, universeId, instrumentsDisponibles, linkedInstruments]
  );

  const hasRenforts = useMemo(() => (members || []).some((m) => isActiveMember(m) && isRenfortMember(m)), [members]);
  const hasEnOrientation = useMemo(() => (regularByPupitre['en-orientation'] || []).length > 0, [regularByPupitre]);
  const hasActiveFilter = Boolean(searchQuery.trim() || filterInstrument !== 'all' || filterTag !== 'all');

  const handleContactUser = useCallback((memberId) => onContactUser?.(memberId), [onContactUser]);

  const handleEditPhoto = useCallback((photoURL) => {
    const currentPhoto = photoURL || profileData?.photoURL || user?.photoURL;
    if (!currentPhoto && fileInputRef.current) {
      fileInputRef.current.click();
      return;
    }
    setSelectedImage(currentPhoto || null);
    setShowEditor(true);
  }, [profileData?.photoURL, user?.photoURL]);

  return (
    <div className="flex flex-col gap-6">
      <AgendaToastBanner toast={toast} onClose={clearToast} floating={true} />

      {/* Header */}
      <div className={`text-center py-2 border-b-2 border-dashed border-cordel-master-dark/30 flex items-center ${onBack ? 'justify-between' : 'justify-center'}`}>
        {onBack && (
          <CordelButton variant="default" onClick={onBack} className="px-3 py-1 text-xs select-none">
            ← {t('common.back')}
          </CordelButton>
        )}
        <span className="panel-title text-xl font-extrabold tracking-wider text-cordel-wood flex items-center gap-1.5 select-none">
          <XiloPeople size={18} /> {t('trombinoscope.title')}
        </span>
        {onBack && <div className="w-16" />}
      </div>

      {/* Info / Group badge */}
      <div className="text-center -mt-2 select-none">
        <span className="text-[10px] uppercase font-bold tracking-widest text-cordel-master-dark opacity-65">
          {t('trombinoscope.group')}{currentGroupId || t('trombinoscope.noGroup')}
        </span>
      </div>

      {/* Bannière incitative si l'adhérent connecté n'a pas encore de photo */}
      {user?.uid && !profileData?.photoURL && !user?.photoURL && (
        <div className="bg-amber-100 dark:bg-amber-950/40 border-2 border-dashed border-amber-600 text-amber-900 dark:text-amber-200 p-3 rounded-[var(--theme-border-radius)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-left shadow-sm select-none">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl shrink-0">📸</span>
            <div>
              <span className="font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 text-[10px] block">
                {t('trombinoscope.bannerMissingTitle')}
              </span>
              <span className="font-bold text-[11px] leading-tight">
                {t('trombinoscope.bannerMissingDesc')}
              </span>
            </div>
          </div>
          <CordelButton
            type="button"
            variant="vert"
            useExtremeBorder={true}
            onClick={() => fileInputRef.current?.click()}
            className="text-[10px] py-1.5 px-3 uppercase font-black shrink-0 flex items-center justify-center gap-1"
          >
            📸 {isCompressing ? t('common.loading') : t('trombinoscope.addMyPhoto')}
          </CordelButton>
        </div>
      )}

      {!loading && !error && (
        <TrombinoscopeFilterBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          filterInstrument={filterInstrument}
          setFilterInstrument={setFilterInstrument}
          filterTag={filterTag}
          setFilterTag={setFilterTag}
          fivePupitres={pupitreSections}
          hasEnOrientation={hasEnOrientation}
          hasRenforts={hasRenforts}
          availableFilterTags={availableFilterTags}
          hasActiveFilter={hasActiveFilter}
          totalFilteredCount={totalFilteredCount}
          t={t}
        />
      )}

      {loading ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-8 gap-2 sm:gap-3 min-h-[300px] animate-pulse select-none">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((n) => (
            <div key={n} className="rounded-md border-2 border-dashed border-cordel-master-dark/20 bg-cordel-master-dark/5 overflow-hidden flex flex-col">
              <div className="aspect-square w-full bg-cordel-master-dark/15" />
              <div className="p-1.5 flex flex-col items-center gap-1">
                <div className="h-2.5 bg-cordel-master-dark/20 rounded w-3/4" />
                <div className="h-2 bg-cordel-master-dark/10 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <CordelCard variant="default" useExtremeBorder={true} className="text-center py-8">
          <p className="text-sm font-bold text-cordel-wood mb-4">{error}</p>
          <CordelButton variant="ocre" onClick={onBack}>{t('common.back')}</CordelButton>
        </CordelCard>
      ) : (
        <div className="flex flex-col gap-4">
          {!currentGroupId && (
            <CordelCard variant="ocre" useExtremeBorder={false} className="p-3 text-left">
              <p className="text-xs leading-relaxed font-semibold">
                ⚠️ {t('trombinoscope.noGroupWarning')}
              </p>
            </CordelCard>
          )}

          {totalFilteredCount === 0 ? (
            <CordelCard variant="default" useExtremeBorder={false} className="p-8 text-center bg-cordel-bg">
              <p className="text-xs font-bold opacity-75">{t('trombinoscope.noMembers')}</p>
            </CordelCard>
          ) : (
            <TrombinoscopeSectionsGrid
              regularByPupitre={regularByPupitre}
              renfortsList={renfortsList}
              hasRenforts={hasRenforts}
              filterInstrument={filterInstrument}
              pupitreSections={pupitreSections}
              user={user}
              canSeePushStatus={canSeePushStatus}
              getColorForInstrument={getColorForInstrument}
              onSelectMember={(m) => setSelectedMember(m)}
              onEditPhoto={handleEditPhoto}
              t={t}
              locale={locale}
            />
          )}
        </div>
      )}

      {showEditor && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full max-h-[95vh] overflow-y-auto">
            <React.Suspense fallback={
              <CordelCard variant="default" useExtremeBorder={true} className="p-8 flex flex-col items-center justify-center bg-cordel-bg">
                <div className="animate-spin text-4xl mb-4 select-none">⏳</div>
                <span className="font-bold text-xs uppercase tracking-widest text-cordel-master-dark opacity-75">
                  {t('profileUi.loadingEditor')}
                </span>
              </CordelCard>
            }>
              <CordelImageEditor
                imageSrc={selectedImage}
                lang={locale || 'fr'}
                onComplete={handleEditorComplete}
                onCancel={() => {
                  setShowEditor(false);
                  setSelectedImage(null);
                }}
              />
            </React.Suspense>
          </div>
        </div>
      )}

      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        onChange={handleFileSelected}
        className="hidden"
      />

      <ImageLightboxModal
        isOpen={!!lightboxPhoto}
        photoURL={lightboxPhoto?.url}
        name={lightboxPhoto?.name}
        onClose={() => setLightboxPhoto(null)}
      />

      <MemberDetailModal
        member={selectedMember}
        isOpen={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        isOnline={selectedMember?.isOnline === true}
        isCurrentUser={Boolean(user?.uid && selectedMember?.id === user.uid)}
        fieldsConfig={fieldsConfig}
        tagsDisponibles={tagsDisponibles}
        majoriteFeminine={majoriteFeminine}
        getPupitreName={getPupitreName}
        onContactUser={handleContactUser}
        onEditPhoto={handleEditPhoto}
        t={t}
        tRole={tRole}
        locale={locale}
        getColorForInstrument={getColorForInstrument}
      />
    </div>
  );
}
