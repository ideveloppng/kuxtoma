import { getAdminDb } from '../../config/firebase-admin';

/** The admin switch, read on the server. If it can't be read, plans keep working as normal. */
export async function subscriptionsOnServer(): Promise<boolean> {
  return getAdminDb().collection('platformConfig').doc('subscriptions').get()
    .then((d) => d.data()?.enabled !== false, () => true);
}
