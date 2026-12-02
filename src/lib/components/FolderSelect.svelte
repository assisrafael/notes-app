<script lang="ts">
  import type { FolderNode } from '../storage/folders';
  import { folderTree } from '../stores/folders';
  import { guard } from '../stores/errors';
  import { update } from '../stores/notes';

  interface Props {
    id: string;
    folderId: string | null;
  }

  const { id, folderId }: Props = $props();

  interface Option {
    id: string;
    label: string;
  }

  function flatten(nodes: FolderNode[], depth = 0): Option[] {
    return nodes.flatMap((n) => [
      { id: n.id, label: `${'  '.repeat(depth)}${n.name}` },
      ...flatten(n.children, depth + 1),
    ]);
  }

  const options = $derived(flatten($folderTree));

  function onchange(event: Event) {
    const value = (event.currentTarget as HTMLSelectElement).value;
    void guard('Could not move note', update(id, { folderId: value === '' ? null : value }));
  }
</script>

<label class="folder-select">
  <span>Folder</span>
  <select {onchange} value={folderId ?? ''}>
    <option value="">No folder (root)</option>
    {#each options as option (option.id)}
      <option value={option.id}>{option.label}</option>
    {/each}
  </select>
</label>

<style>
  .folder-select {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  select {
    font: inherit;
    padding: 0.2rem 0.4rem;
  }
</style>
