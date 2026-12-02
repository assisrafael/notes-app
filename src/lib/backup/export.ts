import { buildFolderTree, listFolders, type FolderNode } from '../storage/folders';
import { listNotes } from '../storage/notes';
import type { Folder, Note } from '../storage/types';

/** Identifies the document as a backup of this app. */
export const EXPORT_FORMAT = 'notes-app-backup';

/** Bump when the shape of `ExportData` changes in a way importers must know about. */
export const EXPORT_VERSION = 1;

export interface ExportData {
  format: typeof EXPORT_FORMAT;
  version: number;
  /** ISO 8601 timestamp of when the export was made. */
  exportedAt: string;
  /** Flat list, sorted by name; `parentId` links the tree. */
  folders: Folder[];
  /** The same folders as a nested tree (siblings sorted by name). */
  folderTree: FolderNode[];
  /** All notes, most recently updated first; tags are part of each note. */
  notes: Note[];
}

/** Reads every note and folder and returns a JSON-serializable backup document. */
export async function exportData(now: Date = new Date()): Promise<ExportData> {
  const [folders, notes] = await Promise.all([listFolders(), listNotes()]);
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    folders,
    folderTree: buildFolderTree(folders),
    notes,
  };
}

/** File name for a download, e.g. `notes-backup-2026-12-02T05-17-00Z.json`. */
export function exportFileName(now: Date = new Date()): string {
  const stamp = now
    .toISOString()
    .replace(/\.\d+Z$/, 'Z')
    .replace(/:/g, '-');
  return `notes-backup-${stamp}.json`;
}

export interface ExportFile {
  fileName: string;
  /** Pretty-printed JSON. */
  json: string;
  blob: Blob;
}

/** Exports all data and packages it as a file name plus a JSON string and Blob for download. */
export async function createExportFile(now: Date = new Date()): Promise<ExportFile> {
  const data = await exportData(now);
  const json = JSON.stringify(data, null, 2);
  return {
    fileName: exportFileName(now),
    json,
    blob: new Blob([json], { type: 'application/json' }),
  };
}
