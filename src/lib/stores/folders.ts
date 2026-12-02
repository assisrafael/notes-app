import { derived, writable, type Readable } from 'svelte/store';
import * as repo from '../storage/folders';
import type { FolderNode } from '../storage/folders';
import type { Folder } from '../storage/types';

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

/** Resets in-memory state (does not touch storage). Mainly for tests. */
export function resetFolders(): void {
  foldersWritable.set([]);
}
