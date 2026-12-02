import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.svelte';
import { resetDb } from './lib/storage/db';
import { listNotes } from './lib/storage/notes';
import { resetFolders } from './lib/stores/folders';
import { reset } from './lib/stores/notes';

// Whole-App flows against fake-indexeddb. Unit behaviour of each component is covered in its own test file.

beforeEach(() => {
  reset();
  resetFolders();
});

afterEach(async () => {
  vi.restoreAllMocks();
  reset();
  resetFolders();
  await resetDb();
});

const notesList = () => screen.getByRole('list', { name: 'Notes' });
const noteItems = () => within(notesList()).queryAllByRole('listitem');
const noteTitles = () =>
  noteItems().map((li) => within(li).getByText(/./, { selector: '.title' }).textContent);

async function newNote(title: string, body = '') {
  await fireEvent.click(screen.getByRole('button', { name: 'New note' }));
  // A new note starts as "Untitled"; waiting for that avoids typing into the previous note's editor.
  const titleInput = await screen.findByDisplayValue('Untitled');
  await fireEvent.input(titleInput, { target: { value: title } });
  if (body) await fireEvent.input(screen.getByLabelText('Body'), { target: { value: body } });
  await waitFor(async () => {
    expect((await listNotes()).some((n) => n.title === title && n.body === body)).toBe(true);
  });
}

async function addTag(tag: string) {
  const input = screen.getByLabelText('Add tag');
  await fireEvent.input(input, { target: { value: tag } });
  await fireEvent.keyDown(input, { key: 'Enter' });
  await screen.findByRole('button', { name: `Remove tag ${tag.toLowerCase()}` });
}

async function addFolder(name: string) {
  await fireEvent.input(screen.getByLabelText('Folder name'), { target: { value: name } });
  await fireEvent.click(screen.getByRole('button', { name: /^Add (folder|inside|at root)/ }));
  await within(screen.getByRole('tree')).findByRole('button', { name });
}

describe('App flows', () => {
  it('creates, edits with a live preview, and deletes a note', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(App);
    expect(await screen.findByText(/No notes yet/)).toBeInTheDocument();

    await newNote('First', '# Heading\n\n**bold** text');
    expect(noteTitles()).toEqual(['First']);
    const preview = screen.getByTestId('preview');
    expect(within(preview).getByRole('heading', { name: 'Heading' })).toBeInTheDocument();
    expect(preview.querySelector('strong')).toHaveTextContent('bold');

    await fireEvent.input(screen.getByLabelText('Body'), { target: { value: 'plain now' } });
    expect(preview).toHaveTextContent('plain now');
    expect(preview.querySelector('h1')).toBeNull();
    await waitFor(async () => expect((await listNotes())[0].body).toBe('plain now'));

    await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(noteItems()).toHaveLength(0));
    expect(await listNotes()).toHaveLength(0);
    expect(screen.getByText('Select a note to edit it.')).toBeInTheDocument();
  });

  it('keeps the note when delete is not confirmed', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(App);
    await newNote('Keep me');
    await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(noteTitles()).toEqual(['Keep me']);
    expect(await listNotes()).toHaveLength(1);
  });

  it('creates a folder, moves a note into it and filters by it', async () => {
    render(App);
    await newNote('Loose');
    await newNote('Work item');
    await addFolder('Work');

    // Creating a folder selects it as the filter, so go back to all notes and pick the note.
    await fireEvent.click(screen.getByRole('button', { name: 'All notes' }));
    await fireEvent.click(within(notesList()).getByRole('button', { name: /Work item/ }));
    await fireEvent.change(screen.getByLabelText('Folder'), {
      target: {
        value: (await screen.findByRole('option', { name: 'Work' })).getAttribute('value'),
      },
    });
    await waitFor(async () =>
      expect((await listNotes()).find((n) => n.title === 'Work item')!.folderId).not.toBeNull(),
    );

    await fireEvent.click(within(screen.getByRole('tree')).getByRole('button', { name: 'Work' }));
    await waitFor(() => expect(noteTitles()).toEqual(['Work item']));

    await fireEvent.click(screen.getByRole('button', { name: 'All notes' }));
    await waitFor(() => expect(noteTitles()).toHaveLength(2));
  });

  it('adds tags and filters the list by tag', async () => {
    render(App);
    await newNote('Alpha');
    await addTag('Urgent');
    await newNote('Beta');
    await waitFor(() => expect(noteTitles()).toHaveLength(2));

    const filter = screen.getByRole('navigation', { name: 'Tags' });
    await fireEvent.click(await within(filter).findByRole('button', { name: /urgent/i }));
    await waitFor(() => expect(noteTitles()).toEqual(['Alpha']));

    await fireEvent.click(screen.getByRole('button', { name: 'Clear tag filter' }));
    await waitFor(() => expect(noteTitles()).toHaveLength(2));

    // Remove the tag again from the note that has it.
    await fireEvent.click(within(notesList()).getByRole('button', { name: /Alpha/ }));
    await fireEvent.click(await screen.findByRole('button', { name: 'Remove tag urgent' }));
    await waitFor(() => expect(screen.getByText('No tags yet')).toBeInTheDocument());
  });

  it('searches notes and clears the search', async () => {
    render(App);
    await newNote('Groceries', 'milk and eggs');
    await newNote('Meeting', 'quarterly planning');

    await fireEvent.input(screen.getByLabelText('Search notes'), { target: { value: 'planning' } });
    await waitFor(() => expect(noteTitles()).toEqual(['Meeting']));

    await fireEvent.input(screen.getByLabelText('Search notes'), { target: { value: 'zzzz' } });
    expect(await screen.findByText(/No notes match "zzzz"/)).toBeInTheDocument();

    await fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    await waitFor(() => expect(noteTitles()).toHaveLength(2));
  });

  it('exports a backup and imports it back after the note was deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => (blobs.push(blob), 'blob:test'));
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(App);
    await newNote('Round trip', 'survives a backup');
    await fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    await waitFor(() => expect(blobs).toHaveLength(1));
    const json = await blobs[0].text();

    await fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(noteItems()).toHaveLength(0));

    await fireEvent.change(screen.getByLabelText('Import backup file'), {
      target: { files: [new File([json], 'backup.json', { type: 'application/json' })] },
    });
    await waitFor(() => expect(noteTitles()).toEqual(['Round trip']));
    expect(await screen.findByText(/Imported 1 notes/)).toBeInTheDocument();

    await fireEvent.input(screen.getByLabelText('Search notes'), { target: { value: 'backup' } });
    await waitFor(() => expect(noteTitles()).toEqual(['Round trip']));
  });
});
