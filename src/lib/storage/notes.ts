import { NOTES_BY_FOLDER, NOTES_BY_UPDATED, NOTES_STORE, openDb } from './db';
import type { Note } from './types';

/** Fields a caller may set when creating a note; all are optional. */
export type NewNote = Partial<Pick<Note, 'title' | 'body' | 'folderId' | 'tags'>>;

/** Fields a caller may change on an existing note. */
export type NotePatch = Partial<Pick<Note, 'title' | 'body' | 'folderId' | 'tags'>>;

function promisify<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
  });
}

const byUpdatedDesc = (a: Note, b: Note) => b.updatedAt - a.updatedAt;

/** Creates a note with a generated id and timestamps; missing fields get defaults. */
export async function createNote(input: NewNote = {}): Promise<Note> {
  const now = Date.now();
  const note: Note = {
    id: crypto.randomUUID(),
    title: input.title ?? '',
    body: input.body ?? '',
    folderId: input.folderId ?? null,
    tags: [...(input.tags ?? [])],
    createdAt: now,
    updatedAt: now,
  };
  const db = await openDb();
  const tx = db.transaction(NOTES_STORE, 'readwrite');
  tx.objectStore(NOTES_STORE).add(note);
  await done(tx);
  return note;
}

/** Returns the note, or `undefined` if the id does not exist. */
export async function getNote(id: string): Promise<Note | undefined> {
  const db = await openDb();
  const tx = db.transaction(NOTES_STORE, 'readonly');
  return (await promisify(tx.objectStore(NOTES_STORE).get(id))) as Note | undefined;
}

/**
 * Applies a partial patch and bumps `updatedAt`. Returns the updated note,
 * or `undefined` if the id does not exist (nothing is created).
 */
export async function updateNote(id: string, patch: NotePatch): Promise<Note | undefined> {
  const db = await openDb();
  const tx = db.transaction(NOTES_STORE, 'readwrite');
  const store = tx.objectStore(NOTES_STORE);
  const existing = (await promisify(store.get(id))) as Note | undefined;
  if (!existing) return undefined;

  const updated: Note = { ...existing, updatedAt: Date.now() };
  if (patch.title !== undefined) updated.title = patch.title;
  if (patch.body !== undefined) updated.body = patch.body;
  if (patch.folderId !== undefined) updated.folderId = patch.folderId;
  if (patch.tags !== undefined) updated.tags = [...patch.tags];
  // Keep the order strict even if two updates land in the same millisecond.
  if (updated.updatedAt <= existing.updatedAt) updated.updatedAt = existing.updatedAt + 1;

  store.put(updated);
  await done(tx);
  return updated;
}

/** Deletes the note. Returns `false` if the id does not exist. */
export async function deleteNote(id: string): Promise<boolean> {
  const db = await openDb();
  const tx = db.transaction(NOTES_STORE, 'readwrite');
  const store = tx.objectStore(NOTES_STORE);
  const exists = (await promisify(store.count(id))) > 0;
  if (exists) store.delete(id);
  await done(tx);
  return exists;
}

/** All notes, most recently updated first. */
export async function listNotes(): Promise<Note[]> {
  const db = await openDb();
  const tx = db.transaction(NOTES_STORE, 'readonly');
  const notes = (await promisify(
    tx.objectStore(NOTES_STORE).index(NOTES_BY_UPDATED).getAll(),
  )) as Note[];
  return notes.sort(byUpdatedDesc);
}

/** Notes in a folder (`null` = the root), most recently updated first. */
export async function listNotesByFolder(folderId: string | null): Promise<Note[]> {
  if (folderId === null) {
    // IndexedDB cannot index null, so root notes are filtered from the full list.
    return (await listNotes()).filter((n) => n.folderId === null);
  }
  const db = await openDb();
  const tx = db.transaction(NOTES_STORE, 'readonly');
  const notes = (await promisify(
    tx.objectStore(NOTES_STORE).index(NOTES_BY_FOLDER).getAll(folderId),
  )) as Note[];
  return notes.sort(byUpdatedDesc);
}
