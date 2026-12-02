import MiniSearch from 'minisearch';
import type { Note } from '../storage/types';

type IndexedNote = Pick<Note, 'id' | 'title' | 'body' | 'tags'>;

const OPTIONS = {
  fields: ['title', 'body', 'tags'],
  idField: 'id',
  // Tags are an array; index them as one space-separated string.
  extractField: (doc: IndexedNote, field: string): string => {
    const value = (doc as unknown as Record<string, unknown>)[field];
    return Array.isArray(value) ? value.join(' ') : String(value ?? '');
  },
};

const SEARCH_OPTIONS = {
  boost: { title: 3, tags: 2 },
  prefix: true,
  fuzzy: 0.2,
};

/** Full-text index of notes, backed by MiniSearch. */
export class SearchIndex {
  private readonly mini = new MiniSearch<IndexedNote>(OPTIONS);

  constructor(notes: Iterable<IndexedNote> = []) {
    this.addAll(notes);
  }

  get size(): number {
    return this.mini.documentCount;
  }

  /** Adds notes; a note whose id is already indexed is replaced. */
  addAll(notes: Iterable<IndexedNote>): void {
    for (const note of notes) this.add(note);
  }

  /** Adds a note, replacing any indexed note with the same id. */
  add(note: IndexedNote): void {
    this.remove(note.id);
    this.mini.add(toDoc(note));
  }

  /** Re-indexes a note (adds it if missing). */
  update(note: IndexedNote): void {
    this.add(note);
  }

  /** Removes a note by id; unknown ids are ignored. */
  remove(id: string): void {
    if (this.mini.has(id)) this.mini.discard(id);
  }

  /** Returns note ids ranked by relevance, best first. */
  search(query: string): string[] {
    if (!query.trim()) return [];
    return this.mini.search(query, SEARCH_OPTIONS).map((r) => r.id as string);
  }
}

function toDoc(note: IndexedNote): IndexedNote {
  return { id: note.id, title: note.title, body: note.body, tags: [...note.tags] };
}

/** Builds an index from a list of notes. */
export function buildIndex(notes: Iterable<IndexedNote>): SearchIndex {
  return new SearchIndex(notes);
}
