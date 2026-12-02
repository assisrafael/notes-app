import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDb } from './db';
import { createNote, deleteNote, getNote, listNotes, listNotesByFolder, updateNote } from './notes';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(1000);
});

afterEach(async () => {
  vi.useRealTimers();
  await resetDb();
});

describe('createNote', () => {
  it('generates id and timestamps and applies defaults', async () => {
    const note = await createNote();
    expect(note.id).toBeTruthy();
    expect(note).toMatchObject({
      title: '',
      body: '',
      folderId: null,
      tags: [],
      createdAt: 1000,
      updatedAt: 1000,
    });
  });

  it('uses provided fields and gives unique ids', async () => {
    const a = await createNote({ title: 'T', body: 'B', folderId: 'f', tags: ['x'] });
    const b = await createNote();
    expect(a).toMatchObject({ title: 'T', body: 'B', folderId: 'f', tags: ['x'] });
    expect(a.id).not.toBe(b.id);
  });
});

describe('getNote', () => {
  it('returns a stored note', async () => {
    const note = await createNote({ title: 'Hi' });
    expect(await getNote(note.id)).toEqual(note);
  });

  it('returns undefined for a missing id', async () => {
    expect(await getNote('missing')).toBeUndefined();
  });
});

describe('updateNote', () => {
  it('applies a partial patch and bumps updatedAt', async () => {
    const note = await createNote({ title: 'A', body: 'B', tags: ['t'] });
    vi.setSystemTime(2000);
    const updated = await updateNote(note.id, { title: 'New' });
    expect(updated).toEqual({ ...note, title: 'New', updatedAt: 2000 });
    expect(await getNote(note.id)).toEqual(updated);
  });

  it('can move a note back to the root', async () => {
    const note = await createNote({ folderId: 'f' });
    const updated = await updateNote(note.id, { folderId: null });
    expect(updated?.folderId).toBeNull();
  });

  it('returns undefined and creates nothing for a missing id', async () => {
    expect(await updateNote('missing', { title: 'x' })).toBeUndefined();
    expect(await listNotes()).toEqual([]);
  });
});

describe('deleteNote', () => {
  it('removes the note', async () => {
    const note = await createNote();
    expect(await deleteNote(note.id)).toBe(true);
    expect(await getNote(note.id)).toBeUndefined();
  });

  it('returns false for a missing id', async () => {
    expect(await deleteNote('missing')).toBe(false);
  });
});

describe('listNotes', () => {
  it('is empty with no notes', async () => {
    expect(await listNotes()).toEqual([]);
  });

  it('sorts by updatedAt descending, reflecting updates', async () => {
    const a = await createNote({ title: 'a' });
    vi.setSystemTime(2000);
    const b = await createNote({ title: 'b' });
    vi.setSystemTime(3000);
    const c = await createNote({ title: 'c' });
    expect((await listNotes()).map((n) => n.id)).toEqual([c.id, b.id, a.id]);

    vi.setSystemTime(4000);
    await updateNote(a.id, { body: 'edited' });
    expect((await listNotes()).map((n) => n.id)).toEqual([a.id, c.id, b.id]);
  });
});

describe('listNotesByFolder', () => {
  it('returns only that folder, newest first', async () => {
    const a = await createNote({ folderId: 'f1' });
    vi.setSystemTime(2000);
    const b = await createNote({ folderId: 'f1' });
    await createNote({ folderId: 'f2' });
    await createNote();
    expect((await listNotesByFolder('f1')).map((n) => n.id)).toEqual([b.id, a.id]);
  });

  it('lists root notes for null', async () => {
    await createNote({ folderId: 'f1' });
    vi.setSystemTime(2000);
    const root = await createNote();
    expect((await listNotesByFolder(null)).map((n) => n.id)).toEqual([root.id]);
  });

  it('is empty for an unknown folder', async () => {
    await createNote();
    expect(await listNotesByFolder('nope')).toEqual([]);
  });
});
