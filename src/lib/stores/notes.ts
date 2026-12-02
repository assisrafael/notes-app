import { derived, get, writable, type Readable } from 'svelte/store';
import * as repo from '../storage/notes';
import type { NewNote, NotePatch } from '../storage/notes';
import type { Note } from '../storage/types';
import { buildIndex, SearchIndex } from '../search/index';

let index = new SearchIndex();

const notesWritable = writable<Note[]>([]);
const selectedIdWritable = writable<string | null>(null);

/** All notes, most recently updated first. */
export const notes: Readable<Note[]> = { subscribe: notesWritable.subscribe };

/** Id of the selected note, or `null`. */
export const selectedId: Readable<string | null> = { subscribe: selectedIdWritable.subscribe };

/** The selected note, or `null` if nothing (or a no-longer-existing id) is selected. */
export const selectedNote: Readable<Note | null> = derived(
  [notesWritable, selectedIdWritable],
  ([$notes, $id]) => ($id === null ? null : ($notes.find((n) => n.id === $id) ?? null)),
);

const byUpdatedDesc = (a: Note, b: Note) => b.updatedAt - a.updatedAt;

/** Loads all notes from storage, replacing the list. A selection that no longer exists is cleared. */
export async function load(): Promise<void> {
  const all = await repo.listNotes();
  index = buildIndex(all);
  notesWritable.set(all);
  if (!all.some((n) => n.id === get(selectedIdWritable))) selectedIdWritable.set(null);
}

/** Rebuilds the search index from storage (and reloads the list). Use after an import. */
export const rebuildIndex = load;

/** Notes matching `query`, best match first. Blank queries match nothing. */
export function search(query: string): Note[] {
  const byId = new Map(get(notesWritable).map((n) => [n.id, n]));
  return index
    .search(query)
    .map((id) => byId.get(id))
    .filter((n): n is Note => n !== undefined);
}

/** Search query text; `searchResults` follows it. */
export const searchQuery = writable('');

/** Ranked results for `searchQuery`; recomputed when the query or the notes change. */
export const searchResults: Readable<Note[]> = derived([searchQuery, notesWritable], ([$query]) =>
  search($query),
);

/** Creates and persists a note, adds it to the list and selects it. */
export async function create(input?: NewNote): Promise<Note> {
  const note = await repo.createNote(input);
  index.add(note);
  notesWritable.update((list) => [note, ...list].sort(byUpdatedDesc));
  selectedIdWritable.set(note.id);
  return note;
}

/** Persists a patch and updates the list. Returns `undefined` if the note does not exist. */
export async function update(id: string, patch: NotePatch): Promise<Note | undefined> {
  const updated = await repo.updateNote(id, patch);
  if (updated) {
    index.update(updated);
    notesWritable.update((list) =>
      list.map((n) => (n.id === id ? updated : n)).sort(byUpdatedDesc),
    );
  }
  return updated;
}

/** Deletes a note. If it was selected, the selection is cleared. Returns `false` if it did not exist. */
export async function remove(id: string): Promise<boolean> {
  const existed = await repo.deleteNote(id);
  index.remove(id);
  notesWritable.update((list) => list.filter((n) => n.id !== id));
  if (get(selectedIdWritable) === id) selectedIdWritable.set(null);
  return existed;
}

/** Selects a note by id, or clears the selection with `null`. */
export function select(id: string | null): void {
  selectedIdWritable.set(id);
}

/** Resets in-memory state (does not touch storage). Mainly for tests. */
export function reset(): void {
  index = new SearchIndex();
  notesWritable.set([]);
  selectedIdWritable.set(null);
  searchQuery.set('');
}
