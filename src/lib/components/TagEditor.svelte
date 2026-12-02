<script lang="ts">
  import { normalizeTag, normalizeTags } from '../storage/tags';
  import { guard } from '../stores/errors';
  import { update } from '../stores/notes';

  interface Props {
    id: string;
    tags: readonly string[];
  }

  const { id, tags }: Props = $props();

  let draft = $state('');

  const current = $derived(normalizeTags(tags));

  function add() {
    const tag = normalizeTag(draft);
    draft = '';
    if (tag === null || current.includes(tag)) return;
    void guard('Could not save tags', update(id, { tags: [...current, tag] }));
  }

  function remove(tag: string) {
    void guard('Could not save tags', update(id, { tags: current.filter((t) => t !== tag) }));
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    add();
  }
</script>

<div class="tag-editor">
  <ul class="chips" aria-label="Tags">
    {#each current as tag (tag)}
      <li class="chip">
        <span>{tag}</span>
        <button type="button" aria-label="Remove tag {tag}" onclick={() => remove(tag)}>×</button>
      </li>
    {/each}
  </ul>
  <input
    class="tag-input"
    type="text"
    aria-label="Add tag"
    placeholder="Add tag…"
    bind:value={draft}
    {onkeydown}
  />
</div>

<style>
  .tag-editor {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
  }

  .chips {
    display: contents;
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.1rem 0.5rem;
    border-radius: 1rem;
    background: var(--color-border);
  }

  .chip button {
    border: none;
    background: none;
    cursor: pointer;
    padding: 0;
  }

  .tag-input {
    font: inherit;
    padding: 0.2rem 0.4rem;
    border: 1px solid #ccc;
  }
</style>
