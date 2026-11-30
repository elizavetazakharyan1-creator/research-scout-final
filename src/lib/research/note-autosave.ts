/** Serialized autosaves keep an older request from overwriting a newer edit. */
export function createNoteAutosaver<T>(save: (value: T) => Promise<void>, delay = 700) {
  let latest: T | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let chain = Promise.resolve();
  const flush = () => {
    clearTimeout(timer);
    const value = latest;
    latest = undefined;
    if (value === undefined) return chain;
    chain = chain.catch(() => {}).then(() => save(value)).catch((error: unknown) => {
      if (latest === undefined) latest = value;
      throw error;
    });
    return chain;
  };
  return {
    schedule(value: T) { latest = value; clearTimeout(timer); timer = setTimeout(() => { void flush().catch(() => {}); }, delay); },
    flush,
    cancel() { clearTimeout(timer); latest = undefined; },
  };
}
