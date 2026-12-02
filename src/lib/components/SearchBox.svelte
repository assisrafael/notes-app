<script lang="ts">
  import { searchQuery } from '../stores/notes';
</script>

<div class="search" role="search">
  <input
    type="search"
    placeholder="Search notes"
    aria-label="Search notes"
    bind:value={$searchQuery}
  />
  {#if $searchQuery}
    <button type="button" aria-label="Clear search" onclick={() => ($searchQuery = '')}>×</button>
  {/if}
</div>

<style>
  .search {
    display: flex;
    gap: 0.25rem;
    padding: 0.5rem 1rem;
    margin-left: auto;
  }

  input {
    min-width: 14rem;
  }
</style>
