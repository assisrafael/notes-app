<script lang="ts">
  import { onMount } from 'svelte';
  import {
    load,
    notes,
    select,
    selectedFolderId,
    selectedId,
    selectedTag,
    searchQuery,
    visibleNotes,
  } from '../stores/notes';
  import { guard } from '../stores/errors';

  const SNIPPET_LENGTH = 80;

  /** One-line plain-text preview of a markdown body. */
  function snippet(body: string): string {
    const flat = body.replace(/\s+/g, ' ').trim();
    return flat.length > SNIPPET_LENGTH ? `${flat.slice(0, SNIPPET_LENGTH).trimEnd()}…` : flat;
  }

  const formatDate = (ts: number) => new Date(ts).toLocaleDateString();

  onMount(() => {
    void guard('Could not load notes', load());
  });
</script>

{#if $visibleNotes.length === 0}
  {#if $searchQuery.trim()}
    <p class="empty">No notes match "{$searchQuery.trim()}"</p>
  {:else if $selectedTag !== null}
    <p class="empty">No notes tagged "{$selectedTag}"</p>
  {:else if $selectedFolderId !== null}
    <p class="empty">No notes in this folder</p>
  {:else if $notes.length === 0}
    <p class="empty">No notes yet. Create one with "New note".</p>
  {/if}
{/if}
<ul class="notes" aria-label="Notes">
  {#each $visibleNotes as note (note.id)}
    <li>
      <button
        type="button"
        class="item"
        class:selected={note.id === $selectedId}
        aria-current={note.id === $selectedId ? 'true' : undefined}
        onclick={() => select(note.id)}
      >
        <span class="title">{note.title.trim() || 'Untitled'}</span>
        <span class="snippet">{snippet(note.body)}</span>
        <time class="date" datetime={new Date(note.updatedAt).toISOString()}>
          {formatDate(note.updatedAt)}
        </time>
      </button>
    </li>
  {/each}
</ul>

<style>
  .empty {
    margin: 0;
    padding: 0.5rem 1rem;
    color: var(--color-muted);
  }

  .notes {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .item {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    width: 100%;
    padding: 0.5rem 0.25rem;
    border: 0;
    border-bottom: 1px solid var(--color-border);
    background: none;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .item:hover {
    background: var(--color-hover);
  }

  .item.selected {
    background: var(--color-selected);
  }

  .title {
    font-weight: 600;
  }

  .snippet,
  .date {
    font-size: 0.85rem;
    color: var(--color-muted);
  }

  .snippet {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
