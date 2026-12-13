import React, { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import CordelButton from '../CordelButton';
import DiffusionContactsTable from './DiffusionContactsTable';
import DiffusionContactFormModal from './DiffusionContactFormModal';
import GigRelanceEmailModal from './GigRelanceEmailModal';
import EmailStatusBanner from './EmailStatusBanner';
import useConfirm from '../../hooks/useConfirm';
import { useFeedbackBanner } from '../../hooks/useFeedbackBanner';
import { isToRelance } from '../../utils/diffusionUtils.js';
import { sortContactsByRelancePriority, buildRelanceGigFromContact } from '../../utils/diffusionContactUtils';
import { useTranslation } from '../LanguageContext';
import { DIFFUSION_INPUT_CLASS, DIFFUSION_CONTACT_TYPES } from './diffusionUiTokens';

export { isToRelance };

/**
 * Carnet de contacts CRM du Pôle Diffusion : recherche, tri par priorité de relance, relance e-mail,
 * création de prestation depuis une fiche et CRUD. En `readOnly`, toute écriture est neutralisée.
 */
export default function DiffusionContactsManager({
  groupId,
  associationSettings = {},
  readOnly = false,
  onCreateGigFromContact
}) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { feedback, showFeedback } = useFeedbackBanner(5000);
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [relanceContact, setRelanceContact] = useState(null);
  const [saving, setSaving] = useState(false);

  // Écoute temps réel de `contacts_diffusion` (tri côté client : aucune fiche ancienne sans `createdAt` n'est exclue)
  useEffect(() => {
    if (!groupId) return undefined;
    setLoading(true);
    const unsubscribe = onSnapshot(collection(db, 'associations', groupId, 'contacts_diffusion'), (snapshot) => {
      setContacts(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
      setLoading(false);
    }, (err) => {
      console.error('DiffusionContactsManager - Erreur écoute contacts :', err);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [groupId]);

  const filteredContacts = useMemo(() => {
    const needle = searchQuery.toLowerCase();
    return sortContactsByRelancePriority(contacts).filter((c) => {
      const matchesSearch = [c.nom_structure, c.nom_contact, c.email, c.ville].some((v) => (v || '').toLowerCase().includes(needle))
        || (c.telephone || '').includes(searchQuery);
      return matchesSearch && (filterType === 'all' || c.type === filterType);
    });
  }, [contacts, searchQuery, filterType]);

  const openForm = (contact = null) => {
    if (readOnly) return;
    setEditingContact(contact);
    setIsModalOpen(true);
  };

  const handleSubmit = async (form) => {
    if (readOnly) return;
    if (!form.nom_structure.trim() && !form.nom_contact.trim()) {
      showFeedback(t('diffusion.crm.errorNoName'), 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        nom_structure: form.nom_structure.trim(),
        nom_contact: form.nom_contact.trim(),
        email: form.email.trim(),
        telephone: form.telephone.trim(),
        ville: form.ville.trim(),
        type: form.type,
        notes: form.notes.trim(),
        date_dernier_contact: form.date_dernier_contact,
        date_prochaine_relance: form.date_prochaine_relance,
        updatedAt: serverTimestamp()
      };
      if (editingContact) {
        await updateDoc(doc(db, 'associations', groupId, 'contacts_diffusion', editingContact.id), payload);
      } else {
        await addDoc(collection(db, 'associations', groupId, 'contacts_diffusion'), { ...payload, createdAt: serverTimestamp() });
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('DiffusionContactsManager - Erreur de sauvegarde :', err);
      showFeedback(t('diffusion.crm.errorSave', { message: err.message || String(err) }), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (contactId) => {
    if (readOnly || !(await confirm(t('diffusion.crm.confirmDelete')))) return;
    try {
      await deleteDoc(doc(db, 'associations', groupId, 'contacts_diffusion', contactId));
    } catch (err) {
      console.error('DiffusionContactsManager - Erreur suppression contact :', err);
      showFeedback(t('diffusion.crm.errorDelete', { message: err.message || String(err) }), 'error');
    }
  };

  return (
    <div className="flex flex-col gap-4 text-left select-none">
      <div data-tour="contacts-filter-bar" className="flex flex-wrap items-center justify-between gap-3 bg-stone-50 p-3.5 rounded-lg border border-stone-200">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('diffusion.searchContactsPlaceholder')}
            className={`${DIFFUSION_INPUT_CLASS} !w-full sm:!w-64 font-bold`}
          />
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className={`${DIFFUSION_INPUT_CLASS} !w-auto font-bold`}>
            <option value="all">{t('diffusion.filterAllContactTypes')}</option>
            {DIFFUSION_CONTACT_TYPES.map((type) => <option key={type} value={type}>{t(`diffusion.crm.types.${type}`)}</option>)}
          </select>
        </div>
        {!readOnly && (
          <CordelButton type="button" variant="vert" data-tour="contacts-add-button" onClick={() => openForm()} className="text-xs font-extrabold flex items-center gap-1.5">
            <span>{t('diffusion.btnAddContact')}</span>
          </CordelButton>
        )}
      </div>

      <EmailStatusBanner feedback={feedback} />

      {loading ? (
        <div className="py-12 text-center text-xs uppercase font-bold tracking-widest text-stone-400 animate-pulse">
          ⏳ {t('diffusion.crm.loading')}
        </div>
      ) : filteredContacts.length > 0 ? (
        <div data-tour="contacts-table">
          <DiffusionContactsTable
            contacts={filteredContacts}
            readOnly={readOnly}
            onEdit={openForm}
            onDelete={handleDelete}
            onRelance={(contact) => !readOnly && setRelanceContact(contact)}
            onNewGig={(contact) => !readOnly && onCreateGigFromContact && onCreateGigFromContact(contact)}
          />
        </div>
      ) : (
        <div data-tour="contacts-table" className="py-12 px-6 rounded-lg border border-dashed border-stone-300 bg-cordel-card-bg text-center flex flex-col items-center gap-3">
          <span className="text-3xl">📇</span>
          <p className="text-xs font-bold text-stone-700">{t('diffusion.emptyContactsNotice')}</p>
          {!readOnly && (
            <CordelButton type="button" variant="vert" onClick={() => openForm()} className="text-xs">{t('diffusion.btnAddFirstContact')}</CordelButton>
          )}
        </div>
      )}

      {isModalOpen && !readOnly && (
        <DiffusionContactFormModal contact={editingContact} saving={saving} onClose={() => setIsModalOpen(false)} onSubmit={handleSubmit} />
      )}

      {!readOnly && (
        <GigRelanceEmailModal
          isOpen={Boolean(relanceContact)}
          onClose={() => setRelanceContact(null)}
          gig={relanceContact ? buildRelanceGigFromContact(relanceContact, groupId) : null}
          groupId={groupId}
          associationSettings={associationSettings}
          onSuccess={() => showFeedback(t('diffusion.crm.relanceSent'), 'success')}
        />
      )}
    </div>
  );
}
