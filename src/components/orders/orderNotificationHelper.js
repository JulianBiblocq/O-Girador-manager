import { addDoc, collection } from 'firebase/firestore';
import { db } from '../../firebase';
import { createInAppNotification } from '../../utils/inAppNotificationService';

/**
 * Envoie conjointement la notification push FCM et la notification in-app
 * au membre concerné par un suivi de paiement de commande groupée.
 *
 * @param {Object} params Paramètres de notification
 */
export async function dispatchOrderMemberNotification({
  userId,
  groupId,
  title,
  body,
  type,
  createdAt
}) {
  if (!userId) return;
  try {
    await addDoc(collection(db, 'notifications_queue'), {
      groupId,
      recipientId: userId,
      userId,
      title,
      body,
      url: '/app/profil',
      type,
      createdAt
    });
  } catch (pushErr) {
    console.warn('OrderPaymentControls - Erreur push FCM :', pushErr);
  }
  try {
    await createInAppNotification({
      userId,
      groupId,
      type: 'expense_status',
      titre: title,
      message: body,
      targetUrl: '/app/profil'
    });
  } catch (notifErr) {
    console.warn('OrderPaymentControls - Erreur notification in-app :', notifErr);
  }
}
