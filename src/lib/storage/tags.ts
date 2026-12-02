import { getNote, listNotes, updateNote } from './notes';
import type { Note } from './types';

/** A tag and the number of notes that carry it. */
export interface TagCount {
  tag: string;
  count: number;
}

/** Trims and lowercases a tag. Returns `null` if nothing is left. */
export function normalizeTag(tag: string): string | null {
  const normalized = tag.trim().toLowerCase();
  return normalized === '' ? null : normalized;
}

/** Normalizes every tag, dropping empty ones and duplicates (first occurrence wins). */
export function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  for (const tag of tags) {
    const normalized = normalizeTag(tag);
    if (normalized !== null) seen.add(normalized);
  }
  return [...seen];
}

/**
 * Adds a tag to a note (normalized; a no-op if already present or empty).
 * Returns the note, or `undefined` if the id does not exist.
 */
export async function addTag(noteId: string, tag: string): Promise<Note | undefined> {
  const note = await getNote(noteId);
  if (!note) return undefined;
  const normalized = normalizeTag(tag);
  const current = normalizeTags(note.tags);
  if (normalized === null || current.includes(normalized)) return note;
  return updateNote(noteId, { tags: [...current, normalized] });
}

/**
 * Removes a tag from a note (matched after normalization; a no-op if absent).
 * Returns the note, or `undefined` if the id does not exist.
 */
export async function removeTag(noteId: string, tag: string): Promise<Note | undefined> {
  const note = await getNote(noteId);
  if (!note) return undefined;
  const normalized = normalizeTag(tag);
  if (normalized === null || !note.tags.some((t) => normalizeTag(t) === normalized)) return note;
  return updateNote(noteId, { tags: normalizeTags(note.tags).filter((t) => t !== normalized) });
}

/** All tags with the number of notes using each, most used first, then alphabetical. */
export async function listTags(): Promise<TagCount[]> {
  const counts = new Map<string, number>();
  for (const note of await listNotes()) {
    for (const tag of normalizeTags(note.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** Notes carrying the tag (matched after normalization), most recently updated first. */
export async function listNotesByTag(tag: string): Promise<Note[]> {
  const normalized = normalizeTag(tag);
  if (normalized === null) return [];
  return (await listNotes()).filter((n) => n.tags.some((t) => normalizeTag(t) === normalized));
}
