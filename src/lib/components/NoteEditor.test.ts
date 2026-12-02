import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDb } from '../storage/db';
import { getNote } from '../storage/notes';
import { create, reset, select } from '../stores/notes';
import NoteEditor from './NoteEditor.svelte';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(async () => {
  vi.useRealTimers();
  reset();
  await resetDb();
});

const preview = () => screen.getByTestId('preview');

describe('NoteEditor', () => {
  it('shows a hint when no note is selected', () => {
    render(NoteEditor);
    expect(screen.getByText('Select a note to edit it.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Title')).not.toBeInTheDocument();
  });

  it('shows the selected note in the inputs and preview', async () => {
    await create({ title: 'Hello', body: '# Heading' });
    render(NoteEditor);
    expect(await screen.findByLabelText('Title')).toHaveValue('Hello');
    expect(screen.getByLabelText('Body')).toHaveValue('# Heading');
    expect(preview().querySelector('h1')).toHaveTextContent('Heading');
  });

  it('updates the preview as the body is typed', async () => {
    await create({ title: 't', body: '' });
    render(NoteEditor);
    await fireEvent.input(await screen.findByLabelText('Body'), { target: { value: '**bold**' } });
    expect(preview().querySelector('strong')).toHaveTextContent('bold');
  });

  it('saves title and body to the store after the debounce', async () => {
    const note = await create({ title: 'a', body: 'b' });
    render(NoteEditor);
    await fireEvent.input(await screen.findByLabelText('Title'), {
      target: { value: 'New title' },
    });
    await fireEvent.input(screen.getByLabelText('Body'), { target: { value: 'New body' } });

    expect((await getNote(note.id))?.title).toBe('a');
    await vi.advanceTimersByTimeAsync(1000);
    await waitFor(async () => {
      expect(await getNote(note.id)).toMatchObject({ title: 'New title', body: 'New body' });
    });
  });

  it('saves a pending edit when another note is selected', async () => {
    const first = await create({ title: 'one', body: '' });
    const second = await create({ title: 'two', body: '' });
    select(first.id);
    render(NoteEditor);
    await fireEvent.input(await screen.findByLabelText('Body'), { target: { value: 'edited' } });
    select(second.id);
    await waitFor(async () => expect((await getNote(first.id))?.body).toBe('edited'));
    expect(await screen.findByDisplayValue('two')).toBeInTheDocument();
  });

  it('does not render a <script> typed in the body', async () => {
    await create({ title: 't', body: '' });
    render(NoteEditor);
    await fireEvent.input(await screen.findByLabelText('Body'), {
      target: { value: 'hi <script>window.__pwned = 1</script><img src=x onerror="alert(1)">' },
    });
    expect(preview().querySelector('script')).toBeNull();
    expect(preview().innerHTML).not.toContain('onerror');
    expect(preview()).toHaveTextContent('hi');
  });
});
