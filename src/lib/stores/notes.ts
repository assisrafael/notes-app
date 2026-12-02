import { derived, get, writable, type Readable } from 'svelte/store';
import * as repo from '../storage/notes';
import type { NewNote, NotePatch } from '../storage/notes';
import type { Note } from '../storage/types';
import { normalizeTag, normalizeTags, type TagCount } from '../storage/tags';
import { buildIndex, SearchIndex } from '../search/index';

let index = new SearchIndex();

const notesWritable = writable<Note[]>([]);
const selectedIdWritable = writable<string | null>(null);
const selectedFolderIdWritable = writable<string | null>(null);
const selectedTagWritable = writable<string | null>(null);

/** All notes, most recently updated first. */
export const notes: Readable<Note[]> = { subscribe: notesWritable.subscribe };

/** Id of the selected note, or `null`. */
export const selectedId: Readable<string | null> = { subscribe: selectedIdWritable.subscribe };

/** The selected note, or `null` if nothing (or a no-longer-existing id) is selected. */
export const selectedNote: Readable<Note | null> = derived(
  [notesWritable, selectedIdWritable],
  ([$notes, $id]) => ($id === null ? null : ($notes.find((n) => n.id === $id) ?? null)),
);

/** Folder the note list is filtered by, or `null` for "All notes". New notes are created in it. */
export const selectedFolderId: Readable<string | null> = {
  subscribe: selectedFolderIdWritable.subscribe,
};

/** Tag the note list is filtered by (normalized), or `null` for no tag filter. */
export const selectedTag: Readable<string | null> = { subscribe: selectedTagWritable.subscribe };

/** All tags with the number of notes carrying each, most used first, then alphabetical. */
export const tagCounts: Readable<TagCount[]> = derived(notesWritable, ($notes) => {
  const counts = new Map<string, number>();
  for (const note of $notes) {
    for (const tag of normalizeTags(note.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
});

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

/**
 * Notes shown in the list: all notes (most recently updated first) or, while the search query
 * is not blank, the search results (best match first). Either way only notes directly in the
 * selected folder and, if a tag is selected, carrying that tag are kept (all filters combine, AND).
 */
export const visibleNotes: Readable<Note[]> = derived(
  [notesWritable, searchQuery, searchResults, selectedFolderIdWritable, selectedTagWritable],
  ([$notes, $query, $results, $folder, $tag]) =>
    ($query.trim() ? $results : $notes).filter(
      (n) =>
        ($folder === null || n.folderId === $folder) &&
        ($tag === null || n.tags.some((t) => normalizeTag(t) === $tag)),
    ),
);

/** Filters the note list by folder (`null` = all notes). */
export function selectFolder(id: string | null): void {
  selectedFolderIdWritable.set(id);
}

/** Filters the note list by tag (`null` clears the filter). Selecting the active tag again clears it. */
export function selectTag(tag: string | null): void {
  const normalized = tag === null ? null : normalizeTag(tag);
  selectedTagWritable.update((current) => (normalized === current ? null : normalized));
}

/**
 * Creates and persists a note, adds it to the list and selects it.
 * Without an explicit `folderId` the note goes into the selected folder.
 */
export async function create(input?: NewNote): Promise<Note> {
  const note = await repo.createNote({
    ...input,
    folderId: input?.folderId ?? get(selectedFolderIdWritable),
  });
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
  selectedFolderIdWritable.set(null);
  selectedTagWritable.set(null);
  searchQuery.set('');
}
