import { auth } from '../../config/firebase';

/** Headers for our own protected server tools: they only answer when the request carries the person's sign-in. */
export async function signedHeaders(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}
