import { derived, writable, type Readable } from 'svelte/store';
import * as repo from '../storage/folders';
import type { FolderNode } from '../storage/folders';
import type { Folder } from '../storage/types';
import { load as loadNotes, selectFolder, selectedFolderId } from './notes';
import { get } from 'svelte/store';

const foldersWritable = writable<Folder[]>([]);

/** All folders, flat. */
export const folders: Readable<Folder[]> = { subscribe: foldersWritable.subscribe };

/** The nested folder tree, siblings sorted by name. */
export const folderTree: Readable<FolderNode[]> = derived(foldersWritable, ($f) =>
  repo.buildFolderTree($f),
);

/** Loads all folders from storage, replacing the list. */
export async function loadFolders(): Promise<void> {
  foldersWritable.set(await repo.listFolders());
}

/** Creates and persists a folder (at the root when `parentId` is `null`). */
export async function createFolder(name: string, parentId: string | null = null): Promise<Folder> {
  const folder = await repo.createFolder(name, parentId);
  foldersWritable.update((list) => [...list, folder]);
  return folder;
}

const replace = (updated: Folder) =>
  foldersWritable.update((list) => list.map((f) => (f.id === updated.id ? updated : f)));

/** Renames a folder. Throws if it does not exist. */
export async function renameFolder(id: string, name: string): Promise<Folder> {
  const updated = await repo.renameFolder(id, name);
  if (!updated) throw new Error('Folder not found');
  replace(updated);
  return updated;
}

/** Moves a folder under `parentId` (`null` = root). Throws on a cycle or a missing folder. */
export async function moveFolder(id: string, parentId: string | null): Promise<Folder> {
  const updated = await repo.moveFolder(id, parentId);
  if (!updated) throw new Error('Folder not found');
  replace(updated);
  return updated;
}

/** All ids of `id` and the folders below it, from the in-memory list. */
export function subtreeIds(id: string): string[] {
  const list = get(foldersWritable);
  const ids = [id];
  for (let i = 0; i < ids.length; i++) {
    for (const f of list) if (f.parentId === ids[i] && !ids.includes(f.id)) ids.push(f.id);
  }
  return ids;
}

/**
 * Deletes a folder and its sub-folders; their notes move to the root. Reloads folders and
 * notes, and clears the folder filter if the selected folder was deleted.
 */
export async function deleteFolder(id: string): Promise<void> {
  const doomed = subtreeIds(id);
  await repo.deleteFolder(id);
  if (doomed.includes(get(selectedFolderId) ?? '')) selectFolder(null);
  await loadFolders();
  await loadNotes();
}

/** Resets in-memory state (does not touch storage). Mainly for tests. */
export function resetFolders(): void {
  foldersWritable.set([]);
}
