import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { afterEach, describe, expect, it } from 'vitest';
import { resetDb } from '../storage/db';
import { getNote } from '../storage/notes';
import { loadFolders, resetFolders, createFolder } from '../stores/folders';
import { create, reset, selectFolder, visibleNotes } from '../stores/notes';
import NoteEditor from './NoteEditor.svelte';
import NoteList from './NoteList.svelte';

afterEach(async () => {
  reset();
  resetFolders();
  await resetDb();
});

const choose = async (label: string) => {
  const select = await screen.findByLabelText('Folder');
  const option = screen.getByRole('option', { name: new RegExp(label) }) as HTMLOptionElement;
  await fireEvent.change(select, { target: { value: option.value } });
};

describe('FolderSelect', () => {
  it('shows the note current folder and lists folders nested', async () => {
    const work = await createFolder('Work');
    const sub = await createFolder('Projects', work.id);
    await loadFolders();
    await create({ title: 'n', folderId: sub.id });
    render(NoteEditor);
    expect(await screen.findByLabelText('Folder')).toHaveValue(sub.id);
    expect(screen.getAllByRole('option').map((o) => o.textContent?.trim())).toEqual([
      'No folder (root)',
      'Work',
      'Projects',
    ]);
  });

  it('moves the note and updates the filtered list', async () => {
    const a = await createFolder('A');
    const b = await createFolder('B');
    await loadFolders();
    const note = await create({ title: 'Movable', folderId: a.id });
    selectFolder(a.id);
    render(NoteEditor);
    render(NoteList);
    expect(await screen.findByRole('button', { name: /Movable/ })).toBeInTheDocument();

    await choose('B');
    await waitFor(async () => expect((await getNote(note.id))?.folderId).toBe(b.id));
    expect(screen.queryByRole('button', { name: /Movable/ })).not.toBeInTheDocument();
    expect(get(visibleNotes)).toHaveLength(0);

    selectFolder(b.id);
    expect(await screen.findByRole('button', { name: /Movable/ })).toBeInTheDocument();
  });

  it('moves a note back to the root', async () => {
    const a = await createFolder('A');
    await loadFolders();
    const note = await create({ title: 'n', folderId: a.id });
    render(NoteEditor);
    await choose('No folder');
    await waitFor(async () => expect((await getNote(note.id))?.folderId).toBeNull());
    selectFolder(a.id);
    expect(get(visibleNotes)).toHaveLength(0);
  });
});
