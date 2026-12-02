<script lang="ts">
  import { createExportFile } from '../backup/export';
  import { ImportError, importData } from '../backup/import';
  import { loadFolders } from '../stores/folders';
  import { rebuildIndex } from '../stores/notes';

  let fileInput: HTMLInputElement | undefined;
  let message = $state('');
  let isError = $state(false);

  function report(text: string, error: boolean) {
    message = text;
    isError = error;
  }

  async function exportBackup() {
    try {
      const { fileName, blob } = await createExportFile();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      report(`Exported ${fileName}`, false);
    } catch (error) {
      report(`Export failed: ${error instanceof Error ? error.message : String(error)}`, true);
    }
  }

  async function onFileChosen(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const result = await importData(await file.text());
      await Promise.all([rebuildIndex(), loadFolders()]);
      report(`Imported ${result.notes} notes and ${result.folders} folders`, false);
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      report(
        error instanceof ImportError ? `Import failed: ${text}` : `Import error: ${text}`,
        true,
      );
    } finally {
      // Allow choosing the same file again.
      input.value = '';
    }
  }
</script>

<div class="backup">
  <button type="button" onclick={exportBackup}>Export</button>
  <button type="button" onclick={() => fileInput?.click()}>Import</button>
  <input
    bind:this={fileInput}
    type="file"
    accept="application/json,.json"
    aria-label="Import backup file"
    hidden
    onchange={onFileChosen}
  />
  {#if message}
    <span class="message" class:error={isError} role={isError ? 'alert' : 'status'}>{message}</span>
  {/if}
</div>

<style>
  .backup {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
  }

  .error {
    color: var(--color-danger);
  }
</style>
