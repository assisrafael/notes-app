import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { afterEach, describe, expect, it } from 'vitest';
import { resetDb } from '../storage/db';
import { createFolder } from '../storage/folders';
import { createNote } from '../storage/notes';
import { resetFolders } from '../stores/folders';
import { create, load, reset, selectedFolderId, visibleNotes } from '../stores/notes';
import NoteList from './NoteList.svelte';
import FolderTree from './FolderTree.svelte';

afterEach(async () => {
  reset();
  resetFolders();
  await resetDb();
});

const addFolder = async (name: string) => {
  await fireEvent.input(screen.getByLabelText('Folder name'), { target: { value: name } });
  await fireEvent.click(screen.getByRole('button', { name: /^Add (folder|inside)/ }));
};

describe('FolderTree', () => {
  it('renders All notes and nested folders with expand/collapse', async () => {
    const work = await createFolder('Work');
    await createFolder('Projects', work.id);
    await createFolder('Home');
    render(FolderTree);

    expect(await screen.findByRole('button', { name: 'Work' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All notes' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(screen.queryByRole('button', { name: 'Projects' })).not.toBeInTheDocument();

    await fireEvent.click(screen.getByRole('button', { name: 'Expand Work' }));
    expect(screen.getByRole('button', { name: 'Projects' })).toBeInTheDocument();

    await fireEvent.click(screen.getByRole('button', { name: 'Collapse Work' }));
    expect(screen.queryByRole('button', { name: 'Projects' })).not.toBeInTheDocument();
  });

  it('creates root and nested folders', async () => {
    render(FolderTree);
    await addFolder('Work');
    const work = await screen.findByRole('button', { name: 'Work' });
    expect(get(selectedFolderId)).not.toBeNull();

    // Work is selected now, so the next folder is created inside it.
    await addFolder('Projects');
    expect(await screen.findByRole('button', { name: 'Projects' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Collapse Work' })).toBeInTheDocument();

    // Back to a root folder.
    await fireEvent.click(work);
    await fireEvent.input(screen.getByLabelText('Folder name'), { target: { value: 'Home' } });
    await fireEvent.click(screen.getByRole('button', { name: 'Add at root' }));
    expect(await screen.findByRole('button', { name: 'Home' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Collapse Home' })).not.toBeInTheDocument();
  });

  it('filters the note list by folder and creates notes in it', async () => {
    const work = await createFolder('Work');
    await createNote({ title: 'in work', folderId: work.id });
    await createNote({ title: 'at root' });
    await load();
    render(FolderTree);
    render(NoteList);

    await waitFor(() => expect(screen.getByText('in work')).toBeInTheDocument());
    expect(screen.getByText('at root')).toBeInTheDocument();

    await fireEvent.click(await screen.findByRole('button', { name: 'Work' }));
    expect(screen.getByText('in work')).toBeInTheDocument();
    expect(screen.queryByText('at root')).not.toBeInTheDocument();

    const made = await create({ title: 'new one' });
    expect(made.folderId).toBe(work.id);
    expect(get(visibleNotes).map((n) => n.title)).toContain('new one');

    await fireEvent.click(screen.getByRole('button', { name: 'All notes' }));
    expect(screen.getByText('at root')).toBeInTheDocument();
  });
});
