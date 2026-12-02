<script lang="ts">
  import type { FolderNode } from '../storage/folders';
  import FolderTreeNode from './FolderTreeNode.svelte';

  interface Props {
    nodes: FolderNode[];
    selected: string | null;
    expanded: Set<string>;
    onselect: (id: string) => void;
    ontoggle: (id: string) => void;
  }

  let { nodes, selected, expanded, onselect, ontoggle }: Props = $props();
</script>

<ul role="group">
  {#each nodes as node (node.id)}
    {@const open = expanded.has(node.id)}
    <li
      role="treeitem"
      aria-selected={node.id === selected}
      aria-expanded={node.children.length > 0 ? open : undefined}
    >
      <div class="row" class:selected={node.id === selected}>
        {#if node.children.length > 0}
          <button
            type="button"
            class="toggle"
            aria-label={`${open ? 'Collapse' : 'Expand'} ${node.name}`}
            onclick={() => ontoggle(node.id)}
          >
            {open ? '▾' : '▸'}
          </button>
        {:else}
          <span class="toggle"></span>
        {/if}
        <button type="button" class="name" onclick={() => onselect(node.id)}>{node.name}</button>
      </div>
      {#if open && node.children.length > 0}
        <FolderTreeNode nodes={node.children} {selected} {expanded} {onselect} {ontoggle} />
      {/if}
    </li>
  {/each}
</ul>

<style>
  ul {
    list-style: none;
    margin: 0;
    padding-left: 1rem;
  }

  .row {
    display: flex;
    align-items: center;
  }

  .row.selected {
    background: var(--color-selected);
  }

  .toggle {
    width: 1.25rem;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    cursor: pointer;
  }

  .name {
    flex: 1;
    padding: 0.25rem;
    border: 0;
    background: none;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
</style>
