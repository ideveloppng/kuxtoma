import { getAdminDb } from '../../config/firebase-admin';

/** Kept outside platformConfig, which anyone can read. Only the server can open this one. */
export const alertSettings = () => getAdminDb().collection('adminConfig').doc('alerts');

export const isEmail = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= 254 && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;".]+$/.test(v);

/** Where the platform owner's alerts go: the address saved in admin Settings, else the one set on the server. */
export async function getAlertEmail(): Promise<string> {
  const saved = await alertSettings().get().then((d) => d.data()?.email, (err) => {
    console.error('[alertEmail] Could not read the saved address', err);
    return undefined;
  });
  return isEmail(saved) ? saved : process.env.ADMIN_EMAIL || 'contact.codecraftdevelopers@gmail.com';
}
