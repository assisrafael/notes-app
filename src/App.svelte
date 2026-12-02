<script lang="ts">
  import BackupControls from './lib/components/BackupControls.svelte';
  import FolderTree from './lib/components/FolderTree.svelte';
  import NoteEditor from './lib/components/NoteEditor.svelte';
  import NoteList from './lib/components/NoteList.svelte';
  import SearchBox from './lib/components/SearchBox.svelte';
  import TagFilter from './lib/components/TagFilter.svelte';
  import Toolbar from './lib/components/Toolbar.svelte';
</script>

<!--
  App shell. Each area below is a placeholder slot: a later task adds its own
  component in its own file and mounts it here, replacing the placeholder.
-->
<div class="app">
  <header class="toolbar" data-area="toolbar" aria-label="Toolbar">
    <h1>Notes</h1>
    <Toolbar />
    <BackupControls />
    <SearchBox />
  </header>
  <aside class="sidebar" data-area="sidebar" aria-label="Sidebar">
    <FolderTree />
    <TagFilter />
  </aside>
  <section class="note-list" data-area="note-list" aria-label="Note list">
    <NoteList />
  </section>
  <main class="editor" data-area="editor" aria-label="Editor">
    <NoteEditor />
  </main>
</div>

<style>
  .app {
    display: grid;
    grid-template-columns: 15rem 20rem 1fr;
    grid-template-rows: auto 1fr;
    grid-template-areas:
      'toolbar toolbar toolbar'
      'sidebar note-list editor';
    min-height: 100vh;
  }

  .toolbar {
    grid-area: toolbar;
    border-bottom: 1px solid #ccc;
  }

  .toolbar {
    display: flex;
    align-items: center;
  }

  .toolbar h1 {
    margin: 0;
    padding: 0.5rem 1rem;
    font-size: 1.25rem;
  }

  .sidebar {
    grid-area: sidebar;
    border-right: 1px solid #ccc;
  }

  .note-list {
    grid-area: note-list;
    border-right: 1px solid #ccc;
    overflow-y: auto;
  }

  .editor {
    grid-area: editor;
  }

  .sidebar,
  .editor {
    padding: 0 1rem;
  }
</style>
