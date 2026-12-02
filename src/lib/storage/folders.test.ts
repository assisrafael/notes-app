import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDb } from './db';
import {
  buildFolderTree,
  createFolder,
  deleteFolder,
  getFolder,
  listFolders,
  moveFolder,
  renameFolder,
} from './folders';
import { createNote, getNote } from './notes';
import type { Folder } from './types';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(1000);
});

afterEach(async () => {
  vi.useRealTimers();
  await resetDb();
});

describe('createFolder', () => {
  it('creates top-level and nested folders', async () => {
    const a = await createFolder('A');
    const b = await createFolder('B', a.id);
    expect(a).toMatchObject({ name: 'A', parentId: null, createdAt: 1000 });
    expect(b.parentId).toBe(a.id);
    expect(await getFolder(b.id)).toEqual(b);
  });

  it('rejects a missing parent', async () => {
    await expect(createFolder('X', 'missing')).rejects.toThrow(/not found/);
    expect(await listFolders()).toEqual([]);
  });
});

describe('renameFolder', () => {
  it('renames and returns undefined for a missing id', async () => {
    const a = await createFolder('A');
    expect((await renameFolder(a.id, 'Z'))?.name).toBe('Z');
    expect((await getFolder(a.id))?.name).toBe('Z');
    expect(await renameFolder('missing', 'Z')).toBeUndefined();
  });
});

describe('moveFolder', () => {
  it('changes the parent, including back to the top level', async () => {
    const a = await createFolder('A');
    const b = await createFolder('B');
    expect((await moveFolder(b.id, a.id))?.parentId).toBe(a.id);
    expect((await moveFolder(b.id, null))?.parentId).toBeNull();
  });

  it('rejects moving a folder into itself', async () => {
    const a = await createFolder('A');
    await expect(moveFolder(a.id, a.id)).rejects.toThrow(/itself/);
    expect((await getFolder(a.id))?.parentId).toBeNull();
  });

  it('rejects moving a folder into its descendant', async () => {
    const a = await createFolder('A');
    const b = await createFolder('B', a.id);
    const c = await createFolder('C', b.id);
    await expect(moveFolder(a.id, c.id)).rejects.toThrow(/descendants/);
    expect((await getFolder(a.id))?.parentId).toBeNull();
  });

  it('rejects a missing parent and returns undefined for a missing folder', async () => {
    const a = await createFolder('A');
    await expect(moveFolder(a.id, 'missing')).rejects.toThrow(/not found/);
    expect(await moveFolder('missing', null)).toBeUndefined();
  });
});

describe('buildFolderTree', () => {
  const f = (id: string, name: string, parentId: string | null): Folder => ({
    id,
    name,
    parentId,
    createdAt: 0,
  });

  it('nests children and sorts siblings by name', () => {
    const tree = buildFolderTree([
      f('c', 'C', 'a'),
      f('b', 'B', null),
      f('a', 'A', null),
      f('d', 'D', 'c'),
      f('e', 'Aa', 'a'),
    ]);
    expect(tree.map((n) => n.id)).toEqual(['a', 'b']);
    expect(tree[0].children.map((n) => n.id)).toEqual(['e', 'c']);
    expect(tree[0].children[1].children.map((n) => n.id)).toEqual(['d']);
  });

  it('treats folders with an unknown parent as roots and handles empty input', () => {
    expect(buildFolderTree([])).toEqual([]);
    expect(buildFolderTree([f('x', 'X', 'gone')]).map((n) => n.id)).toEqual(['x']);
  });
});

describe('deleteFolder', () => {
  it('deletes sub-folders and moves their notes to the root without deleting them', async () => {
    const a = await createFolder('A');
    const b = await createFolder('B', a.id);
    const c = await createFolder('C', b.id);
    const other = await createFolder('Other');
    const inA = await createNote({ folderId: a.id });
    const inC = await createNote({ folderId: c.id });
    const inOther = await createNote({ folderId: other.id });
    vi.setSystemTime(2000);

    expect(await deleteFolder(a.id)).toBe(true);

    expect((await listFolders()).map((x) => x.id)).toEqual([other.id]);
    expect(await getNote(inA.id)).toMatchObject({ folderId: null, updatedAt: 2000 });
    expect(await getNote(inC.id)).toMatchObject({ folderId: null, title: inC.title });
    expect((await getNote(inOther.id))?.folderId).toBe(other.id);
  });

  it('returns false for a missing id', async () => {
    expect(await deleteFolder('missing')).toBe(false);
  });
});
