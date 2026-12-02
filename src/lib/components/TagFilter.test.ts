import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { afterEach, describe, expect, it } from 'vitest';
import { resetDb } from '../storage/db';
import { createFolder } from '../storage/folders';
import { createNote } from '../storage/notes';
import { resetFolders } from '../stores/folders';
import { load, reset, selectFolder, selectedTag, visibleNotes } from '../stores/notes';
import NoteList from './NoteList.svelte';
import TagFilter from './TagFilter.svelte';

afterEach(async () => {
  reset();
  resetFolders();
  await resetDb();
});

const seed = async () => {
  const work = await createFolder('Work');
  await createNote({ title: 'a', tags: ['red', 'blue'], folderId: work.id });
  await createNote({ title: 'b', tags: ['Red'] });
  await createNote({ title: 'c', tags: ['green'], folderId: work.id });
  await load();
  return work;
};

describe('TagFilter', () => {
  it('lists tags with counts', async () => {
    await seed();
    render(TagFilter);
    expect(await screen.findByRole('button', { name: 'red 2 notes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'blue 1 note' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'green 1 note' })).toBeInTheDocument();
  });

  it('shows an empty state without tags', () => {
    render(TagFilter);
    expect(screen.getByText('No tags yet')).toBeInTheDocument();
  });

  it('filters by a tag, toggles it off and clears it', async () => {
    await seed();
    render(TagFilter);
    render(NoteList);
    await waitFor(() => expect(screen.getByText('c')).toBeInTheDocument());

    const red = await screen.findByRole('button', { name: /^red/ });
    await fireEvent.click(red);
    expect(red).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('a')).toBeInTheDocument();
    expect(screen.getByText('b')).toBeInTheDocument();
    expect(screen.queryByText('c')).not.toBeInTheDocument();

    await fireEvent.click(red);
    expect(get(selectedTag)).toBeNull();
    expect(screen.getByText('c')).toBeInTheDocument();

    await fireEvent.click(red);
    await fireEvent.click(screen.getByRole('button', { name: 'Clear tag filter' }));
    expect(get(selectedTag)).toBeNull();
    expect(screen.getByText('c')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear tag filter' })).not.toBeInTheDocument();
  });

  it('combines with the folder filter', async () => {
    const work = await seed();
    render(TagFilter);
    await fireEvent.click(await screen.findByRole('button', { name: /^red/ }));
    expect(
      get(visibleNotes)
        .map((n) => n.title)
        .sort(),
    ).toEqual(['a', 'b']);

    selectFolder(work.id);
    expect(get(visibleNotes).map((n) => n.title)).toEqual(['a']);

    await fireEvent.click(screen.getByRole('button', { name: /^green/ }));
    expect(get(visibleNotes).map((n) => n.title)).toEqual(['c']);

    selectFolder(null);
    await fireEvent.click(screen.getByRole('button', { name: /^green/ }));
    await fireEvent.click(screen.getByRole('button', { name: /^red/ }));
    selectFolder(work.id);
    expect(get(visibleNotes).map((n) => n.title)).toEqual(['a']);
  });
});
