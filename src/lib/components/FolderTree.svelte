<script lang="ts">
  import { onMount } from 'svelte';
  import { guard } from '../stores/errors';
  import { SvelteSet } from 'svelte/reactivity';
  import {
    createFolder,
    deleteFolder,
    folderTree,
    folders,
    loadFolders,
    moveFolder,
    renameFolder,
    subtreeIds,
  } from '../stores/folders';
  import { notes } from '../stores/notes';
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

  let renameValue = $state('');
  let moveTarget = $state('');
  let confirming = $state(false);
  let managedId = '';

  // Reset the manage controls whenever the selection changes.
  $effect(() => {
    const folder = selectedFolder;
    if ((folder?.id ?? '') !== managedId) {
      managedId = folder?.id ?? '';
      renameValue = folder?.name ?? '';
      moveTarget = folder?.parentId ?? '';
      confirming = false;
      error = '';
    }
  });

  const deleteCounts = $derived.by(() => {
    if (!selectedFolder) return { subs: 0, notes: 0 };
    const ids = subtreeIds(selectedFolder.id);
    return {
      subs: ids.length - 1,
      notes: $notes.filter((n) => n.folderId !== null && ids.includes(n.folderId)).length,
    };
  });

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

  // Indented list of every folder, so a move target can be picked anywhere in the tree.
  const moveOptions = $derived.by(() => {
    const out: { id: string; label: string }[] = [];
    const walk = (nodes: typeof $folderTree, depth: number) => {
      for (const n of nodes) {
        out.push({ id: n.id, label: `${'\u00a0\u00a0'.repeat(depth)}${n.name}` });
        walk(n.children, depth + 1);
      }
    };
    walk($folderTree, 0);
    return out;
  });

  async function run(action: () => Promise<unknown>, fallback: string) {
    error = '';
    try {
      await action();
    } catch (e) {
      error = e instanceof Error ? e.message : fallback;
    }
  }

  const rename = () => {
    const trimmed = renameValue.trim();
    if (!selectedFolder || !trimmed) return;
    return run(() => renameFolder(selectedFolder.id, trimmed), 'Could not rename folder');
  };

  const move = () => {
    if (!selectedFolder) return;
    const id = selectedFolder.id;
    const parent = moveTarget === '' ? null : moveTarget;
    return run(async () => {
      await moveFolder(id, parent);
      if (parent !== null) expanded.add(parent);
    }, 'Could not move folder');
  };

  const remove = () => {
    if (!selectedFolder) return;
    const id = selectedFolder.id;
    return run(async () => {
      await deleteFolder(id);
      confirming = false;
    }, 'Could not delete folder');
  };

  onMount(() => {
    void guard('Could not load folders', loadFolders());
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
  {#if selectedFolder}
    <section class="manage" aria-label={`Manage ${selectedFolder.name}`}>
      <form
        onsubmit={(e) => {
          e.preventDefault();
          void rename();
        }}
      >
        <input type="text" bind:value={renameValue} aria-label="Rename folder" />
        <button type="submit">Rename</button>
      </form>
      <form
        onsubmit={(e) => {
          e.preventDefault();
          void move();
        }}
      >
        <select bind:value={moveTarget} aria-label="Move to">
          <option value="">(Root)</option>
          {#each moveOptions as option (option.id)}
            <option value={option.id}>{option.label}</option>
          {/each}
        </select>
        <button type="submit">Move</button>
      </form>
      {#if confirming}
        <div role="alertdialog" aria-label="Confirm delete">
          <p>
            Delete "{selectedFolder.name}" and {plural(deleteCounts.subs, 'sub-folder')}? Its
            {plural(deleteCounts.notes, 'note')} will not be deleted: they move to the root.
          </p>
          <button type="button" onclick={() => void remove()}>Confirm delete</button>
          <button type="button" onclick={() => (confirming = false)}>Cancel</button>
        </div>
      {:else}
        <button type="button" onclick={() => (confirming = true)}>Delete folder</button>
      {/if}
    </section>
  {/if}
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
    background: var(--color-selected);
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

  .manage {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .manage form {
    flex-wrap: nowrap;
  }

  .manage input,
  .manage select {
    flex: 1;
    min-width: 0;
  }

  .error {
    margin: 0;
    color: var(--color-danger);
  }
</style>
