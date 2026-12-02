import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../App.svelte';
import { resetDb } from '../storage/db';
import { createFolder } from '../storage/folders';
import { createNote } from '../storage/notes';
import { clearError, guard, storageError } from '../stores/errors';
import { resetFolders } from '../stores/folders';
import { reset, searchQuery, selectFolder, selectTag } from '../stores/notes';
import { get } from 'svelte/store';
import NoteList from './NoteList.svelte';
import NoteEditor from './NoteEditor.svelte';

afterEach(async () => {
  vi.restoreAllMocks();
  clearError();
  reset();
  resetFolders();
  await resetDb();
});

describe('empty states', () => {
  it('says there are no notes yet', async () => {
    render(NoteList);
    expect(await screen.findByText(/No notes yet/)).toBeInTheDocument();
  });

  it('says a folder has no notes', async () => {
    await createNote({ title: 'root note' });
    const folder = await createFolder('Empty');
    render(NoteList);
    await screen.findByText('root note');
    selectFolder(folder.id);
    expect(await screen.findByText('No notes in this folder')).toBeInTheDocument();
    expect(screen.queryByText(/No notes yet/)).not.toBeInTheDocument();
  });

  it('says no notes carry the selected tag', async () => {
    await createNote({ title: 'a', tags: ['work'] });
    render(NoteList);
    await screen.findByText('a');
    selectTag('home');
    expect(await screen.findByText('No notes tagged "home"')).toBeInTheDocument();
  });

  it('says no notes match a search', async () => {
    await createNote({ title: 'a' });
    render(NoteList);
    await screen.findByText('a');
    searchQuery.set('zzz');
    expect(await screen.findByText('No notes match "zzz"')).toBeInTheDocument();
  });

  it('asks to select a note when nothing is selected', () => {
    render(NoteEditor);
    expect(screen.getByText('Select a note to edit it.')).toBeInTheDocument();
  });
});

describe('storage failures', () => {
  it('shows a message when IndexedDB is unavailable, and can dismiss it', async () => {
    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new Error('IndexedDB is unavailable');
    });
    render(App);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load notes: IndexedDB is unavailable');
    await fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a message when creating a note fails', async () => {
    render(App);
    await screen.findByText(/No notes yet/);
    await resetDb();
    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new Error('disk full');
    });
    await fireEvent.click(screen.getByRole('button', { name: 'New note' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Could not create note: disk full'),
    );
  });

  it('guard reports a rejection and resolves undefined', async () => {
    expect(await guard('Oops', Promise.reject(new Error('boom')))).toBeUndefined();
    expect(get(storageError)).toBe('Oops: boom');
    expect(await guard('Oops', Promise.resolve(3))).toBe(3);
  });
});
