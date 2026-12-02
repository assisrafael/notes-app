<script lang="ts">
  import { create, remove, selectedNote } from '../stores/notes';

  async function newNote() {
    await create({ title: 'Untitled' });
  }

  async function deleteSelected() {
    const note = $selectedNote;
    if (!note) return;
    const name = note.title.trim() || 'Untitled';
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    await remove(note.id);
  }
</script>

<div class="actions">
  <button type="button" onclick={newNote}>New note</button>
  <button type="button" disabled={!$selectedNote} onclick={deleteSelected}>Delete</button>
</div>

<style>
  .actions {
    display: flex;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
  }
</style>
