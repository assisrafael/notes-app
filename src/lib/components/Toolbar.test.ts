import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDb } from '../storage/db';
import { createNote, listNotes } from '../storage/notes';
import { load, notes, reset, select, selectedId } from '../stores/notes';
import NoteList from './NoteList.svelte';
import Toolbar from './Toolbar.svelte';

afterEach(async () => {
  vi.restoreAllMocks();
  reset();
  await resetDb();
});

const newBtn = () => screen.getByRole('button', { name: 'New note' });
const delBtn = () => screen.getByRole('button', { name: 'Delete' });

describe('Toolbar', () => {
  it('creates a note that appears in the list and is selected', async () => {
    render(Toolbar);
    render(NoteList);
    await fireEvent.click(newBtn());
    await waitFor(() => expect(get(notes)).toHaveLength(1));
    const [note] = get(notes);
    expect(get(selectedId)).toBe(note.id);
    expect(screen.getByRole('button', { name: /Untitled/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(await listNotes()).toHaveLength(1);
  });

  it('disables Delete without a selection', async () => {
    render(Toolbar);
    expect(delBtn()).toBeDisabled();
    await fireEvent.click(newBtn());
    await waitFor(() => expect(delBtn()).toBeEnabled());
    select(null);
    await waitFor(() => expect(delBtn()).toBeDisabled());
  });

  it('deletes the selected note after confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const note = await createNote({ title: 'Doomed' });
    await load();
    select(note.id);
    render(Toolbar);
    await fireEvent.click(delBtn());
    await waitFor(() => expect(get(notes)).toHaveLength(0));
    expect(confirm).toHaveBeenCalledOnce();
    expect(get(selectedId)).toBeNull();
    expect(await listNotes()).toHaveLength(0);
  });

  it('keeps the note when the confirmation is cancelled', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const note = await createNote({ title: 'Safe' });
    await load();
    select(note.id);
    render(Toolbar);
    await fireEvent.click(delBtn());
    expect(confirm).toHaveBeenCalledOnce();
    expect(get(notes)).toHaveLength(1);
    expect(get(selectedId)).toBe(note.id);
    expect(await listNotes()).toHaveLength(1);
  });

  it('persists created notes across a store reload', async () => {
    render(Toolbar);
    await fireEvent.click(newBtn());
    await waitFor(() => expect(get(notes)).toHaveLength(1));
    const { id } = get(notes)[0];
    reset();
    expect(get(notes)).toHaveLength(0);
    await load();
    expect(get(notes).map((n) => n.id)).toEqual([id]);
  });
});
