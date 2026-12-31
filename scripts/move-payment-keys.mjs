/**
 * Moves vendor secret keys off the public store records.
 *
 *   from  stores/{storeId}.stripeSecretKey / .paystackSecretKey   (anyone can read)
 *   to    stores/{storeId}/private/payment                        (server only)
 *
 * Deploy the code and firestore.rules first, or an old app could put a key back.
 *
 * Look only (changes nothing):
 *   node --env-file=.env.local scripts/move-payment-keys.mjs
 * Make the change:
 *   node --env-file=.env.local scripts/move-payment-keys.mjs --apply --project=<firebase project id>
 *
 * Key values are never printed. Safe to run more than once.
 */
import { pathToFileURL } from 'node:url';

export const SECRET_FIELDS = ['stripeSecretKey', 'paystackSecretKey'];

const isSet = (v) => v !== undefined && v !== null && (typeof v !== 'string' || v.trim() !== '');

/** Works out the change for one store. A key already in the private record is newer, so it wins. */
export function planStore(store, existingPrivate = {}) {
  const remove = SECRET_FIELDS.filter((f) => f in store);
  const exposed = remove.filter((f) => isSet(store[f]));
  const move = exposed.filter((f) => !isSet(existingPrivate[f]));
  return { remove, exposed, move };
}

export async function movePaymentKeys({ db, deleteField, now, apply = false }) {
  const read = () => db.collection('stores').select('name', 'vendorEmail', ...SECRET_FIELDS).get();
  const affected = [];

  for (const { ref } of (await read()).docs.filter((d) => planStore(d.data()).remove.length)) {
    const privateRef = ref.collection('private').doc('payment');

    // A transaction, so a key is never removed without being saved first,
    // and a vendor saving at the same moment is not overwritten.
    const result = await db.runTransaction(async (tx) => {
      const storeSnap = await tx.get(ref);
      const privateSnap = await tx.get(privateRef);
      if (!storeSnap.exists) return null;

      const store = storeSnap.data();
      const plan = planStore(store, privateSnap.data() ?? {});
      if (apply && plan.remove.length) {
        if (plan.move.length) {
          tx.set(
            privateRef,
            { ...Object.fromEntries(plan.move.map((f) => [f, store[f]])), updatedAt: now() },
            { merge: true },
          );
        }
        tx.update(ref, Object.fromEntries(plan.remove.map((f) => [f, deleteField()])));
      }
      return { id: ref.id, name: store.name ?? '', vendorEmail: store.vendorEmail ?? '', ...plan };
    });
    if (result?.remove.length) affected.push(result);
  }

  const remaining = apply
    ? (await read()).docs.filter((d) => planStore(d.data()).remove.length).map((d) => d.id)
    : null;
  return { affected, remaining };
}

async function main() {
  const args = process.argv.slice(2);
  const unknown = args.filter((a) => a !== '--apply' && !a.startsWith('--project='));
  if (unknown.length) throw new Error(`Unknown option: ${unknown.join(' ')}`);
  const apply = args.includes('--apply');
  const confirmed = args.find((a) => a.startsWith('--project='))?.slice('--project='.length);

  const { FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, FIREBASE_ADMIN_PRIVATE_KEY } = process.env;
  if (!FIREBASE_ADMIN_PROJECT_ID || !FIREBASE_ADMIN_CLIENT_EMAIL || !FIREBASE_ADMIN_PRIVATE_KEY) {
    throw new Error('The FIREBASE_ADMIN_* settings are missing. Run with --env-file=.env.local');
  }
  if (apply && confirmed !== FIREBASE_ADMIN_PROJECT_ID) {
    throw new Error(`To make changes, add --project=${FIREBASE_ADMIN_PROJECT_ID}`);
  }

  const { initializeApp, cert } = await import('firebase-admin/app');
  const { getFirestore, FieldValue } = await import('firebase-admin/firestore');
  const app = initializeApp({
    credential: cert({
      projectId: FIREBASE_ADMIN_PROJECT_ID,
      clientEmail: FIREBASE_ADMIN_CLIENT_EMAIL,
      privateKey: FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
  });

  console.log(`Project: ${FIREBASE_ADMIN_PROJECT_ID}`);
  console.log(apply ? 'Making changes.' : 'Looking only. Nothing will be changed.');

  const { affected, remaining } = await movePaymentKeys({
    db: getFirestore(app),
    deleteField: () => FieldValue.delete(),
    now: () => FieldValue.serverTimestamp(),
    apply,
  });

  const exposed = affected.filter((s) => s.exposed.length);
  console.log(`\nStores with a secret key on the public record: ${exposed.length}`);
  for (const s of exposed) console.log(`  ${s.id}  ${s.name}  ${s.vendorEmail}  (${s.exposed.join(', ')})`);
  console.log(`Stores with only an empty key field to clear: ${affected.length - exposed.length}`);
  if (exposed.length) console.log('\nKeep this list. These vendors need to replace their keys.');

  if (apply) {
    if (remaining.length) throw new Error(`Still on the public record: ${remaining.join(', ')}. Run this again.`);
    console.log('\nDone. Checked again: no secret keys are left on public store records.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => { console.error(err.message); process.exitCode = 1; });
}
