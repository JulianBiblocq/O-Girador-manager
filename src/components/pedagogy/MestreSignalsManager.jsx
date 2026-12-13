import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import { saveMestreSignal, deleteMestreSignal } from '../../services/mestriaPedagogyService';
import MestreSignalFormCard from '../mestre/MestreSignalFormCard';
import useConfirm from '../../hooks/useConfirm';
import { useAgendaToast } from '../../hooks/useAgendaToast';
import AgendaToastBanner from '../agenda/AgendaToastBanner';
import { useTranslation } from '../LanguageContext';

/**
 * Catalogue des Signaux du Mestre (< 170 lignes utiles, étanche par `groupId` & callable Lot 7.2).
 */
export default function MestreSignalsManager({ profileData, groupId = null }) {
  const { t } = useTranslation();
  const { confirm } = useConfirm();
  const { toast, showToast, clearToast } = useAgendaToast();
  const effectiveGroupId = String(groupId || profileData?.groupId || '').trim();
  const [signals, setSignals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hideNames, setHideNames] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({ name: '', description: '', type: 'visuel', imageUrl: '' });

  useEffect(() => {
    const hasAuthUid = Boolean(profileData?.uid || auth?.currentUser?.uid) || isDemoMode();
    if (!effectiveGroupId || !hasAuthUid) {
      setSignals([]);
      setLoading(false);
      return;
    }
    const fetchSignals = async () => {
      setLoading(true);
      try {
        const q = query(collection(db, 'mestre_signals'), where('groupId', '==', effectiveGroupId));
        const querySnapshot = await getDocs(q);
        const data = querySnapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setSignals(data);
      } catch (err) {
        console.error('Erreur lors de la récupération des signaux :', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSignals();
  }, [effectiveGroupId, profileData?.uid]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({ name: '', description: '', type: 'visuel', imageUrl: '' });
  };

  const handleEdit = (signal) => {
    setEditingId(signal.id);
    setFormData({
      name: signal.name || '',
      description: signal.description || '',
      type: signal.type || 'visuel',
      imageUrl: signal.imageUrl || ''
    });
  };

  const handleDelete = async (id) => {
    if (!effectiveGroupId) return;
    const isOk = await confirm(t('pedagogy.cards.voulezVousVraimentSupprimerCe'));
    if (!isOk) return;
    try {
      await deleteMestreSignal({ groupId: effectiveGroupId, signalId: id });
      setSignals((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      console.error('Erreur lors de la suppression:', err);
      showToast(t('pedagogy.cards.erreurLorsDeLaSuppression'), 'error');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !effectiveGroupId) return;
    setSaving(true);
    try {
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        type: formData.type,
        imageUrl: formData.imageUrl.trim()
      };
      const res = await saveMestreSignal({
        groupId: effectiveGroupId,
        signalId: editingId || null,
        signalData: payload
      });
      const saved = res?.signal || { id: res?.id || editingId, ...payload, groupId: effectiveGroupId };
      if (editingId) {
        setSignals((prev) => prev.map((s) => (s.id === editingId ? { ...s, ...saved } : s)));
      } else {
        setSignals((prev) => [...prev, saved].sort((a, b) => (a.name || '').localeCompare(b.name || '')));
      }
      resetForm();
    } catch (err) {
      console.error("Erreur lors de l'enregistrement:", err);
      showToast(t('pedagogy.cards.erreurLorsDeLEnregistrement'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const getSignalTypeTitle = (type) => {
    if (type === 'visuel') return t('mestre.pedagogy.signalTypeVisual');
    if (type === 'sonore') return t('mestre.pedagogy.signalTypeAudio');
    return t('pedagogy.cards.autre');
  };

  if (loading) {
    return <div className="p-12 text-center opacity-50 animate-pulse font-black uppercase text-xs">{t('pedagogy.cards.chargementDesSignaux')}</div>;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b-2 border-dashed border-cordel-wood/30 pb-4">
        <div>
          <h3 className="font-black text-sm uppercase tracking-wider text-cordel-wood">{t('pedagogy.signalsConventionsTitle')}</h3>
          <p className="text-xs text-encre-noire/70 mt-1">{t('pedagogy.signalsConventionsSubtitle')}</p>
        </div>
        <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-bold text-encre-noire bg-white px-2.5 py-1.5 rounded border border-encre-noire/20 shadow-2xs">
          <input type="checkbox" checked={hideNames} onChange={(e) => setHideNames(e.target.checked)} className="w-3.5 h-3.5 rounded border-encre-noire text-cordel-wood focus:ring-cordel-wood cursor-pointer" />
          <span>{t('pedagogy.hideNamesToggle')}</span>
        </label>
      </div>

      <div className="flex flex-col xl:flex-row gap-6 items-start">
        <div className="w-full xl:w-1/3 sticky top-4">
          <MestreSignalFormCard
            editingId={editingId}
            formData={formData}
            saving={saving}
            onInputChange={handleInputChange}
            onReset={resetForm}
            onSubmit={handleSubmit}
          />
        </div>

        <div className="w-full xl:w-2/3 flex flex-col gap-3">
          {signals.length === 0 ? (
            <div className="text-center p-8 bg-[#fdfaf2] border-2 border-dashed border-encre-noire/20 rounded opacity-60">
              <p className="text-sm font-bold">{t('pedagogy.cards.aucunSignalNAEncore')}</p>
            </div>
          ) : (
            signals.map((signal) => (
              <div key={signal.id} className="flex justify-between items-start p-4 bg-white border-2 border-encre-noire/10 hover:border-cordel-wood/50 rounded shadow-sm transition-colors">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg" title={getSignalTypeTitle(signal.type)}>
                      {signal.type === 'visuel' ? '👁️' : (signal.type === 'sonore' ? '🔊' : '🧩')}
                    </span>
                    <h4 className="text-sm font-black text-encre-noire">
                      {hideNames ? '••••••••' : (signal.name || signal.nom || t('mestre.pedagogy.unnamedSignal'))}
                    </h4>
                  </div>
                  <p className="text-xs text-encre-noire/70 ml-7">{signal.description}</p>
                </div>
                {signal.imageUrl && (
                  <div className="mx-4 shrink-0">
                    <img src={signal.imageUrl} alt={signal.name} className="h-10 w-10 object-cover rounded shadow-sm border border-encre-noire/10" />
                  </div>
                )}
                <div className="flex items-center gap-2 ml-auto shrink-0">
                  <button type="button" onClick={() => handleEdit(signal)} className="p-2 text-encre-noire/40 hover:text-cordel-wood transition-colors cursor-pointer" title={t('pedagogy.cards.modifier')}>✏️</button>
                  <button type="button" onClick={() => handleDelete(signal.id)} className="p-2 text-encre-noire/40 hover:text-cordel-rouge transition-colors cursor-pointer" title={t('pedagogy.cards.supprimer')}>✕</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      <AgendaToastBanner toast={toast} onClose={clearToast} floating />
    </div>
  );
}
