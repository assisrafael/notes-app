import { writable, type Readable } from 'svelte/store';

const errorWritable = writable<string | null>(null);

/** Message of the latest storage failure, or `null`. Shown by `ErrorBanner`. */
export const storageError: Readable<string | null> = { subscribe: errorWritable.subscribe };

/** Shows `${action}: ${reason}` in the error banner. */
export function reportError(action: string, error: unknown): void {
  const reason = error instanceof Error && error.message ? error.message : String(error);
  errorWritable.set(`${action}: ${reason}`);
}

/** Hides the error banner. */
export function clearError(): void {
  errorWritable.set(null);
}

/**
 * Awaits `work`; if it rejects, shows the failure in the banner instead of leaving an
 * unhandled rejection. Resolves to the result, or `undefined` on failure.
 */
export async function guard<T>(action: string, work: Promise<T>): Promise<T | undefined> {
  try {
    return await work;
  } catch (error) {
    reportError(action, error);
    return undefined;
  }
}
