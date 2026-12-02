<script lang="ts">
  import { selectedNote } from '../stores/notes';
  import NoteEditorForm from './NoteEditorForm.svelte';
</script>

{#if $selectedNote}
  <!-- Keyed by id so switching notes gets fresh local state (and flushes the old note's save). -->
  {#key $selectedNote.id}
    <NoteEditorForm
      id={$selectedNote.id}
      initialTitle={$selectedNote.title}
      initialBody={$selectedNote.body}
      tags={$selectedNote.tags}
      folderId={$selectedNote.folderId}
    />
  {/key}
{:else}
  <p class="hint">Select a note to edit it.</p>
{/if}
