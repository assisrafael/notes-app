import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import { resetDb } from '../storage/db';
import { createNote, getNote } from '../storage/notes';
import {
  create,
  load,
  notes,
  remove,
  reset,
  select,
  selectedId,
  selectedNote,
  update,
} from './notes';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(1000);
});

afterEach(async () => {
  vi.useRealTimers();
  reset();
  await resetDb();
});

describe('load', () => {
  it('starts empty and loads stored notes newest first', async () => {
    expect(get(notes)).toEqual([]);
    const a = await createNote({ title: 'a' });
    vi.setSystemTime(2000);
    const b = await createNote({ title: 'b' });
    await load();
    expect(get(notes).map((n) => n.id)).toEqual([b.id, a.id]);
  });

  it('clears a selection that no longer exists', async () => {
    select('ghost');
    await load();
    expect(get(selectedId)).toBeNull();
  });
});

describe('create', () => {
  it('persists, lists and selects the new note', async () => {
    const note = await create({ title: 'Hi' });
    expect(await getNote(note.id)).toEqual(note);
    expect(get(notes)).toEqual([note]);
    expect(get(selectedId)).toBe(note.id);
    expect(get(selectedNote)).toEqual(note);
  });
});

describe('update', () => {
  it('persists and updates list and selected note, moving it to the top', async () => {
    const a = await create({ title: 'a' });
    vi.setSystemTime(2000);
    const b = await create({ title: 'b' });
    vi.setSystemTime(3000);
    select(a.id);
    const updated = await update(a.id, { title: 'A2' });
    expect(updated?.title).toBe('A2');
    expect((await getNote(a.id))?.title).toBe('A2');
    expect(get(notes).map((n) => n.id)).toEqual([a.id, b.id]);
    expect(get(selectedNote)?.title).toBe('A2');
  });

  it('returns undefined for a missing note and leaves state alone', async () => {
    const a = await create();
    expect(await update('missing', { title: 'x' })).toBeUndefined();
    expect(get(notes)).toEqual([a]);
  });
});

describe('select', () => {
  it('selects and clears', async () => {
    const a = await create({ title: 'a' });
    const b = await create({ title: 'b' });
    select(a.id);
    expect(get(selectedNote)).toEqual(a);
    select(b.id);
    expect(get(selectedNote)).toEqual(b);
    select(null);
    expect(get(selectedNote)).toBeNull();
  });

  it('yields no selected note for an unknown id', () => {
    select('ghost');
    expect(get(selectedNote)).toBeNull();
  });
});

describe('remove', () => {
  it('deletes from storage and list', async () => {
    const a = await create();
    expect(await remove(a.id)).toBe(true);
    expect(await getNote(a.id)).toBeUndefined();
    expect(get(notes)).toEqual([]);
  });

  it('clears the selected note when the selected one is deleted', async () => {
    const a = await create();
    await remove(a.id);
    expect(get(selectedId)).toBeNull();
    expect(get(selectedNote)).toBeNull();
  });

  it('keeps the selection when another note is deleted', async () => {
    const a = await create();
    const b = await create();
    select(a.id);
    await remove(b.id);
    expect(get(selectedNote)?.id).toBe(a.id);
  });

  it('returns false for a missing id', async () => {
    expect(await remove('missing')).toBe(false);
  });
});
