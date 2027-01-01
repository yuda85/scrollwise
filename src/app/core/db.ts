import { IDBPDatabase, openDB } from 'idb';

let database: Promise<IDBPDatabase> | undefined;
const db = () =>
  (database ??= openDB('scrollwise', 1, {
    upgrade: (d) => void d.createObjectStore('state'),
  }));

export async function readAll(): Promise<Record<string, unknown>> {
  const d = await db();
  const tx = d.transaction('state');
  const [keys, values] = await Promise.all([tx.store.getAllKeys(), tx.store.getAll()]);
  return Object.fromEntries(keys.map((key, i) => [String(key), values[i]]));
}

/** Commits right away instead of waiting for a reply, so a tap survives closing the app in the same instant. */
export async function write(key: string, value: unknown): Promise<void> {
  const tx = (await db()).transaction('state', 'readwrite');
  void tx.store.put(value, key).catch(() => undefined);
  tx.commit();
  await tx.done;
}
