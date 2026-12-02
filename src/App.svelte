<script lang="ts">
  import ErrorBanner from './lib/components/ErrorBanner.svelte';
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
  <div class="banner" data-area="banner"><ErrorBanner /></div>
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
    grid-template-columns: 15rem 20rem minmax(0, 1fr);
    grid-template-rows: auto auto 1fr;
    grid-template-areas:
      'banner banner banner'
      'toolbar toolbar toolbar'
      'sidebar note-list editor';
    min-height: 100vh;
  }

  .banner {
    grid-area: banner;
  }

  .toolbar {
    grid-area: toolbar;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    padding: var(--space-2) var(--space-3);
    border-bottom: 1px solid var(--color-border);
    background: var(--color-surface);
  }

  .toolbar h1 {
    margin: 0;
    font-size: 1.25rem;
  }

  .sidebar {
    grid-area: sidebar;
    border-right: 1px solid var(--color-border);
    background: var(--color-surface);
  }

  .note-list {
    grid-area: note-list;
    border-right: 1px solid var(--color-border);
    overflow-y: auto;
  }

  .editor {
    grid-area: editor;
    min-width: 0;
  }

  .sidebar,
  .editor {
    padding: 0 var(--space-3);
  }

  /* Medium: sidebar and list stay side by side, the editor drops below. */
  @media (max-width: 64rem) {
    .app {
      grid-template-columns: 13rem minmax(0, 1fr);
      grid-template-areas:
        'banner banner'
        'toolbar toolbar'
        'sidebar note-list'
        'editor editor';
    }

    .editor {
      border-top: 1px solid var(--color-border);
    }
  }

  /* Narrow: everything stacks in one column. */
  @media (max-width: 40rem) {
    .app {
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas:
        'banner'
        'toolbar'
        'sidebar'
        'note-list'
        'editor';
    }

    .sidebar,
    .note-list {
      border-right: 0;
      border-bottom: 1px solid var(--color-border);
    }

    .note-list {
      max-height: 14rem;
    }
  }
</style>
