/** Timestamps are milliseconds since the Unix epoch (`Date.now()`). */
export type Timestamp = number;

export interface Note {
  id: string;
  title: string;
  /** Markdown source. */
  body: string;
  /** The folder the note lives in, or `null` for the root. */
  folderId: string | null;
  /** Tags live on the note itself; there is no separate tag store. */
  tags: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Folder {
  id: string;
  name: string;
  /** Parent folder for the nested tree, or `null` for a top-level folder. */
  parentId: string | null;
  createdAt: Timestamp;
}
