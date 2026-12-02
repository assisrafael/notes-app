import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDb } from './db';
import { createNote, getNote } from './notes';
import { addTag, listNotesByTag, listTags, normalizeTag, normalizeTags, removeTag } from './tags';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(1000);
});

afterEach(async () => {
  vi.useRealTimers();
  await resetDb();
});

describe('normalizeTag / normalizeTags', () => {
  it('trims and lowercases', () => {
    expect(normalizeTag('  Work ')).toBe('work');
  });

  it('returns null for empty or whitespace-only tags', () => {
    expect(normalizeTag('')).toBeNull();
    expect(normalizeTag('   ')).toBeNull();
  });

  it('drops empties and de-duplicates, keeping first-seen order', () => {
    expect(normalizeTags(['B', ' a', 'b', '', 'A ', ' '])).toEqual(['b', 'a']);
  });
});

describe('addTag', () => {
  it('adds a normalized tag and bumps updatedAt', async () => {
    const note = await createNote();
    vi.setSystemTime(2000);
    const updated = await addTag(note.id, '  Idea ');
    expect(updated?.tags).toEqual(['idea']);
    expect(updated?.updatedAt).toBe(2000);
    expect((await getNote(note.id))?.tags).toEqual(['idea']);
  });

  it('does not duplicate an existing tag, even in another case', async () => {
    const note = await createNote({ tags: ['idea'] });
    vi.setSystemTime(2000);
    const result = await addTag(note.id, 'IDEA');
    expect(result?.tags).toEqual(['idea']);
    expect(result?.updatedAt).toBe(1000);
  });

  it('ignores empty tags', async () => {
    const note = await createNote();
    expect((await addTag(note.id, '  '))?.tags).toEqual([]);
  });

  it('returns undefined for an unknown note', async () => {
    expect(await addTag('missing', 'x')).toBeUndefined();
  });
});

describe('removeTag', () => {
  it('removes a tag, matching after normalization', async () => {
    const note = await createNote({ tags: ['a', 'b'] });
    const updated = await removeTag(note.id, ' A ');
    expect(updated?.tags).toEqual(['b']);
    expect((await getNote(note.id))?.tags).toEqual(['b']);
  });

  it('is a no-op when the tag is absent', async () => {
    const note = await createNote({ tags: ['a'] });
    vi.setSystemTime(2000);
    const result = await removeTag(note.id, 'z');
    expect(result?.tags).toEqual(['a']);
    expect(result?.updatedAt).toBe(1000);
  });

  it('returns undefined for an unknown note', async () => {
    expect(await removeTag('missing', 'x')).toBeUndefined();
  });
});

describe('listTags', () => {
  it('counts notes per tag, most used first then alphabetical', async () => {
    await createNote({ tags: ['b', 'a'] });
    await createNote({ tags: ['B', 'c'] });
    await createNote({ tags: ['b', 'B'] }); // duplicates on one note count once
    await createNote();
    expect(await listTags()).toEqual([
      { tag: 'b', count: 3 },
      { tag: 'a', count: 1 },
      { tag: 'c', count: 1 },
    ]);
  });

  it('is empty when there are no tags', async () => {
    expect(await listTags()).toEqual([]);
  });

  it('is independent of folders', async () => {
    await createNote({ tags: ['x'], folderId: 'f1' });
    await createNote({ tags: ['x'], folderId: null });
    expect(await listTags()).toEqual([{ tag: 'x', count: 2 }]);
  });
});

describe('listNotesByTag', () => {
  it('returns matching notes newest first, across folders', async () => {
    const a = await createNote({ tags: ['x'], folderId: 'f1' });
    vi.setSystemTime(2000);
    const b = await createNote({ tags: ['X', 'y'] });
    await createNote({ tags: ['y'] });
    expect((await listNotesByTag(' x ')).map((n) => n.id)).toEqual([b.id, a.id]);
  });

  it('returns nothing for an unused or empty tag', async () => {
    await createNote({ tags: ['x'] });
    expect(await listNotesByTag('nope')).toEqual([]);
    expect(await listNotesByTag('')).toEqual([]);
  });
});
