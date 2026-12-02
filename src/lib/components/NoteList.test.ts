import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDb } from '../storage/db';
import { createNote } from '../storage/notes';
import { reset, selectedId } from '../stores/notes';
import NoteList from './NoteList.svelte';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 0, 10, 12).getTime());
});

afterEach(async () => {
  vi.useRealTimers();
  reset();
  await resetDb();
});

const items = () => screen.getAllByRole('button');

describe('NoteList', () => {
  it('renders title, body snippet and updated date', async () => {
    await createNote({ title: 'Groceries', body: 'milk\n\n  and   eggs' });
    render(NoteList);
    expect(await screen.findByText('Groceries')).toBeInTheDocument();
    expect(screen.getByText('milk and eggs')).toBeInTheDocument();
    expect(screen.getByText(new Date(2026, 0, 10, 12).toLocaleDateString())).toBeInTheDocument();
  });

  it('truncates long snippets', async () => {
    await createNote({ title: 't', body: 'x'.repeat(200) });
    render(NoteList);
    expect(await screen.findByText(`${'x'.repeat(80)}…`)).toBeInTheDocument();
  });

  it('falls back to "Untitled" for an empty title', async () => {
    await createNote({ title: '  ', body: 'text' });
    render(NoteList);
    expect(await screen.findByText('Untitled')).toBeInTheDocument();
  });

  it('lists the newest note first', async () => {
    await createNote({ title: 'old' });
    vi.setSystemTime(new Date(2026, 0, 11, 12).getTime());
    await createNote({ title: 'new' });
    render(NoteList);
    await waitFor(() => expect(items()).toHaveLength(2));
    expect(items()[0]).toHaveTextContent('new');
    expect(items()[1]).toHaveTextContent('old');
  });

  it('selects a note on click and highlights it', async () => {
    const a = await createNote({ title: 'a' });
    vi.setSystemTime(new Date(2026, 0, 11, 12).getTime());
    await createNote({ title: 'b' });
    render(NoteList);
    await waitFor(() => expect(items()).toHaveLength(2));
    expect(items()[0]).not.toHaveAttribute('aria-current');

    await fireEvent.click(items()[1]);
    expect(get(selectedId)).toBe(a.id);
    expect(items()[1]).toHaveAttribute('aria-current', 'true');
    expect(items()[1]).toHaveClass('selected');
    expect(items()[0]).not.toHaveClass('selected');
  });
});
