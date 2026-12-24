/** Reads that can overlap: an answer is dropped once a read that started later has been applied. */
export function latestRead<T>(load: () => Promise<T>, apply: (value: T) => void): () => Promise<void> {
  let started = 0;
  let applied = 0;
  return async () => {
    const read = ++started;
    const value = await load();
    if (read < applied) return;
    applied = read;
    apply(value);
  };
}
