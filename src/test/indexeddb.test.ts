import { describe, expect, it } from 'vitest';

function open(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('notes', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

describe('IndexedDB (fake-indexeddb)', () => {
  it('opens a database and stores a record', async () => {
    const db = await open('smoke');
    const tx = db.transaction('notes', 'readwrite');
    tx.objectStore('notes').put({ id: 1, title: 'hello' });
    const got = await new Promise<unknown>((resolve, reject) => {
      const r = tx.objectStore('notes').get(1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    expect(got).toEqual({ id: 1, title: 'hello' });
    db.close();
  });

  it('starts each test with a fresh database', async () => {
    expect((await indexedDB.databases()).length).toBe(0);
  });
});
