<script lang="ts">
  import { selectTag, selectedTag, tagCounts } from '../stores/notes';
</script>

<nav class="tags" aria-label="Tags">
  <h2>Tags</h2>
  {#if $tagCounts.length === 0}
    <p class="empty">No tags yet</p>
  {:else}
    <ul>
      {#each $tagCounts as { tag, count } (tag)}
        <li>
          <button
            type="button"
            class:selected={$selectedTag === tag}
            aria-pressed={$selectedTag === tag}
            onclick={() => selectTag(tag)}
          >
            <span>{tag}</span>
            <span class="count" aria-label="{count} {count === 1 ? 'note' : 'notes'}">{count}</span>
          </button>
        </li>
      {/each}
    </ul>
    {#if $selectedTag !== null}
      <button type="button" class="clear" onclick={() => selectTag(null)}>Clear tag filter</button>
    {/if}
  {/if}
</nav>

<style>
  .tags {
    padding: 0.5rem 0;
  }

  h2 {
    margin: 0 0 0.25rem;
    font-size: 1rem;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li button {
    display: flex;
    justify-content: space-between;
    width: 100%;
    padding: 0.25rem;
    border: 0;
    background: none;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  li button.selected {
    background: var(--color-selected);
    font-weight: 600;
  }

  .empty {
    margin: 0;
    color: var(--color-muted);
  }

  .clear {
    margin-top: 0.25rem;
  }
</style>
