<script lang="ts">
  import { onDestroy } from 'svelte';
  import { renderMarkdown } from '../markdown';
  import { guard } from '../stores/errors';
  import { update } from '../stores/notes';
  import FolderSelect from './FolderSelect.svelte';
  import TagEditor from './TagEditor.svelte';

  /** Milliseconds to wait after the last keystroke before saving. */
  const SAVE_DEBOUNCE_MS = 400;

  interface Props {
    id: string;
    initialTitle: string;
    initialBody: string;
    /** Current tags of the note; owned by the store, edited through TagEditor. */
    tags: readonly string[];
    /** Folder the note lives in (`null` = root); owned by the store. */
    folderId: string | null;
  }

  // The initial values are read once: this component owns the text while it is mounted.
  const { id, initialTitle, initialBody, tags, folderId }: Props = $props();

  /* svelte-ignore state_referenced_locally */
  let title = $state(initialTitle);
  /* svelte-ignore state_referenced_locally */
  let body = $state(initialBody);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const preview = $derived(renderMarkdown(body));

  function save() {
    timer = undefined;
    void guard('Could not save note', update(id, { title, body }));
  }

  function scheduleSave() {
    clearTimeout(timer);
    timer = setTimeout(save, SAVE_DEBOUNCE_MS);
  }

  // Do not lose a pending edit when switching notes or unmounting.
  onDestroy(() => {
    if (timer !== undefined) {
      clearTimeout(timer);
      save();
    }
  });
</script>

<div class="note-editor">
  <div class="pane">
    <input
      class="title"
      type="text"
      aria-label="Title"
      placeholder="Title"
      bind:value={title}
      oninput={scheduleSave}
    />
    <FolderSelect {id} {folderId} />
    <TagEditor {id} {tags} />
    <textarea
      class="body"
      aria-label="Body"
      placeholder="Write markdown…"
      bind:value={body}
      oninput={scheduleSave}></textarea>
  </div>
  <div class="preview" data-testid="preview" aria-label="Preview">
    <!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized by renderMarkdown -->
    {@html preview}
  </div>
</div>

<style>
  .note-editor {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    height: 100%;
  }

  .pane {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.5rem 0;
  }

  .title,
  .body {
    padding: 0.4rem;
  }

  .title {
    font-weight: 600;
    font-size: 1.1rem;
  }

  .body {
    flex: 1;
    min-height: 15rem;
    resize: none;
    font-family: var(--font-mono);
  }

  @media (max-width: 40rem) {
    .note-editor {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  .preview {
    overflow-y: auto;
    padding: 0.5rem;
  }
</style>
