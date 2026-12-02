import { EXPORT_FORMAT, EXPORT_VERSION } from './export';
import { FOLDERS_STORE, NOTES_STORE, openDb } from '../storage/db';
import type { Folder, Note } from '../storage/types';

/** A backup that failed validation. Nothing was written to the database. */
export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

export interface ValidBackup {
  folders: Folder[];
  notes: Note[];
}

export interface ImportResult {
  folders: number;
  notes: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function fail(message: string): never {
  throw new ImportError(message);
}

function parseFolder(value: unknown, index: number): Folder {
  const where = `folders[${index}]`;
  if (!isRecord(value)) fail(`${where} must be an object`);
  const { id, name, parentId, createdAt } = value;
  if (typeof id !== 'string' || id === '') fail(`${where}.id must be a non-empty string`);
  if (typeof name !== 'string') fail(`${where}.name must be a string`);
  if (parentId !== null && typeof parentId !== 'string') {
    fail(`${where}.parentId must be a string or null`);
  }
  if (!isTimestamp(createdAt)) fail(`${where}.createdAt must be a number`);
  return { id, name, parentId, createdAt };
}

function parseNote(value: unknown, index: number): Note {
  const where = `notes[${index}]`;
  if (!isRecord(value)) fail(`${where} must be an object`);
  const { id, title, body, folderId, tags, createdAt, updatedAt } = value;
  if (typeof id !== 'string' || id === '') fail(`${where}.id must be a non-empty string`);
  if (typeof title !== 'string') fail(`${where}.title must be a string`);
  if (typeof body !== 'string') fail(`${where}.body must be a string`);
  if (folderId !== null && typeof folderId !== 'string') {
    fail(`${where}.folderId must be a string or null`);
  }
  if (!Array.isArray(tags) || !tags.every((t) => typeof t === 'string')) {
    fail(`${where}.tags must be an array of strings`);
  }
  if (!isTimestamp(createdAt)) fail(`${where}.createdAt must be a number`);
  if (!isTimestamp(updatedAt)) fail(`${where}.updatedAt must be a number`);
  return { id, title, body, folderId, tags: [...(tags as string[])], createdAt, updatedAt };
}

function checkUnique(items: { id: string }[], label: string): void {
  const seen = new Set<string>();
  for (const { id } of items) {
    if (seen.has(id)) fail(`Duplicate ${label} id "${id}"`);
    seen.add(id);
  }
}

function checkFolderTree(folders: Folder[]): void {
  const byId = new Map(folders.map((f) => [f.id, f]));
  for (const folder of folders) {
    if (folder.parentId !== null && !byId.has(folder.parentId)) {
      fail(`Folder "${folder.id}" references missing parent folder "${folder.parentId}"`);
    }
  }
  // Walk up from every folder; revisiting a folder within one walk means a cycle.
  const done = new Set<string>();
  for (const start of folders) {
    const path = new Set<string>();
    let current: Folder | undefined = start;
    while (current && !done.has(current.id)) {
      if (path.has(current.id)) fail(`Folder "${current.id}" is part of a parent cycle`);
      path.add(current.id);
      current = current.parentId === null ? undefined : byId.get(current.parentId);
    }
    for (const id of path) done.add(id);
  }
}

/**
 * Parses and validates backup JSON. Throws `ImportError` with a readable message
 * on any problem. The derived `folderTree` in the file is ignored; `folders` is the source.
 */
export function parseBackup(json: string): ValidBackup {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch (error) {
    return fail(`Not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isRecord(data)) fail('Backup must be a JSON object');
  if (data.format !== EXPORT_FORMAT) {
    fail(`Not a notes backup: expected format "${EXPORT_FORMAT}"`);
  }
  if (data.version !== EXPORT_VERSION) {
    fail(`Unsupported backup version ${JSON.stringify(data.version)}; expected ${EXPORT_VERSION}`);
  }
  if (!Array.isArray(data.folders)) fail('"folders" must be an array');
  if (!Array.isArray(data.notes)) fail('"notes" must be an array');

  const folders = data.folders.map(parseFolder);
  const notes = data.notes.map(parseNote);
  checkUnique(folders, 'folder');
  checkUnique(notes, 'note');
  checkFolderTree(folders);

  const folderIds = new Set(folders.map((f) => f.id));
  for (const note of notes) {
    if (note.folderId !== null && !folderIds.has(note.folderId)) {
      fail(`Note "${note.id}" references missing folder "${note.folderId}"`);
    }
  }
  return { folders, notes };
}

/**
 * Validates `json` and restores it into IndexedDB as a non-destructive merge by id:
 * records in the backup are inserted or overwrite the record with the same id, and
 * everything else already in the database is kept. All writes happen in one
 * transaction, so a failure leaves the database unchanged.
 *
 * Callers that hold in-memory state (the notes store, the search index) must reload it.
 */
export async function importData(json: string): Promise<ImportResult> {
  const { folders, notes } = parseBackup(json);
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([FOLDERS_STORE, NOTES_STORE], 'readwrite');
    const folderStore = tx.objectStore(FOLDERS_STORE);
    const noteStore = tx.objectStore(NOTES_STORE);
    for (const folder of folders) folderStore.put(folder);
    for (const note of notes) noteStore.put(note);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Import transaction aborted'));
  });
  return { folders: folders.length, notes: notes.length };
}
