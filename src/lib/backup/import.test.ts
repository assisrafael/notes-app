import { afterEach, describe, expect, it } from 'vitest';
import { resetDb } from '../storage/db';
import { createFolder, listFolders } from '../storage/folders';
import { createNote, getNote, listNotes } from '../storage/notes';
import { exportData } from './export';
import { ImportError, importData, parseBackup } from './import';

afterEach(async () => {
  await resetDb();
});

async function clearDb(): Promise<void> {
  await resetDb();
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase('notes-app');
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function backup(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    format: 'notes-app-backup',
    version: 1,
    exportedAt: '2026-12-02T00:00:00.000Z',
    folders: [],
    notes: [],
    ...overrides,
  });
}

const folder = (id: string, parentId: string | null = null) => ({
  id,
  name: id,
  parentId,
  createdAt: 1,
});
const note = (id: string, folderId: string | null = null) => ({
  id,
  title: id,
  body: 'b',
  folderId,
  tags: ['x'],
  createdAt: 1,
  updatedAt: 2,
});

describe('importData', () => {
  it('round-trips an export into an empty database', async () => {
    const work = await createFolder('Work');
    const sub = await createFolder('Sub', work.id);
    await createNote({ title: 'A', body: 'x', folderId: sub.id, tags: ['t'] });
    await createNote({ title: 'B' });
    const exported = await exportData();
    const json = JSON.stringify(exported);

    await clearDb();
    expect(await listNotes()).toEqual([]);

    expect(await importData(json)).toEqual({ folders: 2, notes: 2 });
    const again = await exportData(new Date(exported.exportedAt));
    expect(again).toEqual(exported);
  });

  it('merges into existing data by id without deleting anything', async () => {
    const keepFolder = await createFolder('Keep');
    const keepNote = await createNote({ title: 'Keep me' });
    const existing = await createNote({ title: 'Old title' });

    const result = await importData(
      backup({
        folders: [folder('f1')],
        notes: [{ ...note(existing.id), title: 'New title' }, note('n2', 'f1')],
      }),
    );
    expect(result).toEqual({ folders: 1, notes: 2 });

    expect((await getNote(existing.id))?.title).toBe('New title');
    expect((await getNote(keepNote.id))?.title).toBe('Keep me');
    expect(await getNote('n2')).toBeDefined();
    expect((await listFolders()).map((f) => f.id).sort()).toEqual([keepFolder.id, 'f1'].sort());
  });
});

describe('validation', () => {
  it('rejects invalid JSON', async () => {
    await expect(importData('{nope')).rejects.toThrow(/Not valid JSON/);
  });

  it('rejects the wrong format and version', async () => {
    expect(() => parseBackup(backup({ format: 'other' }))).toThrow(ImportError);
    expect(() => parseBackup(backup({ version: 2 }))).toThrow(/Unsupported backup version 2/);
    expect(() => parseBackup('[]')).toThrow(/JSON object/);
  });

  it('rejects wrong field types with the offending path', () => {
    expect(() => parseBackup(backup({ notes: [{ ...note('a'), tags: [1] }] }))).toThrow(
      /notes\[0\]\.tags/,
    );
    expect(() => parseBackup(backup({ folders: [{ ...folder('a'), name: 5 }] }))).toThrow(
      /folders\[0\]\.name/,
    );
    expect(() => parseBackup(backup({ notes: 'x' }))).toThrow(/"notes" must be an array/);
  });

  it('rejects duplicate ids', () => {
    expect(() => parseBackup(backup({ notes: [note('a'), note('a')] }))).toThrow(/Duplicate note/);
  });

  it('rejects bad references and leaves the database unchanged', async () => {
    const before = await createNote({ title: 'Before' });
    const bad = [
      backup({ folders: [folder('a', 'missing')] }),
      backup({ folders: [folder('a', 'b'), folder('b', 'a')] }),
      backup({ folders: [folder('a', 'a')] }),
      backup({ folders: [folder('ok')], notes: [note('n1', 'ok'), note('n2', 'missing')] }),
    ];
    for (const json of bad) {
      await expect(importData(json)).rejects.toBeInstanceOf(ImportError);
    }
    expect(await listNotes()).toEqual([before]);
    expect(await listFolders()).toEqual([]);
  });
});
