import { afterEach, describe, expect, it } from 'vitest';
import { resetDb } from '../storage/db';
import { createFolder } from '../storage/folders';
import { createNote } from '../storage/notes';
import {
  createExportFile,
  EXPORT_FORMAT,
  EXPORT_VERSION,
  exportData,
  exportFileName,
} from './export';

const NOW = new Date('2026-12-02T05:17:09.123Z');

afterEach(async () => {
  await resetDb();
});

describe('exportData', () => {
  it('exports an empty database', async () => {
    expect(await exportData(NOW)).toEqual({
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: '2026-12-02T05:17:09.123Z',
      folders: [],
      folderTree: [],
      notes: [],
    });
  });

  it('includes notes with tags and the folder tree', async () => {
    const work = await createFolder('Work');
    const sub = await createFolder('Projects', work.id);
    const a = await createNote({ title: 'A', body: 'x', folderId: sub.id, tags: ['t1', 't2'] });
    const b = await createNote({ title: 'B' });

    const data = await exportData(NOW);
    expect(data.notes.map((n) => n.id).sort()).toEqual([a.id, b.id].sort());
    expect(data.notes.find((n) => n.id === a.id)).toEqual(a);
    expect(data.notes.find((n) => n.id === a.id)?.tags).toEqual(['t1', 't2']);
    expect(data.folders).toEqual([sub, work].sort((x, y) => x.name.localeCompare(y.name)));
    expect(data.folderTree).toHaveLength(1);
    expect(data.folderTree[0]).toMatchObject({ id: work.id, name: 'Work' });
    expect(data.folderTree[0].children[0]).toMatchObject({ id: sub.id, parentId: work.id });
  });

  it('is JSON-serializable without loss', async () => {
    await createFolder('F');
    await createNote({ title: 'N', tags: ['a'] });
    const data = await exportData(NOW);
    expect(JSON.parse(JSON.stringify(data))).toEqual(data);
  });
});

describe('exportFileName', () => {
  it('builds a filesystem-safe name from the timestamp', () => {
    expect(exportFileName(NOW)).toBe('notes-backup-2026-12-02T05-17-09Z.json');
  });
});

describe('createExportFile', () => {
  it('returns the file name, JSON text and a matching Blob', async () => {
    await createNote({ title: 'N' });
    const file = await createExportFile(NOW);
    expect(file.fileName).toBe(exportFileName(NOW));
    expect(JSON.parse(file.json)).toEqual(await exportData(NOW));
    expect(file.blob.type).toBe('application/json');
    expect(file.blob.size).toBe(new Blob([file.json]).size);
  });
});
