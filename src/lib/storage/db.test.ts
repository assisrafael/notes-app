import { afterEach, describe, expect, it } from 'vitest';
import {
  DB_NAME,
  DB_VERSION,
  FOLDERS_BY_PARENT,
  FOLDERS_STORE,
  NOTES_BY_FOLDER,
  NOTES_BY_FOLDER_UPDATED,
  NOTES_BY_UPDATED,
  NOTES_STORE,
  openDb,
  resetDb,
} from './db';
import type { Folder, Note } from './types';

afterEach(async () => {
  await resetDb();
});

const names = (list: DOMStringList) => [...list].sort();

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const note = (over: Partial<Note>): Note => ({
  id: 'n',
  title: 't',
  body: '',
  folderId: null,
  tags: [],
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

describe('openDb', () => {
  it('opens the versioned database and creates stores and indexes', async () => {
    const db = await openDb();
    expect(db.name).toBe(DB_NAME);
    expect(db.version).toBe(DB_VERSION);
    expect(names(db.objectStoreNames)).toEqual([FOLDERS_STORE, NOTES_STORE]);

    const tx = db.transaction([NOTES_STORE, FOLDERS_STORE]);
    const notes = tx.objectStore(NOTES_STORE);
    expect(notes.keyPath).toBe('id');
    expect(names(notes.indexNames)).toEqual(
      [NOTES_BY_FOLDER, NOTES_BY_FOLDER_UPDATED, NOTES_BY_UPDATED].sort(),
    );
    expect(notes.index(NOTES_BY_FOLDER_UPDATED).keyPath).toEqual(['folderId', 'updatedAt']);
    const folders = tx.objectStore(FOLDERS_STORE);
    expect(folders.keyPath).toBe('id');
    expect(names(folders.indexNames)).toEqual([FOLDERS_BY_PARENT]);
  });

  it('shares one connection until reset', async () => {
    const a = openDb();
    expect(openDb()).toBe(a);
    await a;
    await resetDb();
    expect(await openDb()).not.toBe(await a);
  });

  it('reopens an existing database and keeps its data', async () => {
    const db = await openDb();
    await request(
      db
        .transaction(NOTES_STORE, 'readwrite')
        .objectStore(NOTES_STORE)
        .put(note({ id: 'a' })),
    );
    await resetDb();

    const again = await openDb();
    expect(again.version).toBe(DB_VERSION);
    const got = await request(again.transaction(NOTES_STORE).objectStore(NOTES_STORE).get('a'));
    expect(got).toMatchObject({ id: 'a' });
  });

  it('lists notes by folder ordered by updatedAt', async () => {
    const db = await openDb();
    const store = db.transaction(NOTES_STORE, 'readwrite').objectStore(NOTES_STORE);
    store.put(note({ id: 'late', folderId: 'f', updatedAt: 20 }));
    store.put(note({ id: 'early', folderId: 'f', updatedAt: 10 }));
    store.put(note({ id: 'other', folderId: 'g', updatedAt: 15 }));

    const range = IDBKeyRange.bound(['f', 0], ['f', Infinity]);
    const found = await request(
      db
        .transaction(NOTES_STORE)
        .objectStore(NOTES_STORE)
        .index(NOTES_BY_FOLDER_UPDATED)
        .getAll(range),
    );
    expect(found.map((n: Note) => n.id)).toEqual(['early', 'late']);
  });

  it('stores folders and finds children by parent', async () => {
    const db = await openDb();
    const folder = (id: string, parentId: string | null): Folder => ({
      id,
      name: id,
      parentId,
      createdAt: 1,
    });
    const store = db.transaction(FOLDERS_STORE, 'readwrite').objectStore(FOLDERS_STORE);
    store.put(folder('root', null));
    store.put(folder('child', 'root'));
    const children = await request(
      db
        .transaction(FOLDERS_STORE)
        .objectStore(FOLDERS_STORE)
        .index(FOLDERS_BY_PARENT)
        .getAll('root'),
    );
    expect(children.map((f: Folder) => f.id)).toEqual(['child']);
  });
});
