import { useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import useAssociationCloudConfig from './useAssociationCloudConfig';
import { useTranslation } from '../components/LanguageContext';
import { showCordelToast } from '../utils/cordelToastBus';

/**
 * Hook : provisionnement rapide du dossier Framaspace d'un événement depuis sa fiche.
 * Option bonus : `hasFramaspace` est faux pour les associations sur Google Drive,
 * Dropbox ou sans Cloud, et les boutons associés doivent alors rester masqués.
 *
 * @param {Object} params
 * @param {Object} params.event - Événement affiché
 * @param {Object} [params.activeEvent] - Version courante (en cours d'édition) de l'événement
 * @param {Function} [params.setToastMessage] - Affichage d'un message de succès
 * @param {Function} [params.onProvisioned] - Callback après création réussie
 * @returns {{ provisioningFramaspace: boolean, handleQuickProvisionFramaspace: Function, hasFramaspace: boolean }}
 */
export default function useQuickFramaspaceProvision({ event, activeEvent, setToastMessage, onProvisioned }) {
  const { t } = useTranslation();
  const [provisioningFramaspace, setProvisioningFramaspace] = useState(false);
  const { hasFramaspace } = useAssociationCloudConfig(event?.groupId);

  const handleQuickProvisionFramaspace = async () => {
    if (!event?.groupId || !event?.id) return;
    setProvisioningFramaspace(true);
    try {
      const provisionFn = httpsCallable(functions, 'provisionFramaspaceEventFolders');
      const res = await provisionFn({
        eventId: event.id,
        groupId: event.groupId,
        eventData: activeEvent || event
      });
      const data = res?.data;
      if (data?.success && (data.dropUrl || data.lienDepotMedias)) {
        if (setToastMessage) {
          setToastMessage(t('lot9Ui.framaspaceProvisionSuccess'));
          setTimeout(() => setToastMessage(null), 3500);
        } else {
          showCordelToast(t('lot9Ui.framaspaceProvisionSuccess'), 'success');
        }
        if (onProvisioned) onProvisioned();
      }
    } catch (err) {
      console.error("EventDetails - Erreur provisionnement Framaspace :", err);
      showCordelToast(t('lot9Ui.framaspaceProvisionError', { detail: err?.message || String(err) }), 'error');
    } finally {
      setProvisioningFramaspace(false);
    }
  };

  return { provisioningFramaspace, handleQuickProvisionFramaspace, hasFramaspace };
}
