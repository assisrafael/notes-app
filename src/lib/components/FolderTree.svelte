<script lang="ts">
  import { onMount } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { createFolder, folderTree, folders, loadFolders } from '../stores/folders';
  import { selectFolder, selectedFolderId } from '../stores/notes';
  import FolderTreeNode from './FolderTreeNode.svelte';

  const expanded = new SvelteSet<string>();
  let name = $state('');
  let error = $state('');

  const selectedFolder = $derived($folders.find((f) => f.id === $selectedFolderId));

  function toggle(id: string) {
    if (!expanded.delete(id)) expanded.add(id);
  }

  async function add(parentId: string | null) {
    const trimmed = name.trim();
    if (!trimmed) return;
    error = '';
    try {
      const folder = await createFolder(trimmed, parentId);
      name = '';
      if (parentId !== null) expanded.add(parentId);
      selectFolder(folder.id);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not create folder';
    }
  }

  onMount(() => {
    void loadFolders();
  });
</script>

<nav class="folders" aria-label="Folders">
  <button
    type="button"
    class="all"
    class:selected={$selectedFolderId === null}
    aria-current={$selectedFolderId === null ? 'true' : undefined}
    onclick={() => selectFolder(null)}
  >
    All notes
  </button>
  <div role="tree" aria-label="Folder tree">
    <FolderTreeNode
      nodes={$folderTree}
      selected={$selectedFolderId}
      {expanded}
      onselect={selectFolder}
      ontoggle={toggle}
    />
  </div>
  <form
    onsubmit={(e) => {
      e.preventDefault();
      void add($selectedFolderId);
    }}
  >
    <input type="text" bind:value={name} aria-label="Folder name" placeholder="New folder" />
    <button type="submit">
      {selectedFolder ? `Add inside ${selectedFolder.name}` : 'Add folder'}
    </button>
    {#if selectedFolder}
      <button type="button" onclick={() => void add(null)}>Add at root</button>
    {/if}
  </form>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</nav>

<style>
  .folders {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.5rem 0;
  }

  .all {
    padding: 0.25rem;
    border: 0;
    background: none;
    font: inherit;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }

  .all.selected {
    background: #e3eefc;
  }

  [role='tree'] :global(ul) {
    padding-left: 0;
  }

  form {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }

  input {
    flex: 1 1 100%;
  }

  .error {
    margin: 0;
    color: #b00020;
  }
</style>
