export const DB_NAME = 'notes-app';
export const DB_VERSION = 1;

export const NOTES_STORE = 'notes';
export const FOLDERS_STORE = 'folders';

/**
 * Index names.
 *
 * IndexedDB cannot index `null`, so notes in the root (`folderId: null`)
 * are absent from `NOTES_BY_FOLDER` and `NOTES_BY_FOLDER_UPDATED`. Repositories
 * list root notes through `NOTES_BY_UPDATED` and filter on `folderId === null`.
 * The same applies to top-level folders and `FOLDERS_BY_PARENT`.
 */
export const NOTES_BY_FOLDER = 'by-folder';
export const NOTES_BY_UPDATED = 'by-updatedAt';
export const NOTES_BY_FOLDER_UPDATED = 'by-folder-updatedAt';
export const FOLDERS_BY_PARENT = 'by-parent';

let connection: Promise<IDBDatabase> | null = null;

/**
 * Applies schema migrations from `oldVersion` up to `DB_VERSION`.
 * Each step runs only for databases older than that version.
 */
function upgrade(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    const notes = db.createObjectStore(NOTES_STORE, { keyPath: 'id' });
    notes.createIndex(NOTES_BY_FOLDER, 'folderId');
    notes.createIndex(NOTES_BY_UPDATED, 'updatedAt');
    notes.createIndex(NOTES_BY_FOLDER_UPDATED, ['folderId', 'updatedAt']);

    const folders = db.createObjectStore(FOLDERS_STORE, { keyPath: 'id' });
    folders.createIndex(FOLDERS_BY_PARENT, 'parentId');
  }
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => upgrade(request.result, event.oldVersion);
    request.onsuccess = () => {
      const db = request.result;
      // Allow a newer tab to upgrade the schema, and drop the cached connection.
      db.onversionchange = () => {
        db.close();
        connection = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Opening the database is blocked by another tab'));
  });
}

/** Opens the database once and shares the connection. */
export function openDb(): Promise<IDBDatabase> {
  if (!connection) {
    connection = open().catch((error: unknown) => {
      connection = null;
      throw error;
    });
  }
  return connection;
}

/** Closes the cached connection so the next `openDb()` opens a new one. For tests. */
export async function resetDb(): Promise<void> {
  const pending = connection;
  connection = null;
  if (pending) {
    try {
      (await pending).close();
    } catch {
      // The open failed; nothing to close.
    }
  }
}
