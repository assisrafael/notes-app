import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { resetDb } from '../storage/db';
import { getNote } from '../storage/notes';
import { create, reset } from '../stores/notes';
import NoteEditor from './NoteEditor.svelte';

afterEach(async () => {
  reset();
  await resetDb();
});

async function addTagText(text: string) {
  const input = await screen.findByLabelText('Add tag');
  await fireEvent.input(input, { target: { value: text } });
  await fireEvent.keyDown(input, { key: 'Enter' });
}

const chips = () =>
  screen.queryAllByRole('listitem').map((li) => li.textContent?.replace('×', '').trim());

describe('TagEditor', () => {
  it('shows existing tags as chips', async () => {
    await create({ title: 't', tags: ['a', 'b'] });
    render(NoteEditor);
    await screen.findByLabelText('Add tag');
    expect(chips()).toEqual(['a', 'b']);
  });

  it('adds a tag on Enter and persists it', async () => {
    const note = await create({ title: 't' });
    render(NoteEditor);
    await addTagText('work');
    await waitFor(() => expect(chips()).toEqual(['work']));
    expect((await getNote(note.id))?.tags).toEqual(['work']);
    expect(screen.getByLabelText('Add tag')).toHaveValue('');
  });

  it('normalizes added tags', async () => {
    const note = await create({ title: 't' });
    render(NoteEditor);
    await addTagText('  Work ');
    await waitFor(() => expect(chips()).toEqual(['work']));
    expect((await getNote(note.id))?.tags).toEqual(['work']);
  });

  it('ignores duplicates and blank input', async () => {
    const note = await create({ title: 't', tags: ['work'] });
    render(NoteEditor);
    await addTagText('WORK');
    await addTagText('   ');
    expect(chips()).toEqual(['work']);
    expect((await getNote(note.id))?.tags).toEqual(['work']);
    expect(screen.getByLabelText('Add tag')).toHaveValue('');
  });

  it('removes a tag and persists it', async () => {
    const note = await create({ title: 't', tags: ['a', 'b'] });
    render(NoteEditor);
    await fireEvent.click(await screen.findByLabelText('Remove tag a'));
    await waitFor(() => expect(chips()).toEqual(['b']));
    expect((await getNote(note.id))?.tags).toEqual(['b']);
  });
});
