import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDb } from '../storage/db';
import { createNote, listNotes } from '../storage/notes';
import { resetFolders } from '../stores/folders';
import { get } from 'svelte/store';
import { load, notes, reset } from '../stores/notes';
import { EXPORT_FORMAT, EXPORT_VERSION } from '../backup/export';
import BackupControls from './BackupControls.svelte';

let blobs: Blob[];
let downloads: string[];

beforeEach(() => {
  blobs = [];
  downloads = [];
  URL.createObjectURL = vi.fn((blob: Blob) => {
    blobs.push(blob);
    return 'blob:test';
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
});

afterEach(async () => {
  vi.restoreAllMocks();
  reset();
  resetFolders();
  await resetDb();
});

const backup = (notesList: unknown[]) =>
  JSON.stringify({
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: '2026-12-02T00:00:00.000Z',
    folders: [],
    notes: notesList,
  });

const chooseFile = (content: string) =>
  fireEvent.change(screen.getByLabelText('Import backup file'), {
    target: { files: [new File([content], 'backup.json', { type: 'application/json' })] },
  });

describe('BackupControls', () => {
  it('export downloads a JSON file with the notes', async () => {
    await createNote({ title: 'Exported note', body: 'hello' });
    render(BackupControls);
    await fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    await waitFor(() => expect(downloads).toHaveLength(1));
    expect(downloads[0]).toMatch(/^notes-backup-.*\.json$/);
    const data = JSON.parse(await blobs[0].text());
    expect(data.format).toBe(EXPORT_FORMAT);
    expect(data.notes.map((n: { title: string }) => n.title)).toEqual(['Exported note']);
  });

  it('import success refreshes the notes list', async () => {
    await load();
    render(BackupControls);
    expect(get(notes)).toHaveLength(0);
    const note = {
      id: 'n1',
      title: 'Imported',
      body: 'text',
      folderId: null,
      tags: [],
      createdAt: 1,
      updatedAt: 2,
    };
    await chooseFile(backup([note]));
    expect(await screen.findByRole('status')).toHaveTextContent('Imported 1 notes');
    expect(get(notes).map((n) => n.title)).toEqual(['Imported']);
    expect(await listNotes()).toHaveLength(1);
  });

  it('shows an error for an invalid file and changes nothing', async () => {
    await load();
    render(BackupControls);
    await chooseFile('this is not json');
    expect(await screen.findByRole('alert')).toHaveTextContent(/Import failed: Not valid JSON/);
    expect(get(notes)).toHaveLength(0);
    expect(await listNotes()).toHaveLength(0);
  });
});
