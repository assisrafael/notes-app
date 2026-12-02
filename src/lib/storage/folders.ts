import { FOLDERS_STORE, NOTES_BY_FOLDER, NOTES_STORE, openDb } from './db';
import type { Folder, Note } from './types';

/** A folder together with its sub-folders, as built by `buildFolderTree`. */
export interface FolderNode extends Folder {
  children: FolderNode[];
}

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

const byName = (a: Folder, b: Folder) => a.name.localeCompare(b.name) || a.createdAt - b.createdAt;

/**
 * Builds a nested tree from the flat folder list. Siblings are sorted by name.
 * A folder whose parent is not in the list is treated as a root.
 */
export function buildFolderTree(folders: Folder[]): FolderNode[] {
  const nodes = new Map<string, FolderNode>();
  for (const f of folders) nodes.set(f.id, { ...f, children: [] });

  const roots: FolderNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId === null ? undefined : nodes.get(node.parentId);
    (parent ? parent.children : roots).push(node);
  }

  const sort = (list: FolderNode[]) => {
    list.sort(byName);
    for (const n of list) sort(n.children);
  };
  sort(roots);
  return roots;
}

/** Creates a folder. Throws if `parentId` is given but does not exist. */
export async function createFolder(name: string, parentId: string | null = null): Promise<Folder> {
  const folder: Folder = { id: crypto.randomUUID(), name, parentId, createdAt: Date.now() };
  const db = await openDb();
  const tx = db.transaction(FOLDERS_STORE, 'readwrite');
  const store = tx.objectStore(FOLDERS_STORE);
  if (parentId !== null && (await promisify(store.count(parentId))) === 0) {
    tx.abort();
    await done(tx).catch(() => undefined);
    throw new Error(`Parent folder not found: ${parentId}`);
  }
  store.add(folder);
  await done(tx);
  return folder;
}

/** Returns the folder, or `undefined` if the id does not exist. */
export async function getFolder(id: string): Promise<Folder | undefined> {
  const db = await openDb();
  const tx = db.transaction(FOLDERS_STORE, 'readonly');
  return (await promisify(tx.objectStore(FOLDERS_STORE).get(id))) as Folder | undefined;
}

/** Renames the folder. Returns the updated folder, or `undefined` if it does not exist. */
export async function renameFolder(id: string, name: string): Promise<Folder | undefined> {
  const db = await openDb();
  const tx = db.transaction(FOLDERS_STORE, 'readwrite');
  const store = tx.objectStore(FOLDERS_STORE);
  const existing = (await promisify(store.get(id))) as Folder | undefined;
  if (!existing) return undefined;
  const updated: Folder = { ...existing, name };
  store.put(updated);
  await done(tx);
  return updated;
}

/**
 * Moves the folder under `parentId` (`null` = top level). Returns the updated
 * folder, or `undefined` if it does not exist. Throws if the new parent does
 * not exist, or is the folder itself or one of its descendants.
 */
export async function moveFolder(id: string, parentId: string | null): Promise<Folder | undefined> {
  const db = await openDb();
  const tx = db.transaction(FOLDERS_STORE, 'readwrite');
  const store = tx.objectStore(FOLDERS_STORE);
  const existing = (await promisify(store.get(id))) as Folder | undefined;
  if (!existing) return undefined;

  let problem: string | null = null;
  // Walk up from the new parent; reaching `id` means it would become its own ancestor.
  const seen = new Set<string>();
  let cursor: string | null = parentId;
  while (cursor !== null && problem === null) {
    if (cursor === id) {
      problem = 'Cannot move a folder into itself or one of its descendants';
      break;
    }
    if (seen.has(cursor)) break; // pre-existing loop elsewhere; do not spin
    seen.add(cursor);
    const node = (await promisify(store.get(cursor))) as Folder | undefined;
    if (!node) {
      problem = `Parent folder not found: ${parentId}`;
      break;
    }
    cursor = node.parentId;
  }
  if (problem) {
    tx.abort();
    await done(tx).catch(() => undefined);
    throw new Error(problem);
  }

  const updated: Folder = { ...existing, parentId };
  store.put(updated);
  await done(tx);
  return updated;
}

/**
 * Deletes the folder and all its sub-folders. Notes inside any deleted folder
 * are moved to the root (`folderId: null`), not deleted. All of it happens in
 * one transaction. Returns `false` if the id does not exist.
 */
export async function deleteFolder(id: string): Promise<boolean> {
  const db = await openDb();
  const tx = db.transaction([FOLDERS_STORE, NOTES_STORE], 'readwrite');
  const folders = tx.objectStore(FOLDERS_STORE);
  const notes = tx.objectStore(NOTES_STORE);

  if ((await promisify(folders.count(id))) === 0) {
    await done(tx);
    return false;
  }

  const all = (await promisify(folders.getAll())) as Folder[];
  const children = new Map<string, string[]>();
  for (const f of all) {
    if (f.parentId === null) continue;
    children.set(f.parentId, [...(children.get(f.parentId) ?? []), f.id]);
  }
  const doomed: string[] = [];
  const queue = [id];
  while (queue.length > 0) {
    const next = queue.pop() as string;
    doomed.push(next);
    queue.push(...(children.get(next) ?? []));
  }

  const now = Date.now();
  for (const folderId of doomed) {
    const inside = (await promisify(notes.index(NOTES_BY_FOLDER).getAll(folderId))) as Note[];
    for (const note of inside) {
      const updatedAt = Math.max(now, note.updatedAt + 1);
      notes.put({ ...note, folderId: null, updatedAt });
    }
    folders.delete(folderId);
  }
  await done(tx);
  return true;
}

/** All folders, flat, sorted by name. */
export async function listFolders(): Promise<Folder[]> {
  const db = await openDb();
  const tx = db.transaction(FOLDERS_STORE, 'readonly');
  const all = (await promisify(tx.objectStore(FOLDERS_STORE).getAll())) as Folder[];
  return all.sort(byName);
}
