import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db, auth } from '../../firebase';
import { isDemoMode } from '../../demo/demoManager';
import CordelButton from '../CordelButton';
import { XiloClose } from '../XiloIcons';
import { useTranslation } from '../LanguageContext';
import { buildDefaultAgendaTemplates } from '../../utils/agendaTemplatesHelper';

/**
 * Modale d'importation d'ordres du jour standards ou issus de réunions passées.
 */
export default function ImportAgendaModal({ isOpen, onClose, onSelectTemplate, groupId }) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('studio');
  const [customTemplates, setCustomTemplates] = useState([]);
  const [pastMeetings, setPastMeetings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);

  const defaultTemplates = useMemo(() => buildDefaultAgendaTemplates(t), [t]);

  useEffect(() => {
    if (!isOpen || !groupId || (!auth?.currentUser?.uid && !isDemoMode())) return undefined;
    let isMounted = true;
    const fetchData = async () => {
      setLoading(true);
      try {
        const tplSnap = await getDocs(query(collection(db, 'agendaTemplates'), where('groupId', '==', groupId)));
        const fetchedTemplates = tplSnap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));

        const eventsSnap = await getDocs(query(collection(db, 'events'), where('groupId', '==', groupId), where('type', '==', 'reunion')));
        const fetchedMeetings = [];
        eventsSnap.forEach((docSnap) => {
          const data = docSnap.data();
          if ((data.pointsOrdreDuJour && data.pointsOrdreDuJour.length > 0) || data.description) {
            fetchedMeetings.push({
              id: docSnap.id,
              titre: data.titre || t('lot2.importAgenda.untitledMeeting'),
              date: data.date,
              description: data.description || '',
              points: (data.pointsOrdreDuJour || []).map((p) => (typeof p === 'string' ? p : p.titre))
            });
          }
        });

        if (isMounted) {
          setCustomTemplates(fetchedTemplates);
          setPastMeetings(fetchedMeetings);
          setLoading(false);
        }
      } catch (err) {
        console.error('ImportAgendaModal - Erreur chargement modèles :', err);
        if (isMounted) setLoading(false);
      }
    };

    fetchData();
    return () => { isMounted = false; };
  }, [isOpen, groupId, t]);

  if (!isOpen) return null;

  const allStudioTemplates = [...defaultTemplates, ...customTemplates];
  const currentList = activeTab === 'studio' ? allStudioTemplates : pastMeetings;
  const activeTemplate = currentList.find((item) => item.id === selectedTemplateId) || currentList[0];

  const handleConfirmImport = () => {
    if (!activeTemplate) return;
    const pointsList = (activeTemplate.points || []).map((p) => (typeof p === 'string' ? p : (p.titre || String(p))));
    onSelectTemplate({
      titre: activeTemplate.titre,
      points: pointsList,
      description: activeTemplate.description || ''
    });
    onClose();
  };

  return (
    <div
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 select-none outline-none animate-fade-in"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-cordel-bg text-left rounded-lg overflow-hidden shadow-2xl border-2 border-cordel-master-dark/40">
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-4 border-b-2 border-dashed border-cordel-master-dark/20 bg-cordel-bg-light">
          <div className="flex items-center gap-2">
            <span className="text-xl">📥</span>
            <div>
              <h3 className="font-extrabold text-sm text-cordel-wood uppercase tracking-wider">
                {t('lot2.importAgenda.title')}
              </h3>
              <p className="text-[10px] text-encre-noire/70">
                {t('lot2.importAgenda.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-cordel-wood hover:text-cordel-rouge transition-colors p-1 rounded cursor-pointer"
            title={t('lot2.importAgenda.closeTitle')}
          >
            <XiloClose className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-shrink-0 flex border-b border-cordel-master-dark/15 bg-white/40 px-6 pt-3 gap-2">
          <button
            type="button"
            onClick={() => { setActiveTab('studio'); setSelectedTemplateId(null); }}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-t border-t border-x transition-colors cursor-pointer ${
              activeTab === 'studio'
                ? 'bg-cordel-bg text-cordel-wood border-cordel-wood shadow-sm'
                : 'bg-transparent text-cordel-master-dark/60 border-transparent hover:text-cordel-wood'
            }`}
          >
            🎯 {t('lot2.importAgenda.tabStudio', { count: allStudioTemplates.length })}
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('past'); setSelectedTemplateId(null); }}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-t border-t border-x transition-colors cursor-pointer ${
              activeTab === 'past'
                ? 'bg-cordel-bg text-cordel-wood border-cordel-wood shadow-sm'
                : 'bg-transparent text-cordel-master-dark/60 border-transparent hover:text-cordel-wood'
            }`}
          >
            📅 {t('lot2.importAgenda.tabPast', { count: pastMeetings.length })}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-2 overflow-y-auto max-h-[360px] pr-1">
            {loading ? (
              <div className="text-xs font-bold text-cordel-wood animate-pulse py-8 text-center">
                ⏳ {t('lot2.importAgenda.loading')}
              </div>
            ) : currentList.length === 0 ? (
              <p className="text-xs italic opacity-60 py-6 text-center">
                {activeTab === 'studio' ? t('lot2.importAgenda.emptyStudio') : t('lot2.importAgenda.emptyPast')}
              </p>
            ) : (
              currentList.map((item) => {
                const isSelected = activeTemplate?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedTemplateId(item.id)}
                    className={`p-3 rounded border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                      isSelected
                        ? 'bg-amber-100/90 border-cordel-wood text-cordel-wood font-bold shadow-[2px_2px_0px_0px_var(--color-cordel-rouge)]'
                        : 'bg-white/60 border-cordel-master-dark/20 text-encre-noire hover:bg-white'
                    }`}
                  >
                    <span className="text-xs font-extrabold flex items-center justify-between">
                      <span>{item.titre}</span>
                      {isSelected && <span className="text-[10px]">👉</span>}
                    </span>
                    {item.categorie && (
                      <span className="text-[9px] uppercase tracking-wider text-cordel-master-dark opacity-75">
                        {item.categorie}
                      </span>
                    )}
                    <span className="text-[10px] opacity-70 line-clamp-1">
                      {item.points ? t('lot2.importAgenda.pointsCount', { count: item.points.length }) : item.description}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="bg-white/80 p-4 rounded border border-cordel-master-dark/25 flex flex-col justify-between min-h-[280px]">
            {activeTemplate ? (
              <div className="flex flex-col gap-3">
                <div className="border-b border-dashed border-cordel-master-dark/20 pb-2">
                  <span className="text-[9px] uppercase font-bold tracking-widest text-cordel-wood">
                    {t('lot2.importAgenda.previewLabel')}
                  </span>
                  <h4 className="text-sm font-extrabold text-encre-noire mt-0.5">
                    {activeTemplate.titre}
                  </h4>
                  {activeTemplate.description && (
                    <p className="text-[10px] italic text-encre-noire/70 mt-1">
                      {activeTemplate.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 overflow-y-auto max-h-[220px]">
                  <span className="text-[9.5px] uppercase font-black tracking-wider text-cordel-master-dark">
                    📋 {t('lot2.importAgenda.pointsTitle')}
                  </span>
                  {activeTemplate.points && activeTemplate.points.length > 0 ? (
                    activeTemplate.points.map((pt, idx) => (
                      <div key={idx} className="text-xs pl-2.5 border-l-2 border-cordel-vert font-semibold text-encre-noire">
                        {idx + 1}. {typeof pt === 'string' ? pt : pt.titre}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs italic opacity-60">{t('lot2.importAgenda.noPoints')}</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-xs italic opacity-60">
                {t('lot2.importAgenda.selectPrompt')}
              </div>
            )}
          </div>
        </div>

        <div className="flex-shrink-0 p-4 border-t-2 border-dashed border-cordel-master-dark/20 flex justify-end gap-2 bg-cordel-bg">
          <CordelButton type="button" variant="rouge" onClick={onClose} className="px-3 py-1.5 text-xs font-bold">
            {t('lot2.importAgenda.cancel')}
          </CordelButton>
          <CordelButton
            type="button"
            variant="vert"
            useExtremeBorder={true}
            disabled={!activeTemplate}
            onClick={handleConfirmImport}
            className="px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider"
          >
            📥 {t('lot2.importAgenda.confirmImport')}
          </CordelButton>
        </div>
      </div>
    </div>
  );
}
