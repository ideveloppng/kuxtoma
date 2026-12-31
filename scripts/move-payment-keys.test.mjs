// Run: node --test scripts/move-payment-keys.test.mjs
// Uses made-up keys and an in-memory stand-in for the database. Never connects to anything.
import test from 'node:test';
import assert from 'node:assert/strict';
import { movePaymentKeys } from './move-payment-keys.mjs';

const DELETE = Symbol('delete');

function fakeDb(docs) {
  const data = new Map(Object.entries(structuredClone(docs)));
  const ref = (path) => ({
    path, id: path.split('/').pop(),
    collection: (c) => ({ doc: (d) => ref(`${path}/${c}/${d}`) }),
  });
  const snap = (path) => ({ ref: ref(path), id: ref(path).id, exists: data.has(path), data: () => data.get(path) });
  const write = (path, patch) => {
    const next = { ...data.get(path), ...patch };
    for (const k of Object.keys(next)) if (next[k] === DELETE) delete next[k];
    data.set(path, next);
  };
  return {
    data,
    collection: (c) => ({ select: () => ({ get: async () => ({
      docs: [...data.keys()].filter((p) => p.startsWith(`${c}/`) && p.split('/').length === 2).map(snap),
    }) }) }),
    runTransaction: async (fn) => {
      const writes = [];
      const out = await fn({
        get: async (r) => { assert.equal(writes.length, 0, 'reads must come before writes'); return snap(r.path); },
        set: (r, v, o) => { assert.deepEqual(o, { merge: true }); writes.push([r.path, v]); },
        update: (r, v) => writes.push([r.path, v]),
      });
      writes.forEach(([p, v]) => write(p, v));
      return out;
    },
  };
}

const run = (db, apply) => movePaymentKeys({ db, apply, deleteField: () => DELETE, now: () => 'now' });

const START = {
  'stores/a': { name: 'A', vendorEmail: 'a@example.com', bankName: 'Bank', paystackSecretKey: 'fake-a', stripeSecretKey: '' },
  'stores/b': { name: 'B', paystackSecretKey: '', stripeSecretKey: '' },
  'stores/c': { name: 'C', bankName: 'Bank' },
  'stores/d': { name: 'D', paystackSecretKey: 'fake-old', stripeSecretKey: 'fake-stripe' },
  'stores/d/private/payment': { paystackSecretKey: 'fake-new' },
};

test('looking only changes nothing', async () => {
  const db = fakeDb(START);
  const { affected } = await run(db, false);
  assert.deepEqual(Object.fromEntries(db.data), START);
  assert.deepEqual(affected.map((s) => s.id), ['a', 'b', 'd']);
});

test('applying moves keys, clears the public record and keeps newer private keys', async () => {
  const db = fakeDb(START);
  const { remaining } = await run(db, true);
  assert.deepEqual(remaining, []);
  assert.deepEqual(Object.fromEntries(db.data), {
    'stores/a': { name: 'A', vendorEmail: 'a@example.com', bankName: 'Bank' },
    'stores/b': { name: 'B' },
    'stores/c': { name: 'C', bankName: 'Bank' },
    'stores/d': { name: 'D' },
    'stores/d/private/payment': { paystackSecretKey: 'fake-new', stripeSecretKey: 'fake-stripe', updatedAt: 'now' },
    'stores/a/private/payment': { paystackSecretKey: 'fake-a', updatedAt: 'now' },
  });
});

test('running twice is harmless, and results never contain key values', async () => {
  const db = fakeDb(START);
  const first = await run(db, true);
  assert.ok(!JSON.stringify(first).includes('fake-'));
  const after = structuredClone(Object.fromEntries(db.data));
  assert.deepEqual((await run(db, true)).affected, []);
  assert.deepEqual(Object.fromEntries(db.data), after);
});
