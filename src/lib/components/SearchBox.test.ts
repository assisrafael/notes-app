import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { resetDb } from '../storage/db';
import { createFolder } from '../storage/folders';
import { createNote } from '../storage/notes';
import { resetFolders } from '../stores/folders';
import { load, reset, selectFolder, selectTag } from '../stores/notes';
import NoteList from './NoteList.svelte';
import SearchBox from './SearchBox.svelte';

afterEach(async () => {
  reset();
  resetFolders();
  await resetDb();
});

const titles = () => screen.queryAllByRole('button', { name: /^(alpha|beta|gamma)/ });

async function setup() {
  const work = await createFolder('Work');
  await createNote({ title: 'alpha', body: 'nothing relevant', tags: [] });
  await createNote({ title: 'beta', body: 'mentions apple once', tags: ['fruit'] });
  await createNote({ title: 'gamma', body: 'plain', tags: ['apple'], folderId: work.id });
  await load();
  render(SearchBox);
  render(NoteList);
  await screen.findByRole('button', { name: /alpha/ });
  return work;
}

const type = (value: string) =>
  fireEvent.input(screen.getByRole('searchbox', { name: 'Search notes' }), { target: { value } });

describe('SearchBox', () => {
  it('matches tags', async () => {
    await setup();
    await type('fruit');
    await waitFor(() => {
      expect(titles()).toHaveLength(1);
      expect(titles()[0]).toHaveTextContent('beta');
    });
  });

  it('shows results ranked best first (tag match above body match)', async () => {
    await setup();
    await type('apple');
    await waitFor(() => expect(titles()).toHaveLength(2));
    expect(titles()[0]).toHaveTextContent('gamma');
    expect(titles()[1]).toHaveTextContent('beta');
  });

  it('restores the full list when the query is cleared', async () => {
    await setup();
    await type('fruit');
    await waitFor(() => expect(titles()).toHaveLength(1));
    await fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    await waitFor(() => expect(titles()).toHaveLength(3));
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('shows a message when nothing matches', async () => {
    await setup();
    await type('zzzzzzzz');
    expect(await screen.findByText('No notes match "zzzzzzzz"')).toBeInTheDocument();
    expect(titles()).toHaveLength(0);
  });

  it('combines with the folder and tag filters', async () => {
    const work = await setup();
    await type('apple');
    await waitFor(() => expect(titles()).toHaveLength(2));
    selectFolder(work.id);
    await waitFor(() => expect(titles()).toHaveLength(1));
    expect(titles()[0]).toHaveTextContent('gamma');
    selectFolder(null);
    selectTag('fruit');
    await waitFor(() => expect(titles()).toHaveLength(1));
    expect(titles()[0]).toHaveTextContent('beta');
  });
});
