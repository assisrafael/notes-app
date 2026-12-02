<script lang="ts">
  import { clearError, storageError } from '../stores/errors';
</script>

{#if $storageError}
  <div class="error-banner" role="alert">
    <span>{$storageError}</span>
    <button type="button" onclick={clearError}>Dismiss</button>
  </div>
{/if}

<style>
  .error-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border-bottom: 1px solid var(--color-danger);
    color: var(--color-danger);
    background: var(--color-surface);
  }
</style>
