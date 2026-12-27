import type { Firestore } from 'firebase-admin/firestore';
import type { Store } from '../store';

export function firestoreStore(db: Firestore): Store {
  return {
    async get<T>(path: string) {
      const snap = await db.doc(path).get();
      return snap.exists ? (snap.data() as T) : undefined;
    },
    async set(path, value) {
      await db.doc(path).set(value as FirebaseFirestore.DocumentData);
    },
    async delete(path) {
      await db.doc(path).delete();
    },
    async list<T>(collection: string, limit: number) {
      const snap = await db.collection(collection).limit(limit).get();
      return snap.docs.map(d => d.data() as T);
    },
    async where<T>(collection: string, field: string, value: string, limit: number) {
      const snap = await db.collection(collection).where(field, '==', value).limit(limit).get();
      return snap.docs.map(d => d.data() as T);
    },
    update<T>(path: string, fn: (current: T | undefined) => T) {
      const ref = db.doc(path);
      return db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        const next = fn(snap.exists ? (snap.data() as T) : undefined);
        tx.set(ref, next as FirebaseFirestore.DocumentData);
        return next;
      });
    },
  };
}
